#!/bin/bash
#
# scripts/apply_entity_topic_counts.sh
#
# Keep jfk_curated.entity_topic_counts in sync with the entity/topic maps
# after ingest, without putting the full warehouse rebuild on a timer.
#
# Usage:
#   ./scripts/apply_entity_topic_counts.sh [--project jfk-vault] \
#       [--sql-file sql/52_entity_topic_counts.sql] \
#       [--dry-run] [--apply] [--skip-if-fresh] [--check-freshness] \
#       [--min-rows 50] [--max-rows 2000]
#
# Defaults:
#   --dry-run. --apply runs the same per-statement dry-run cap gate in
#   the same process, then writes staging → verify → swap live.
#   Project is jfk-vault only.
#
# Cost:
#   Measured apply 2026-12-01 10:49 AM CT, job
#   bqjob_r53e7e4f5de1eda80_000001a23283166e_1: 120 MiB billed, 276 rows.
#   Cap is 256 MiB (--maximum_bytes_billed=268435456). Each sql/52
#   statement is dry-run separately (a script-level dry_run undercounts).
#   Estimated billed bytes per statement = max(processed, 10 MiB ×
#   referenced tables). sql/52 reads 12 tables (11 jfk_mvp.*_docs +
#   jfk_document_entity_map). The gate also adds 10 MiB each for the
#   COUNT and COPY swap jobs. Missing/null totalBytesProcessed fails
#   closed. Abort non-zero if the sum exceeds 256 MiB.
#
# Rows:
#   Measured apply produced 276 rows (job above). Default bounds 50–2000.
#   Empty or out-of-range staging aborts without touching live.
#
# Swap:
#   Staging CTAS, then CREATE OR REPLACE TABLE live COPY staging, then
#   DROP staging. That is not atomic. If DROP fails after COPY, live
#   already has the new data; leftover staging is overwritten on re-run.
#
# Freshness:
#   --skip-if-fresh no-ops when entity_topic_counts exists and is at
#   least as new as the source maps in sql/52. mtime comes from
#   `bq show --format=json` lastModifiedTime (epoch ms, free). BigQuery
#   "Not found: Table" / "Not found: Dataset" => missing/stale. Any
#   other bq error (including other messages that contain "not found")
#   => fail non-zero; never treat as fresh. --check-freshness is the
#   cost-monitor probe (exit 0 fresh, 10 stale, 11 missing, 1 bq error).

set -euo pipefail

PROJECT="${JFK_BQ_PROJECT:-jfk-vault}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SQL_FILE="${JFK_ENTITY_TOPIC_COUNTS_SQL:-$REPO_ROOT/sql/52_entity_topic_counts.sql}"

DRY_RUN=1
APPLY=0
SKIP_IF_FRESH=0
CHECK_FRESHNESS=0
MIN_ROWS="${ENTITY_TOPIC_COUNTS_MIN_ROWS:-50}"
MAX_ROWS="${ENTITY_TOPIC_COUNTS_MAX_ROWS:-2000}"

BYTES_CAP="${ENTITY_TOPIC_COUNTS_BYTES_CAP:-268435456}"   # 256 MiB
BYTES_FLOOR="${ENTITY_TOPIC_COUNTS_BYTES_FLOOR:-10485760}" # 10 MiB
LIVE_TABLE="entity_topic_counts"
# Dataset is hardcoded to match sql/52. No JFK_BQ_DATASET override: a
# dest-only override would rebuild into a different dataset than the
# CTAS sources. Staging name is unique per Actions run so a leftover
# table cannot collide with a concurrent local apply.
CURATED_DATASET="jfk_curated"
if [[ -n "${ENTITY_TOPIC_COUNTS_STAGING_TABLE:-}" ]]; then
  STAGING_TABLE="$ENTITY_TOPIC_COUNTS_STAGING_TABLE"
elif [[ -n "${GITHUB_RUN_ID:-}" ]]; then
  STAGING_TABLE="entity_topic_counts_staging_${GITHUB_RUN_ID}"
else
  STAGING_TABLE="entity_topic_counts_staging"
fi

BQ_BIN="${BQ_BIN:-bq}"
BQ_LOCATION="${BQ_LOCATION:-US}"

