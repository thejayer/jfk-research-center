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
#   ./scripts/rebuild_warehouse.sh [--project jfk-vault] \
#                                  [--skip-indexes] [--skip-summaries] \
#                                  [--skip-open-questions] [--apply-counts]
#
# The script runs each SQL file with `bq query`; stops on first failure.
# --skip-summaries omits ALL AI generation (sql/24-29): topic summaries,
#   topic articles, AND the corpus-wide open-questions pipeline. Use
#   this for local iterations to avoid paying for LLM regeneration.
# --skip-open-questions omits ONLY sql/27-29 (the ~$30 map-reduce open
#   questions pipeline) while keeping the cheaper summaries + articles.
# --apply-counts is default OFF. When passed, runs
#   scripts/apply_entity_topic_counts.sh --apply after the map rebuild
#   (dry-run cap gate, then staging swap). sql/52 is never in FILES.

set -euo pipefail

PROJECT="${JFK_BQ_PROJECT:-jfk-vault}"
SKIP_INDEXES=0
SKIP_SUMMARIES=0
SKIP_OPEN_QUESTIONS=0
APPLY_COUNTS=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project)              PROJECT="$2"; shift 2 ;;
    --skip-indexes)         SKIP_INDEXES=1; shift ;;
    --skip-summaries)       SKIP_SUMMARIES=1; shift ;;
    --skip-open-questions)  SKIP_OPEN_QUESTIONS=1; shift ;;
    --apply-counts)         APPLY_COUNTS=1; shift ;;
    -h|--help)              sed -n '/^# /p' "$0" | head -36; exit 0 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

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
  "10a_document_versions.sql"
  "10_curated_jfk_records.sql"
  "05_abbyy_to_nara_map.sql"
  "12_curated_jfk_entities.sql"
  "11_curated_jfk_text_chunks.sql"
  "13_curated_jfk_document_entity_map.sql"
  "18_primary_sources.sql"
  "33_search_ocr_access.sql"
  "34_search_ocr_card_excerpts.sql"
  "35_search_ocr_pages.sql"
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
