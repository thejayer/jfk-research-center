#!/bin/bash
#
# scripts/rebuild_warehouse.sh
#
# Run the SQL files that promote ABBYY staging data into the curated and
# MVP layers. Assumes:
#   - jfk_raw.nara_manifest is populated (scripts/normalize_nara_manifests.py)
#   - jfk_staging.abbyy_documents + jfk_staging.abbyy_text_chunks are
#     populated (scripts/ingest_abbyy.py)
#
# Usage:
#   ./scripts/rebuild_warehouse.sh               # offline plan, no bq jobs
#   ./scripts/rebuild_warehouse.sh --check       # read-only input check
#   ./scripts/rebuild_warehouse.sh --apply --project jfk-vault \
#                                  [--skip-indexes] [--skip-summaries] \
#                                  [--skip-open-questions] [--apply-counts]
#
# SQL contains production-qualified references. Alternate projects are refused.
# Only --apply with an explicit target runs writes. Stop on first failure.
# --skip-summaries omits ALL AI generation (sql/24-29): topic summaries,
#   topic articles, AND the corpus-wide open-questions pipeline. Use
#   this for local iterations to avoid paying for LLM regeneration.
# --skip-open-questions omits ONLY sql/27-29 (the ~$30 map-reduce open
#   questions pipeline) while keeping the cheaper summaries + articles.
# --apply-counts is default OFF. When passed, runs
#   scripts/apply_entity_topic_counts.sh --apply after the map rebuild
#   (dry-run cap gate, then staging swap). sql/52 is never in FILES.

set -euo pipefail

PROJECT="jfk-vault"
TARGET_SET=0
MODE=plan
SKIP_INDEXES=0
SKIP_SUMMARIES=0
SKIP_OPEN_QUESTIONS=0
APPLY_COUNTS=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project)
      if [[ $# -lt 2 || "$2" != "$PROJECT" || "$TARGET_SET" -eq 1 ]]; then
        echo "refusing target: specify --project jfk-vault once" >&2
        exit 2
      fi
      TARGET_SET=1
      shift 2 ;;
    --check|--apply)
      if [[ "$MODE" != plan ]]; then
        echo "choose only one of --check or --apply" >&2
        exit 2
      fi
      MODE="${1#--}"
      shift ;;
    --skip-indexes)         SKIP_INDEXES=1; shift ;;
    --skip-summaries)       SKIP_SUMMARIES=1; shift ;;
    --skip-open-questions)  SKIP_OPEN_QUESTIONS=1; shift ;;
    --apply-counts)         APPLY_COUNTS=1; shift ;;
    -h|--help)              sed -n '/^# /p' "$0" | head -36; exit 0 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

if [[ "${JFK_BQ_PROJECT-$PROJECT}" != "$PROJECT" ]]; then
  echo "refusing JFK_BQ_PROJECT: SQL is pinned to jfk-vault" >&2
  exit 2
fi
if [[ "$MODE" == apply && "$TARGET_SET" -ne 1 ]]; then
  echo "--apply requires explicit --project jfk-vault" >&2
  exit 2
fi
if [[ "$APPLY_COUNTS" -eq 1 && "$MODE" != apply ]]; then
  echo "--apply-counts requires --apply --project jfk-vault" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SQL_DIR="$(cd "$SCRIPT_DIR/../sql" && pwd)"

run_sql() {
  local file="$1"
  echo "==> $(basename "$file")"
  bq query \
    --project_id="$PROJECT" \
    --use_legacy_sql=false \
    --format=none \
    < "$file"
}

# Order matters. Don't reshuffle.
# 10a populates document_versions (per-release history) before sql/10
# builds jfk_records from it. sql/18 runs after sql/11 to append the
# supplementary primary-source reports (Warren, ARRB, Church Book V)
# into jfk_records + jfk_text_chunks; those sources are populated by
# scripts/ingest_primary_sources.py into jfk_staging.
FILES=(
  "09b_ocr_citation_archive.sql"
  "10a_document_versions.sql"
  "10_curated_jfk_records.sql"
  "05_abbyy_to_nara_map.sql"
  "12_curated_jfk_entities.sql"
  "11_curated_jfk_text_chunks.sql"
  "13_curated_jfk_document_entity_map.sql"
  "18_primary_sources.sql"
  "32_entity_cooccurrence.sql"
  "11a_document_source_files.sql"
  "33_search_ocr_access.sql"
  "34_search_ocr_card_excerpts.sql"
  "35_search_ocr_pages.sql"
  "14_corpus_manifest.sql"
  "20_mvp_oswald_mentions.sql"
  "21_mvp_topic_views.sql"
  "21b_mvp_new_topic_views.sql"
  "36_document_topic_map.sql"
  "90_dq_reports.sql"
)
# sql/52_entity_topic_counts.sql is NOT in FILES. Opt-in at the end with
# --apply-counts (dry-run cap gate then apply). Default is off. Merge
# does not apply sql/52. The app degrades if the table is missing.

if [[ $SKIP_INDEXES -ne 1 ]]; then
  FILES+=("30_search_indexes.sql")
fi

if [[ $SKIP_SUMMARIES -ne 1 ]]; then
  FILES+=("24_remote_models.sql" "25_topic_summaries.sql" "26_topic_articles.sql" "26b_wc_rebalance.sql")
  if [[ $SKIP_OPEN_QUESTIONS -ne 1 ]]; then
    # sql/27 regenerates MAP for all 6 ORIGINAL topics (~$25). sql/27b
    # appends ONLY the 5 new Phase 2-B topics (~$3). Running both gives
    # a clean full rebuild; drop sql/27b if you want to skip the new
    # topics.
    FILES+=(
      "27_topic_batch_analyses.sql"
      "27b_new_topics_batch_analyses.sql"
      "28_topic_open_questions.sql"
      "29_global_open_questions.sql"
    )
  fi
fi

PREFLIGHT="$SQL_DIR/09_warehouse_preflight.sql"
for name in "09_warehouse_preflight.sql" "${FILES[@]}"; do
  file="$SQL_DIR/$name"
  if [[ ! -f "$file" || ! -r "$file" || ! -s "$file" ]]; then
    echo "missing or empty SQL file: $file" >&2
    exit 1
  fi
done
if [[ $APPLY_COUNTS -eq 1 && ! -x "$SCRIPT_DIR/apply_entity_topic_counts.sh" ]]; then
  echo "missing executable apply_entity_topic_counts.sh" >&2
  exit 1
fi

echo "Warehouse target: $PROJECT (mode: $MODE)"
if [[ "$MODE" == plan ]]; then
  echo "Plan only. No BigQuery jobs submitted."
  printf '  %s\n' "$(basename "$PREFLIGHT")" "${FILES[@]}"
  exit 0
fi

# SQL/09 is SELECT-only. Its ERROR branch also blocks --apply on bad inputs.
bq query --project_id="$PROJECT" --use_legacy_sql=false --maximum_bytes_billed=268435456 \
  --format=prettyjson < "$PREFLIGHT"
if [[ "$MODE" == check ]]; then
  exit 0
fi

for f in "${FILES[@]}"; do
  run_sql "$SQL_DIR/$f"
done

if [[ $APPLY_COUNTS -eq 1 ]]; then
  echo "==> apply entity_topic_counts (sql/52)"
  "$SCRIPT_DIR/apply_entity_topic_counts.sh" --project "$PROJECT" --apply
fi

echo "==> all done"
echo
echo "Spot-check with:"
echo "  bq query --project_id=$PROJECT --use_legacy_sql=false \\"
echo "    'SELECT * FROM \`$PROJECT.jfk_staging.dq_join_summary\`'"