usage() {
  sed -n '/^# /p' "$0" | head -40
  exit 0
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project)        PROJECT="$2"; shift 2 ;;
    --sql-file)       SQL_FILE="$2"; shift 2 ;;
    --dry-run)        DRY_RUN=1; APPLY=0; shift ;;
    --apply)          APPLY=1; DRY_RUN=1; shift ;;
    --skip-if-fresh)  SKIP_IF_FRESH=1; shift ;;
    --check-freshness) CHECK_FRESHNESS=1; shift ;;
    --min-rows)       MIN_ROWS="$2"; shift 2 ;;
    --max-rows)       MAX_ROWS="$2"; shift 2 ;;
    -h|--help)        usage ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

if [[ "$PROJECT" != "jfk-vault" ]]; then
  echo "refusing project '$PROJECT'; only jfk-vault is allowed" >&2
  exit 2
fi

if [[ ! -f "$SQL_FILE" ]]; then
  echo "sql file not found: $SQL_FILE" >&2
  exit 2
fi

if ! [[ "$MIN_ROWS" =~ ^[0-9]+$ && "$MAX_ROWS" =~ ^[0-9]+$ ]]; then
  echo "min/max rows must be integers" >&2
  exit 2
fi
if (( MIN_ROWS < 1 || MAX_ROWS < MIN_ROWS )); then
  echo "row bounds must satisfy 1 <= min-rows <= max-rows (got min=$MIN_ROWS max=$MAX_ROWS)" >&2
  exit 2
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required" >&2
  exit 2
fi

LIVE_FQN="\`${PROJECT}.${CURATED_DATASET}.${LIVE_TABLE}\`"
STAGING_FQN="\`${PROJECT}.${CURATED_DATASET}.${STAGING_TABLE}\`"

ESTIMATED_BYTES=0
APPLIED_BYTES=0
ROW_COUNT=""
STATUS="dry-run"

json_extract() {
  python3 -c '
import json, re, sys
text = sys.stdin.read()
obj_start = text.find("{")
arr_start = text.find("[")
starts = [i for i in (obj_start, arr_start) if i >= 0]
if not starts:
    match = re.search(r"will process (\d+) bytes", text)
    if match:
        print(match.group(1))
        raise SystemExit(0)
    print("")
    raise SystemExit(0)
decoder = json.JSONDecoder()
data, _end = decoder.raw_decode(text[min(starts):])
path = sys.argv[1]
cur = data
for part in path.split("."):
    if part == "":
        continue
    if isinstance(cur, list):
        cur = cur[int(part)]
    elif isinstance(cur, dict):
        cur = cur.get(part)
    else:
        cur = None
        break
    if cur is None:
        break
if cur is None or cur == "":
    if path.endswith("totalBytesProcessed"):
        print("")
    else:
        print("0" if path.endswith("n") else "")
else:
    print(cur)
' "$1"
}

run_bq() {
  local format="$1"
  shift
  local extra=("$@")
  local sql
  sql="$(cat)"
  "$BQ_BIN" query \
    --project_id="$PROJECT" \
    --location="$BQ_LOCATION" \
    --use_legacy_sql=false \
    --quiet \
    --headless \
    --format="$format" \
    "${extra[@]}" \
    "$sql"
}

run_bq_capped() {
  local format="$1"
  shift
  run_bq "$format" --maximum_bytes_billed="$BYTES_CAP" "$@"
}

split_sql_statements() {
  python3 - "$SQL_FILE" <<'PY'
import pathlib, sys
text = pathlib.Path(sys.argv[1]).read_text()
lines = []
for line in text.splitlines():
    if line.lstrip().startswith("--"):
        continue
    lines.append(line)
body = "\n".join(lines)
stmts = [part.strip() for part in body.split(";") if part.strip()]
for stmt in stmts:
    sys.stdout.write(stmt)
    sys.stdout.write("\0")
PY
}

rewrite_create_dest() {
  local dest="$1"
  python3 -c '
import re, sys
dest = sys.argv[1]
sql = sys.stdin.read()
pattern = re.compile(
    r"(create\s+or\s+replace\s+table\s+`)([^`]+)(`)",
    re.IGNORECASE,
)
replaced, n = pattern.subn(r"\1" + dest + r"\3", sql, count=1)
if n != 1:
    raise SystemExit("expected one CREATE OR REPLACE TABLE destination to rewrite")
sys.stdout.write(replaced)
' "$dest"
}

