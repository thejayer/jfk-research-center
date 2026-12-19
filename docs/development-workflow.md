# Development Workflow

GitHub is the planning, review, and deploy layer for this repo. Track work in
[GitHub Issues](https://github.com/thejayer/jfk-research-center/issues).
BigQuery and GCS are data infrastructure, and changes there should be tracked
with the same care as application code.

## Issues And Pull Requests

Every meaningful change should start from a GitHub issue (or an equivalent
written goal in the pull request) that names:

- goal and user or research value;
- affected surface, such as app, API, deploy, data ingest, warehouse, or docs;
- acceptance criteria and verification commands;
- rollout or rollback notes when production, BigQuery, GCS, or public data
  release behavior is involved.

Data-ingestion work must also name:

- public source or mirror;
- destination bucket or table;
- provenance fields retained;
- rerun scope for downstream SQL or search indexes;
- whether mock mode or warehouse mode is affected.

Branch names should be descriptive:

```text
fix/jfk-search-filters
```

Commits and pull request descriptions should include:

- implementation summary;
- commands run;
- deploy or build status;
- data loaded, if any;
- source-provenance or warehouse caveats.

Open the pull request when the code is pushed and validation evidence is
known. Merge only after review and CI are green.

## Build And Regression Gates

Before marking application work ready:

```bash
npm run typecheck
npm test
npm run build
npm run audit:a11y
```

`npm run audit:a11y` starts the app with deterministic mock data and checks the
home, empty search, queried search, and representative document routes at
desktop and mobile viewports. It runs axe, tray keyboard-focus checks,
horizontal-overflow and chrome-collision checks, and the queried-search
first-result visibility check.

The command writes `axe-report.json`. Failing scenarios also write screenshots
to `axe-artifacts/`, and CI uploads both as the
`accessibility-regression-report` artifact. To audit an existing deployment
instead of the local mock app:

```bash
npm run audit:a11y -- https://researchjfk.ai
```

Use mock mode for other local review when BigQuery credentials or live
warehouse data are not part of the task:

```bash
npm run dev:mock
```

After a GitHub deploy, record the result on the tracking issue. If a deploy
fails, keep the issue open and include the failing workflow and job detail.

## Warehouse Safety

### Research data checks

Use the repository root. The first command only lists the rebuild plan. The
next three run bounded reads. SQL/09 checks the current production inputs.
SQL/93 measures live discrepancies. The preview runs the proposed transforms
over raw and staging tables in one SELECT and reports the same measures.

```bash
bash scripts/rebuild_warehouse.sh
bash scripts/rebuild_warehouse.sh --check
bq query --project_id=jfk-vault --use_legacy_sql=false --maximum_bytes_billed=268435456 < sql/93_research_integrity.sql
node scripts/preview-research-integrity.mjs | bq query --project_id=jfk-vault --use_legacy_sql=false --maximum_bytes_billed=268435456
```

Only `--apply --project jfk-vault` enables rebuild writes. Alternate projects
are refused because several scripts use production-qualified names. Rebuilds
need existing live tables for comparison. Keep `--skip-summaries` for data
repairs unless AI regeneration is separately intended. The counts step remains
opt-in. CI uses a stub for rebuild commands. Merging does not run them.

Before a live rebuild, reconcile any lost keys, duplicate positions or source
conflicts. Preserve a restorable snapshot of affected tables, view definitions
and indexes. Coordinate a maintenance window. Record and chunk replacements
each use a transaction, but the full rebuild spans multiple jobs. If a later
job fails, stop publication and restore the matching set or complete the
reviewed rebuild before serving the results. Reverting Git does not restore data.

After a rebuild compare SQL/93 against the saved preview. Check the dated
source links and open report and OCR pages. Verify both affected ABBYY
records (104-10004-10143 and 104-10326-10014) against the selected files
before approval. Deploy the reader first. SQL/09b checks and saves all 11
original pages before any source replacement. Retain this table across
rollbacks and backups. Never recreate it from the corrected reader.
SQL/11 verifies the original checksum and reserves positions 0–3 and 0–6
respectively. New search links start at 4 and 7. After publication or rollback
refresh application instances and invalidate cached responses. For each
record check the bare document, all historical query and hash links, the
OCR API, navigation bounds and the link back to the current transcript.
SQL/09 also pins the corrected editions and the three standalone reports
by position, source ID, label and text. If a chapter is missing or a file
changes, inspect the differences and preserve published links before
assigning an edition. Never replace a digest just to unblock a rebuild.
SQL/93 checks actual page keys, navigation, labels, shards and bounds
against the curated chunks. It does not compare the full text. SQL/32
refreshes graph counts after dates and entity mappings are rebuilt.

SQL/11a records all source files
including alternate variants and multipart manifests. It does not certify
that the linked historical PDF matches a later OCR batch.

### Release and date policy

- Retain raw file dates, identifiers and URLs. A synthesized 2025 batch
  has no verified per-file date or original PDF in staging. Show the older
  manifest scan with its own year. Keep unverified 2025 fields null.
- Accept ISO calendar dates, midnight XLSX timestamps and four-digit-year
  slash dates. Preserve the existing day/month floor for partial slash dates.
  A two-digit year remains unresolved. The raw fields in SQL/11a are the
  source for precision checks.
- Attribute Document AI text only to an unambiguous loaded release. Choose
  one ABBYY file by usable position count, breaking ties by file ID.
  Keep published reports separate from NARA release versions.


Production warehouse work should stay issue-tracked and explicit.

Before enabling or changing warehouse-backed behavior, confirm:

- source manifests and OCR inputs are loaded into the intended JFK datasets;
- curated tables exist and have smoke-test counts;
- search indexes or MVP tables have been rebuilt when relevant;
- `JFK_DATA_SOURCE`, `JFK_BQ_PROJECT`, and deploy environment variables are set
  intentionally for this repo only.

`jfk_curated.entity_topic_counts` (sql/52) is **not** part of the default
warehouse rebuild. After entity/topic map rebuilds, refresh it with
`scripts/apply_entity_topic_counts.sh` (dry-run default; `--apply` after the
256 MiB cap gate). Measured apply 2026-12-01 10:49 AM CT, job
`bqjob_r53e7e4f5de1eda80_000001a23283166e_1`: 120 MiB billed, 276 rows
(cap 256 MiB). The next apply rebuilds clustering to `entity_id, topic_slug`.
Staging COPY then DROP is not atomic; a re-run heals leftover staging.
`rebuild_warehouse.sh --apply-counts` is opt-in. The GitHub workflow is
dispatch-only; merging does not apply SQL and does not enable the weekly
schedule. Do not run it from `deploy.yml` or push-to-main.
