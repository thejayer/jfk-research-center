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
#   Last measured apply billed ~120 MiB. Cap is 256 MiB
#   (--maximum_bytes_billed=268435456). Each sql/52 statement is
#   dry-run separately (a script-level dry_run undercounts). Estimated
#   billed bytes per statement = max(processed, 10 MiB floor). Abort
#   non-zero if the sum exceeds 256 MiB.
#
# Rows:
#   Last apply produced 276 rows. Default bounds 50–2000 (configurable).
#   Empty or out-of-range staging aborts without touching live.
#
# Freshness:
#   --skip-if-fresh no-ops when entity_topic_counts exists and is at
#   least as new as jfk_document_entity_map and the jfk_mvp.*_docs
#   topic maps named in sql/52. --check-freshness is the cost-monitor
#   probe (exit 0 fresh, 10 stale, 11 missing).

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
STAGING_TABLE="${ENTITY_TOPIC_COUNTS_STAGING_TABLE:-entity_topic_counts_staging}"
CURATED_DATASET="jfk_curated"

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
    print(text)
    raise SystemExit(0)
data = json.loads(text[min(starts):])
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
    print("0" if path.endswith("totalBytesProcessed") or path.endswith("n") else "")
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
    echo "Last measured apply billed ~120 MiB. Cap 256 MiB."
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

parse_table_times() {
  python3 -c '
import json, sys
live = sys.argv[1]
text = sys.stdin.read()
start = text.find("[")
if start < 0:
    raise SystemExit("expected JSON array of INFORMATION_SCHEMA rows")
rows = json.loads(text[start:])
counts_ms = None
source_ms = []
for row in rows:
    name = row.get("table_name") or row.get("TABLE_NAME")
    raw = row.get("last_modified_time", row.get("LAST_MODIFIED_TIME"))
    if raw is None or raw == "":
        ms = None
    else:
        ms = int(raw)
    if name == live:
        counts_ms = ms
    else:
        source_ms.append(ms)
max_source = max((ms for ms in source_ms if ms is not None), default=None)
print("missing" if counts_ms is None else counts_ms)
print("none" if max_source is None else max_source)
' "$LIVE_TABLE"
}

freshness_query() {
  local sources
  mapfile -t sources < <(extract_source_tables)
  python3 - "$PROJECT" "${sources[@]}" <<'PY'
import sys
project = sys.argv[1]
sources = sys.argv[2:]
by_dataset = {}
for item in sources:
    dataset, table = item.split(".", 1)
    by_dataset.setdefault(dataset, []).append(table)
parts = []
for dataset, tables in by_dataset.items():
    listed = ", ".join("'" + t + "'" for t in tables)
    parts.append(
        f"SELECT table_schema, table_name, last_modified_time\n"
        f"  FROM `{project}.{dataset}.INFORMATION_SCHEMA.TABLES`\n"
        f" WHERE table_name IN ({listed})"
    )
live = (
    f"SELECT table_schema, table_name, last_modified_time\n"
    f"  FROM `{project}.jfk_curated.INFORMATION_SCHEMA.TABLES`\n"
    f" WHERE table_name = 'entity_topic_counts'"
)
print(live + "\nUNION ALL\n" + "\nUNION ALL\n".join(parts))
PY
}

check_freshness() {
  local raw counts_ms sources_ms
  raw="$(freshness_query | run_bq_capped json)"
  readarray -t _times < <(printf '%s\n' "$raw" | parse_table_times)
  counts_ms="${_times[0]}"
  sources_ms="${_times[1]}"
  if [[ "$counts_ms" == "missing" ]]; then
    echo "entity_topic_counts is missing" >&2
    return 11
  fi
  if [[ "$sources_ms" == "none" ]]; then
    echo "source map tables were not found; treating entity_topic_counts as stale" >&2
    return 10
  fi
  if (( counts_ms >= sources_ms )); then
    echo "entity_topic_counts is at least as new as source maps (counts_ms=$counts_ms sources_ms=$sources_ms)"
    return 0
  fi
  echo "entity_topic_counts is stale (counts_ms=$counts_ms sources_ms=$sources_ms)" >&2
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
    echo "could not parse totalBytesProcessed from dry-run output:" >&2
    printf '%s\n' "$dry_out" >&2
    STATUS="bq-error"
    write_summary "$STATUS" "$ESTIMATED_BYTES" 0 ""
    emit_output
    exit 1
  fi
  estimated="$processed"
  if (( estimated < BYTES_FLOOR )); then
    estimated="$BYTES_FLOOR"
  fi
  echo "    processed=$processed estimated=$estimated (floor=$BYTES_FLOOR)"
  ESTIMATED_BYTES=$((ESTIMATED_BYTES + estimated))
done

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
printf 'DROP TABLE IF EXISTS %s\n' "$STAGING_FQN" | run_bq_capped none
STAGING_CREATED=0
trap - EXIT

STATUS="applied"
echo "applied entity_topic_counts rows=$ROW_COUNT estimated_bytes=$ESTIMATED_BYTES applied_bytes=$APPLIED_BYTES"
write_summary "$STATUS" "$ESTIMATED_BYTES" "$APPLIED_BYTES" "$ROW_COUNT"
emit_output