extract_source_tables() {
  python3 - "$SQL_FILE" "$PROJECT" "$LIVE_TABLE" "$STAGING_TABLE" <<'PY'
import pathlib, re, sys
path, project, live, staging = sys.argv[1:5]
text = pathlib.Path(path).read_text()
seen = []
for m in re.finditer(r"`([A-Za-z0-9_-]+)\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)`", text):
    proj, dataset, table = m.group(1), m.group(2), m.group(3)
    if proj != project:
        continue
    if table in (live, staging):
        continue
    key = (dataset, table)
    if key not in seen:
        seen.append(key)
if not seen:
    raise SystemExit("no source map tables found in sql/52")
for dataset, table in seen:
    print(f"{dataset}.{table}")
PY
}

count_referenced_tables() {
  python3 -c '
import re, sys
sql = sys.stdin.read()
dest = None
m = re.search(r"create\s+or\s+replace\s+table\s+`([^`]+)`", sql, re.I)
if m:
    dest = m.group(1)
seen = []
for t in re.finditer(r"`([A-Za-z0-9_-]+\.[A-Za-z0-9_]+\.[A-Za-z0-9_]+)`", sql):
    fqn = t.group(1)
    if fqn == dest or fqn in seen:
        continue
    seen.append(fqn)
print(len(seen))
'
}

append_summary() {
  if [[ -z "${GITHUB_STEP_SUMMARY:-}" ]]; then
    cat >/dev/null
    return 0
  fi
  cat >> "$GITHUB_STEP_SUMMARY"
}

write_summary() {
  local status="$1"
  local estimated="$2"
  local billed="$3"
  local rows="${4:-}"
  local estimated_mib billed_mib
  estimated_mib="$(python3 -c "print(round(int('$estimated') / (1024 * 1024), 2))")"
  billed_mib="$(python3 -c "print(round(int('$billed') / (1024 * 1024), 2))")"
  {
    echo "# entity_topic_counts"
    echo
    echo "| Field | Value |"
    echo "| --- | ---: |"
    echo "| Status | \`$status\` |"
    echo "| Estimated billed bytes | $estimated |"
    echo "| Estimated MiB | $estimated_mib |"
    echo "| Applied billed bytes | $billed |"
    echo "| Applied MiB | $billed_mib |"
    echo "| Cap bytes | $BYTES_CAP |"
    echo "| Cap MiB | 256 |"
    if [[ -n "$rows" ]]; then
      echo "| Row count | $rows |"
    else
      echo "| Row count | — |"
    fi
    echo
    echo "Measured apply 2026-12-01 10:49 AM CT, job \`bqjob_r53e7e4f5de1eda80_000001a23283166e_1\`: 120 MiB billed, 276 rows. Cap 256 MiB."
    echo "COPY then DROP is not atomic; re-run heals leftover staging. Next apply rebuilds with CLUSTER BY entity_id, topic_slug."
    echo "Merge does not apply SQL. Runtime GO is \`--apply\` or workflow_dispatch \`apply=true\`."
  } | append_summary
}

emit_output() {
  if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
    {
      echo "status=$STATUS"
      echo "estimated_bytes=$ESTIMATED_BYTES"
      echo "billed_bytes=$APPLIED_BYTES"
      echo "row_count=${ROW_COUNT:-}"
    } >> "$GITHUB_OUTPUT"
  fi
}

# bq show JSON uses lastModifiedTime as an epoch-ms string. Only
# BigQuery "Not found: Table" or "Not found: Dataset" means missing.
# Access denied, quota, 5xx, credential/file "not found" messages, or a
# successful show without lastModifiedTime must fail closed (never fresh).
parse_show_mtime() {
  python3 -c '
import json, sys
text = sys.stdin.read()
start = text.find("{")
if start < 0:
    raise SystemExit("expected JSON object from bq show")
data = json.loads(text[start:])
val = data.get("lastModifiedTime")
if val is None or val == "":
    raise SystemExit("bq show JSON missing lastModifiedTime")
print(int(val))
'
}

show_table_mtime() {
  local ident="$1"
  local out status ms err_file
  err_file="$(mktemp)" || return 1
  # Keep -e off for the whole probe. Not found: Table|Dataset is 11;
  # any other failure is 1. Callers must inspect the status (never
  # `|| true` into "fresh").
  set +e
  out="$("$BQ_BIN" show \
    --project_id="$PROJECT" \
    --headless \
    --quiet \
    --format=json \
    "${PROJECT}:${ident}" 2>"$err_file")"
  status=$?
  # bq warnings can include literal {} before the JSON. Never parse stderr.
  if [[ $status -ne 0 ]]; then
    out="$out $(cat "$err_file")"
  else
    cat "$err_file" >&2
  fi
  rm -f -- "$err_file"
  if [[ $status -ne 0 ]]; then
    if printf '%s' "$out" | grep -qiE 'Not found: (Table|Dataset)\b'; then
      echo "NOT_FOUND"
      return 11
    fi
    printf '%s\n' "$out" >&2
    return 1
  fi
  ms="$(printf '%s\n' "$out" | parse_show_mtime)"
  status=$?
  if [[ $status -ne 0 || -z "$ms" ]]; then
    echo "bq show for ${PROJECT}:${ident} did not return lastModifiedTime" >&2
    printf '%s\n' "$out" >&2
    return 1
  fi
  echo "$ms"
  return 0
}

check_freshness() {
  local live_ident="${CURATED_DATASET}.${LIVE_TABLE}"
  local live_ms live_st source ident ms st max_source have_source
  local sources

  set +e
  live_ms="$(show_table_mtime "$live_ident")"
  live_st=$?
  if [[ $live_st -eq 1 ]]; then
    echo "bq show failed for ${PROJECT}:${live_ident}" >&2
    return 1
  fi
  if [[ $live_st -eq 11 ]]; then
    echo "entity_topic_counts is missing" >&2
    return 11
  fi
  if [[ $live_st -ne 0 ]]; then
    echo "bq show for ${PROJECT}:${live_ident} failed (exit $live_st)" >&2
    return 1
  fi
  if ! [[ "$live_ms" =~ ^[0-9]+$ ]]; then
    echo "bq show for ${PROJECT}:${live_ident} returned a non-integer lastModifiedTime" >&2
    return 1
  fi

  mapfile -t sources < <(extract_source_tables)
  max_source=0
  have_source=0
  for source in "${sources[@]}"; do
    ident="$source"
    set +e
    ms="$(show_table_mtime "$ident")"
    st=$?
    if [[ $st -eq 1 ]]; then
      echo "bq show failed for ${PROJECT}:${ident}" >&2
      return 1
    fi
    if [[ $st -eq 11 ]]; then
      echo "source map ${PROJECT}:${ident} is missing; treating entity_topic_counts as stale" >&2
      return 10
    fi
    if [[ $st -ne 0 ]]; then
      echo "bq show for ${PROJECT}:${ident} failed (exit $st)" >&2
      return 1
    fi
    if ! [[ "$ms" =~ ^[0-9]+$ ]]; then
      echo "bq show for ${PROJECT}:${ident} returned a non-integer lastModifiedTime" >&2
      return 1
    fi
    have_source=1
    if (( ms > max_source )); then
      max_source=$ms
    fi
  done

  if [[ $have_source -eq 0 ]]; then
    echo "source map tables were not found; treating entity_topic_counts as stale" >&2
    return 10
  fi
  if (( live_ms >= max_source )); then
    echo "entity_topic_counts is at least as new as source maps (counts_ms=$live_ms sources_ms=$max_source)"
    return 0
  fi
  echo "entity_topic_counts is stale (counts_ms=$live_ms sources_ms=$max_source)" >&2
  return 10
}

if [[ $CHECK_FRESHNESS -eq 1 ]]; then
  set +e
  check_freshness
  status=$?
  set -e
  case "$status" in
    0) STATUS="fresh" ;;
    10) STATUS="stale" ;;
    11) STATUS="missing" ;;
    *) STATUS="error" ;;
  esac
  write_summary "$STATUS" 0 0 ""
  emit_output
  exit "$status"
fi

if [[ $SKIP_IF_FRESH -eq 1 ]]; then
  set +e
  check_freshness
  fresh_status=$?
  set -e
  if [[ $fresh_status -eq 0 ]]; then
    STATUS="skipped-fresh"
    echo "skip-if-fresh: entity_topic_counts is at least as new as source maps; no-op"
    write_summary "$STATUS" 0 0 ""
    emit_output
    exit 0
  fi
  if [[ $fresh_status -ne 10 && $fresh_status -ne 11 ]]; then
    echo "skip-if-fresh: freshness check failed (exit $fresh_status)" >&2
    STATUS="error"
    write_summary "$STATUS" 0 0 ""
    emit_output
    exit "$fresh_status"
  fi
  echo "skip-if-fresh: table missing or stale; continuing"
fi

STATEMENTS=()
while IFS= read -r -d '' stmt; do
  STATEMENTS+=("$stmt")
done < <(split_sql_statements)

if [[ ${#STATEMENTS[@]} -eq 0 ]]; then
  echo "no SQL statements found in $SQL_FILE" >&2
  exit 1
fi

echo "dry-run: ${#STATEMENTS[@]} statement(s) from $(basename "$SQL_FILE") (per-statement; script-level dry_run undercounts)"

for i in "${!STATEMENTS[@]}"; do
  stmt="${STATEMENTS[$i]}"
  echo "==> dry-run statement $((i + 1))/${#STATEMENTS[@]}"
  dry_out=""
  set +e
  dry_out="$(printf '%s\n' "$stmt" | run_bq prettyjson --dry_run 2>&1)"
  dry_status=$?
  set -e
  if [[ $dry_status -ne 0 ]]; then
    echo "bq dry-run failed for statement $((i + 1))" >&2
    printf '%s\n' "$dry_out" >&2
    STATUS="bq-error"
    write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
    emit_output
    exit 1
  fi
  processed="$(printf '%s\n' "$dry_out" | json_extract statistics.query.totalBytesProcessed)"
  if ! [[ "$processed" =~ ^[0-9]+$ ]]; then
    echo "could not parse totalBytesProcessed from dry-run output (missing/null fails closed):" >&2
    printf '%s\n' "$dry_out" >&2
    STATUS="bq-error"
    write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
    emit_output
    exit 1
  fi
  n_tables="$(printf '%s\n' "$stmt" | count_referenced_tables)"
  if ! [[ "$n_tables" =~ ^[0-9]+$ ]]; then
    echo "could not count referenced tables for statement $((i + 1))" >&2
    STATUS="bq-error"
    write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
    emit_output
    exit 1
  fi
  if (( n_tables < 1 )); then
    n_tables=1
  fi
  floor=$((BYTES_FLOOR * n_tables))
  estimated="$processed"
  if (( estimated < floor )); then
    estimated="$floor"
  fi
  echo "    processed=$processed tables=$n_tables floor=$floor estimated=$estimated"
  ESTIMATED_BYTES=$((ESTIMATED_BYTES + estimated))
done

# COUNT staging + COPY swap each bill at least the 10 MiB per-query floor.
ESTIMATED_BYTES=$((ESTIMATED_BYTES + BYTES_FLOOR + BYTES_FLOOR))
echo "dry-run added COUNT+COPY floors=$((BYTES_FLOOR * 2))"
echo "dry-run total estimated bytes=$ESTIMATED_BYTES cap=$BYTES_CAP (256 MiB)"

if (( ESTIMATED_BYTES > BYTES_CAP )); then
  echo "ABORT: estimated billed bytes $ESTIMATED_BYTES exceed 256 MiB cap $BYTES_CAP" >&2
  STATUS="cap-abort"
  write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
  emit_output
  exit 1
fi

if [[ $APPLY -ne 1 ]]; then
  STATUS="dry-run"
  echo "dry-run only; live table untouched. Pass --apply after this gate to write staging and swap."
  write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
  emit_output
  exit 0
fi

STAGING_CREATED=0
drop_staging() {
  if [[ $STAGING_CREATED -eq 1 ]]; then
    echo "==> drop staging $STAGING_FQN"
    printf 'DROP TABLE IF EXISTS %s\n' "$STAGING_FQN" | run_bq_capped none || true
    STAGING_CREATED=0
  fi
}
trap drop_staging EXIT

echo "==> build staging $STAGING_FQN"
for stmt in "${STATEMENTS[@]}"; do
  staged="$(printf '%s\n' "$stmt" | rewrite_create_dest "${PROJECT}.${CURATED_DATASET}.${STAGING_TABLE}")"
  apply_out=""
  set +e
  apply_out="$(printf '%s\n' "$staged" | run_bq_capped prettyjson 2>&1)"
  apply_status=$?
  set -e
  if [[ $apply_status -ne 0 ]]; then
    echo "bq apply failed while building staging" >&2
    printf '%s\n' "$apply_out" >&2
    STATUS="bq-error"
    write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" ""
    emit_output
    exit 1
  fi
  billed="$(printf '%s\n' "$apply_out" | json_extract statistics.query.totalBytesBilled)"
  if ! [[ "$billed" =~ ^[0-9]+$ ]]; then
    billed="$(printf '%s\n' "$apply_out" | json_extract statistics.totalBytesBilled)"
  fi
  if ! [[ "$billed" =~ ^[0-9]+$ ]]; then
    billed=0
  fi
  APPLIED_BYTES=$((APPLIED_BYTES + billed))
  STAGING_CREATED=1
done

echo "==> verify staging row count"
count_sql="SELECT COUNT(*) AS n FROM ${STAGING_FQN}"
count_out=""
set +e
count_out="$(printf '%s\n' "$count_sql" | run_bq_capped json 2>&1)"
count_status=$?
set -e
if [[ $count_status -ne 0 ]]; then
  echo "bq row-count query failed" >&2
  printf '%s\n' "$count_out" >&2
  STATUS="bq-error"
  write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" ""
  emit_output
  exit 1
fi
ROW_COUNT="$(printf '%s\n' "$count_out" | json_extract 0.n)"
if ! [[ "$ROW_COUNT" =~ ^[0-9]+$ ]]; then
  echo "could not parse staging row count from:" >&2
  printf '%s\n' "$count_out" >&2
  STATUS="bq-error"
  write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" ""
  emit_output
  exit 1
fi
echo "    staging rows=$ROW_COUNT bounds=${MIN_ROWS}-${MAX_ROWS}"

if (( ROW_COUNT <= 0 )); then
  echo "ABORT: staging empty; live table untouched" >&2
  STATUS="empty-abort"
  write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" "$ROW_COUNT"
  emit_output
  drop_staging
  trap - EXIT
  exit 1
fi
if (( ROW_COUNT < MIN_ROWS || ROW_COUNT > MAX_ROWS )); then
  echo "ABORT: staging row count $ROW_COUNT outside ${MIN_ROWS}-${MAX_ROWS}; live table untouched" >&2
  STATUS="range-abort"
  write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" "$ROW_COUNT"
  emit_output
  drop_staging
  trap - EXIT
  exit 1
fi

echo "==> swap staging into $LIVE_FQN"
swap_sql="CREATE OR REPLACE TABLE ${LIVE_FQN} COPY ${STAGING_FQN}"
set +e
swap_out="$(printf '%s\n' "$swap_sql" | run_bq_capped prettyjson 2>&1)"
swap_status=$?
set -e
if [[ $swap_status -ne 0 ]]; then
  echo "bq swap (COPY) failed; live table not replaced" >&2
  printf '%s\n' "$swap_out" >&2
  STATUS="bq-error"
  write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" "$ROW_COUNT"
  emit_output
  exit 1
fi

echo "==> drop staging after successful swap"
set +e
printf 'DROP TABLE IF EXISTS %s\n' "$STAGING_FQN" | run_bq_capped none
drop_status=$?
set -e
if [[ $drop_status -ne 0 ]]; then
  echo "warning: DROP of staging $STAGING_FQN failed after live COPY; leftover staging is harmless and a re-run overwrites it" >&2
fi
STAGING_CREATED=0
trap - EXIT

STATUS="applied"
echo "applied entity_topic_counts rows=$ROW_COUNT estimated_bytes=$ESTIMATED_BYTES applied_bytes=$APPLIED_BYTES"
write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" "$ROW_COUNT"
emit_output
