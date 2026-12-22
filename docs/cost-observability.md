# JFK Research Center Cost Observability

The Cost Console starts as a small in-repo ledger so project spend can be tied
back to features, services, workflows, and GitHub issues before Cloud Billing
reconciliation is enabled.

## Current Console

- Admin route: `/admin/cost-console`
- Event seed: `data/cost-console/cost-events.json`
- Budget config: `config/cost-budgets.json`
- Rollup helpers: `lib/cost-console.ts`
- Runtime guardrails: `middleware.ts` and `lib/cost-controls.ts`
- Monitoring queries: `sql/91_cost_guardrail_monitoring.sql`
- Daily monitor: `.github/workflows/cost-monitor.yml`

The first seed records the known direct-cost facts from the JFK Library media
work: 18 metadata/source-link records, four cache-eligible candidates, zero
downloaded images, and zero bytes stored under `public/media/jfkl`.

## Runtime Guardrails

The public routes that can trigger warehouse-backed work are protected in six
layers:

- Known crawler user agents and the narrow Android 6 / Nexus 5 / Chrome 65
  fingerprint observed in the July 2026 rotating campaign are blocked before
  route rendering.
- Cost-sensitive routes are rate-limited per client and route bucket. Defaults:
  `/api/search` and `/api/v1/documents` 20/minute, `/search` 30/minute,
  `/api/v1/search/semantic` 10/minute, compare routes 30/minute, and document
  routes 60/minute.
- BigQuery jobs default to `JFK_BQ_MAX_BYTES_BILLED=268435456` bytes per job,
  and semantic search stays disabled while `JFK_API_DISABLE_SEMANTIC_SEARCH=1`.
- Search responses use a bounded, per-instance promise/TTL cache. It coalesces
  concurrent identical searches and reuses successful responses for five
  minutes.
- Document and mention result queries include their total via a window count,
  eliminating the normal second count scan. Exact archive identifiers use
  indexed equality predicates instead of OCR and broad facet scans.
- Public `/api/search` document mode no longer `LIKE`s `jfk_text_chunks.chunk_text`.
  That column is the fat OCR body (~100+ MiB per full scan) and used to be read
  twice per query (hit IDs + snippets). Low-confidence / OCR-only hits now come
  from `jfk_curated.search_ocr_document_tokens` (sql/33), clustered by token, so
  `q=oswald` uses exact token equality. Document jobs select card columns
  only. Document cards use the first 500 characters in
  `search_ocr_card_excerpts` (sql/34) as a preview. That window alone
  cannot establish the location of a match.
- Mention search pages candidates through the thin excerpt table, then
  issues one additional query against `search_ocr_pages` (sql/35) for the
  displayed IDs and their shards. It returns the first chunk per record
  containing every indexed query token. A record with no verified passage
  is labeled as a document match without a quotation or a page reference.
  The cache and per-job byte cap still apply. Check both `api_search` and
  `ssr_search` job bytes and latency after rollout. The largest added query
  in the December 19 four-term check processed 38,740,024 bytes with 50
  results per page. This measurement is specific to these searches.
- `/api/document` OCR no longer reads
  `search_ocr_chunks` / `jfk_text_chunks`. First page and later pages
  come from `search_ocr_page_meta` + partitioned `search_ocr_pages`
  (sql/35). Record metadata and related cards use a per-instance records
  index; entity maps, topic slugs, and page-meta have separate thin indexes.
  Repeats of the same id are served from the in-process document cache.
  Until sql/33 is applied, document search degrades to
  title/description only (Oswald-class totals drop the OCR-only band)
  rather than scanning chunks again.
- Privacy-safe request labels are propagated through direct in-process
  warehouse calls via `withWarehouseRequestContext` and attached to BigQuery
  jobs:
  - Cost-sensitive routes matched by `middleware.ts` (`api_search`,
    `api_document`, `api_entity`, `api_open_questions`,
    `api_open_questions_slug`, `api_topic`, `api_topics`, `api_v1_document`,
    `api_v1_documents`, `api_v1_semantic`, etc.) receive middleware-generated
    `request_id`, `request_fingerprint`, and `traffic_class` headers (external
    `x-jfk-*` headers are ignored unless accompanied by a valid HMAC internal
    marker).
  - Direct catalog and non-cost-sensitive `/api/v1` routes
    (`api_bibliography`, `api_dealey_plaza`, `api_entities`,
    `api_established_facts`, `api_evidence_list`, `api_timeline`,
    `api_v1_entities`, `api_v1_entity`, `api_v1_timeline`, `api_v1_topics`,
    `api_v1_topic`) use `warehouseRequestContextForDirectRoute` to attach a
    server-generated `route`, `request_id`, and `traffic_class` without
    trusting caller-supplied `x-jfk-*` headers (`request_fingerprint` is
    omitted on those routes). Block and rate-limit decisions emit structured
    logs without raw queries or client addresses.

Cache hits and coalesced searches do not create new BigQuery jobs. Consequently,
`request_id` and `request_fingerprint` labels appear only on cache misses; the
monitoring queries must not be read as one warehouse job per caller.

Rate limit env overrides:

- `JFK_COST_RATE_LIMIT_MAX_REQUESTS`: positive integer override for every
  cost-sensitive route bucket.
- `JFK_COST_RATE_LIMIT_WINDOW_SECONDS`: positive integer window size.
- `JFK_COST_RATE_LIMIT_DISABLED=1`: emergency bypass only.
- `JFK_LEGACY_MOBILE_BLOCK_DISABLED=1`: bypass only the July legacy-mobile
  fingerprint block; known-crawler blocking remains enabled.
- `JFK_TRUSTED_PROXY_HOPS`: positive integer count of trusted proxy hops before
  `x-forwarded-for` / `x-real-ip` are used for rate-limit client keys.
- `JFK_SEARCH_CACHE_TTL_SECONDS`: positive cache lifetime; default `300`.
- `JFK_SEARCH_CACHE_MAX_ENTRIES`: positive per-instance LRU bound; default
  `500`.
- `JFK_SEARCH_CACHE_DISABLED=1`: emergency cache bypass.
- `JFK_DOCUMENT_CACHE_TTL_SECONDS`: public `/api/document/:id` (and the SSR
  page that fans out to it) in-process TTL; default `86400` (24 hours).
- `JFK_DOCUMENT_CACHE_MAX_ENTRIES`: positive per-instance LRU bound; default
  `1000` (bounds document payload memory on one Cloud Run instance).
- `JFK_DOCUMENT_CACHE_DISABLED=1`: emergency document-cache bypass.

Cache hits and coalesced document opens do not create new BigQuery jobs.
Record metadata comes from the per-instance records index described below;
OCR reads still use a partitioned page job when needed. Repeats of the same
`document_id` + `?chunk=` reuse the in-process payload. 404s and warehouse failures are not cached.

The in-app limiter is intentionally cheap and per Cloud Run instance. Keep it
enabled. Cloud Armor policy `jfk-search-armor` is the durable edge perimeter:
p803 throttles meta-webindexer / crawler JA4 `t13d3111h2_e8f1e7e78f70_5ac7197df9d2`
at 2/60s, and p900 throttles search/document/entity/topic/timeline paths at
20/60s per TLS JA4 fingerprint. See `docs/cloud-armor.md`. Do not remove
Cloud Armor or the HTTPS load balancer.

## Document records index

Each instance scans only `DOCUMENT_DETAIL_COLUMNS` from `jfk_records` into a
records index keyed by document id and string NAID. The index has a 60-minute
TTL and a 60,000-row cap; the query requests at most 60,001 rows to detect
unexpected growth. Ready indexes serve record metadata and requested related
rows in memory, including missing-target lookups without a per-document query.
An empty scan (for example, read between a table `TRUNCATE` and `INSERT`) is
treated as unavailable and not cached. Over-cap or unavailable indexes, and index query errors, use the existing
per-document records bundle query as a fallback. No bytes-billed cap is raised.

Successful document payloads have a separate 24-hour per-document cache with a
1000-entry LRU-style bound and the existing `JFK_DOCUMENT_CACHE_*` overrides.
Failed loads and null results remain uncached. Successful API responses also
advertise a 1-hour shared-cache lifetime and 1-hour stale-while-revalidate, so a
changed record is stale for at most about 26 hours end to end (24-hour
in-process cache plus the shared-cache window).

## entity_topic_counts refresh (sql/52)

Do not put the full warehouse rebuild on a timer. After
`jfk_document_entity_map` and the `jfk_mvp.*_docs` topic maps are rebuilt,
refresh `jfk_curated.entity_topic_counts` with the apply script only:

```bash
./scripts/apply_entity_topic_counts.sh --dry-run          # default
./scripts/apply_entity_topic_counts.sh --apply            # after the dry-run cap gate
./scripts/apply_entity_topic_counts.sh --skip-if-fresh --apply
./scripts/rebuild_warehouse.sh --apply-counts             # opt-in; default OFF
```

- Measured apply **2026-12-01 10:49 AM CT**, job
  `bqjob_r53e7e4f5de1eda80_000001a23283166e_1`: **120 MiB** billed,
  **276 rows**. Cap is **256 MiB** (`--maximum_bytes_billed=268435456`).
  Each statement in `sql/52` is dry-run separately. Estimated bytes per
  statement are `max(processed, 10 MiB × referenced tables)` (sql/52
  reads 12 tables). The gate also adds 10 MiB each for the COUNT and
  COPY swap jobs. Missing/null `totalBytesProcessed` fails closed.
- Staging must be non-empty and inside 50–2000 rows (configurable) or
  the script aborts without touching live. `CREATE OR REPLACE TABLE live
  COPY staging` then `DROP staging` is **not atomic**: if DROP fails,
  live already has the new data; leftover staging is overwritten on
  re-run.
- This file now `CLUSTER BY entity_id, topic_slug`. The 10:49 AM CT
  apply used `CLUSTER BY entity_id`, so the next apply rebuilds the
  table rather than matching the live layout.
- GitHub workflow **Apply entity topic counts** is `workflow_dispatch`
  only (`apply` boolean, default false). The weekly `--skip-if-fresh`
  schedule stays **disabled** (commented out; also gated by repo variable
  `JFK_ENTITY_TOPIC_COUNTS_SCHEDULE`, which defaults off). Merging this
  workflow does **not** turn on the schedule and does **not** apply SQL.
  Runs serialize via the `jfk-entity-topic-counts` concurrency group
  (`cancel-in-progress: false`) plus a per-run staging table name.
- Never invoked from `deploy.yml` or push-to-main. The daily cost monitor
  **warns** (does not fail) if the table is missing or older than its
  source maps until the weekly apply schedule is enabled. A real `bq`
  error other than Not found still fails the monitor.

## Automated 24-Hour Monitor

The `JFK 24-hour cost monitor` workflow runs daily at 06:15 UTC and can also be
started manually. It verifies that the latest Cloud Run revision is ready and
serving 100% of traffic, checks the public home route, counts structured block
and rate-limit events, and compares BigQuery jobs and billed GiB across the
current and previous rolling 24-hour windows.

Each run writes a report to the GitHub Actions job summary. A rise in billed GiB
adds a workflow warning without failing the monitor; deployment health failures
still fail the job. The monitor **warns** (does not fail) if
`jfk_curated.entity_topic_counts` is missing or older than
`jfk_document_entity_map` / the topic maps until the weekly apply schedule
is enabled. A `bq show` error other than Not found still fails the job.
Log counts are capped at 10,000 entries per signal.

## Event Shape

Each event should include:

- `eventDate`: ISO date for the cost event.
- `feature`: stable product lane such as `rights_aware_media`.
- `service`: source or cloud service such as `jfk_library`, `bigquery`, or
  `vertex_ai`.
- `operation`: stable operation name.
- `workflow` and optional `workflowRunId`: GitHub Actions or manual workflow
  attribution.
- `linearIssue`: legacy issue-attribution field retained for schema
  compatibility; use a GitHub issue number when attributing a run.
- `estimatedCostUsd` and optional `actualCostUsd`.
- Usage counters: `requestCount`, `inputTokens`, `outputTokens`, `rowCount`,
  `byteCount`, and `billingRows`.

## Billing Export Rows

`buildCostConsoleData` also accepts `billingRows` so Cloud Billing export data
can be merged with ledger estimates. Rows may use native export-style nested
fields (`service.description`, `sku.description`, `usage_start_time`, `project`,
`labels`, `credits`) or compact aliases (`serviceDescription`, `skuDescription`,
`actualCostUsd`, `linearIssue`, `workflowRunId`).

Recommended labels for cost-producing jobs:

- `app`
- `request_id`
- `request_fingerprint`
- `traffic_class`
- `route`
- `search_mode`
- `github_workflow`
- `github_run_id`

The importer computes actual cost as `cost + credits.amount` unless an explicit
net/actual field is provided. Missing feature labels are grouped under
`unattributed_billing`.

## Reconciliation Path

The intended reconciliation path:

1. Add a BigQuery cost ledger table for estimated events.
2. Add a scheduled exporter that writes a compact Cost Console JSON payload.
3. Enable Google Cloud Billing export to BigQuery.
4. Create reconciliation views that allocate actual service spend back to
   ledger rows by date, service, workflow, feature, and GitHub issue.
5. Switch the Cost Console source from `manual_seed` or `ledger` to
   `reconciliation`.

Until that is enabled, the console shows manual seed data and marks broader
cloud infrastructure spend as pending.

## GCP Guardrail Checklist

Use the Google Cloud docs as the source of truth while applying these controls:

- Budgets and alerts:
  <https://docs.cloud.google.com/billing/docs/how-to/budgets>
- Cloud Billing export setup:
  <https://docs.cloud.google.com/billing/docs/how-to/export-data-bigquery-setup>
- BigQuery custom query quotas:
  <https://docs.cloud.google.com/bigquery/docs/custom-quotas>
- Cloud Run Secret Manager secrets:
  <https://docs.cloud.google.com/run/docs/configuring/services/secrets>

Recommended setup for this project:

1. Create a monthly Cloud Billing budget for the JFK project/billing account
   with alerts at 50%, 80%, 100%, and forecasted 100%.
2. Enable standard usage-cost Cloud Billing export to a dedicated BigQuery
   dataset, for example `billing_export`, in the same billing-admin project.
3. Set BigQuery custom quotas for the project. Start with a project-level
   `QueryUsagePerDay` of 1 TiB/day and a per-user
   `QueryUsagePerUserPerDay` of 0.25 TiB/day, then tune after 24 hours of
   normal production traffic.
4. Move Cloud Run secrets out of plain env vars after creating Secret Manager
   entries. Update deploy only after the secrets exist, for example:

```bash
gcloud run services update jfk-research-center \
  --region=us-central1 \
  --project=jfk-vault \
  --update-secrets=JFK_API_KEYS=jfk-api-keys:latest,ADMIN_TOKEN=jfk-admin-token:latest,ADMIN_SESSION_SECRET=jfk-admin-session-secret:latest
```

5. Monitor the next 24 hours using `sql/91_cost_guardrail_monitoring.sql` and
   Cloud Run structured events named `cost_control_block` and
   `cost_control_rate_limit`.

## Verifying cheaper public search

Apply `sql/33_search_ocr_access.sql` and **`sql/34_search_ocr_card_excerpts.sql`**
before judging production snippet bytes (sql/34 must exist before the app
revision that reads it). Then:

```bash
# Token lookup should dry-run near the 10 MiB on-demand minimum, not the
# full jfk_text_chunks body (~100+ MiB historically).
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  'SELECT document_id
     FROM `jfk-vault.jfk_curated.search_ocr_document_tokens`
    WHERE token >= "oswald" AND token < "oswale"
    GROUP BY document_id'

# Contrast: the retired path scanned every OCR chunk body.
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  'SELECT document_id
     FROM `jfk-vault.jfk_curated.jfk_text_chunks`
    WHERE source_type IN ("abbyy_ocr", "docai_ocr")
      AND LOWER(chunk_text) LIKE "%oswald%"
    GROUP BY document_id'

# After Cloud Run picks up the revision, site search stays anonymous:
curl -sS "https://researchjfk.ai/api/search?q=oswald&limit=1"
# Expect 200 and total near 886 (487 high / 17 medium / 382 low).
# Warehouse /api/v1 stays keyed:
curl -sS -o /dev/null -w "%{http_code}\n" "https://researchjfk.ai/api/v1/documents?q=oswald"

# Thin excerpt table must dry-run at the 10 MiB floor, not 128 MiB.
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  "SELECT document_id, excerpt
     FROM \`jfk-vault.jfk_curated.search_ocr_card_excerpts\`
    WHERE document_id IN ('104-10086-10152')"

# After deploy, uncached document-mode Oswald snippet jobs should reference
# search_ocr_card_excerpts (not search_ocr_chunks) and bill ~10 MiB.
# INFORMATION_SCHEMA.JOBS_BY_PROJECT route=api_search. sql/91 query 3.
```

## APPLY BEFORE MERGE — document page OCR (sql/35)

`search_ocr_chunks` is one 143 MB cluster block. Any `SELECT chunk_text`
from that table (or `jfk_text_chunks`) bills ~137 MiB even with
`document_id = @id`. Do **not** use `search_ocr_card_excerpts` (500
chars) as the document reader body.

Apply **before** deploying the app revision:

```bash
bq query --project_id=jfk-vault --use_legacy_sql=false --format=none \
  < sql/35_search_ocr_pages.sql
```

Dry-run the cheap path (must be ~10 MiB, not 137):

```bash
# Sample NAID 124-10190-10075 has OCR in search_ocr_page_meta.
# 104-10086-10152 does not — do not use it to judge the reader.
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  "SELECT document_id, chunk_count, doc_shard
     FROM \`jfk-vault.jfk_curated.search_ocr_page_meta\`
    WHERE document_id = '124-10190-10075'"

# One page. Replace SHARD and FIRST_ORDER with values from the meta row.
# require_partition_filter=true — omit doc_shard and the job fails.
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  "SELECT chunk_order, page_label, LENGTH(chunk_text) AS n
     FROM \`jfk-vault.jfk_curated.search_ocr_pages\`
    WHERE doc_shard = SHARD
      AND document_id = '124-10190-10075'
      AND chunk_order = FIRST_ORDER"
```

After Cloud Run picks up the revision (`set -e`; these curls must fail closed):

```bash
# First-party document + first OCR page. Public (no API key).
# 124-10190-10075 has OCR. 104-10086-10152 does not.
doc_json=$(mktemp)
doc_http=$(curl -sS -o "$doc_json" -w "%{http_code}" \
  "https://researchjfk.ai/api/document/124-10190-10075")
test "$doc_http" = "200"
python3 - "$doc_json" <<'PY'
import json, sys
doc = json.load(open(sys.argv[1]))["document"]
text = doc.get("ocrExcerpt") or ""
if doc.get("ocrBodyUnavailable"):
    raise SystemExit("ocrBodyUnavailable")
if not doc.get("hasOcr"):
    raise SystemExit("hasOcr is false")
if len(text) <= 500:
    raise SystemExit(f"first-page text too short: {len(text)} (card excerpt is 500)")
print("ok document", len(text), doc.get("chunkCount"))
PY

page_json=$(mktemp)
page_http=$(curl -sS -o "$page_json" -w "%{http_code}" \
  "https://researchjfk.ai/api/document/124-10190-10075/ocr")
test "$page_http" = "200"
python3 - "$page_json" <<'PY'
import json, sys
payload = json.load(open(sys.argv[1]))
text = (payload.get("page") or {}).get("text") or ""
if payload.get("ocrBodyUnavailable"):
    raise SystemExit("ocrBodyUnavailable")
if len(text) <= 500:
    raise SystemExit(f"page text too short: {len(text)} (card excerpt is 500)")
print("ok page", len(text), payload.get("chunkCount"))
PY

# Search and v1 unchanged:
search_http=$(curl -sS -o /tmp/jfk-search.json -w "%{http_code}" \
  "https://researchjfk.ai/api/search?q=oswald&limit=1")
test "$search_http" = "200"
v1_http=$(curl -sS -o /dev/null -w "%{http_code}" \
  "https://researchjfk.ai/api/v1/documents?q=oswald")
test "$v1_http" = "401"

# INFORMATION_SCHEMA.JOBS_BY_PROJECT:
# route=api_document / api_document_ocr must not reference
# search_ocr_chunks or jfk_text_chunks for the body. Billed bytes
# per page-or-doc OCR job should be the 10 MiB floor, not 137 MiB.
```

## APPLY BEFORE MERGE — document topic slugs (sql/36)

Live 00168 still runs a `UNION ALL` of `EXISTS` over 11 full-width
`jfk_mvp.*_docs` tables on every `/api/document` open (~110 MiB). That
job was 60% of compute-SA bytes after PR 129.

Apply **before** deploying the app revision:

```bash
bq query --project_id=jfk-vault --use_legacy_sql=false --format=none \
  < sql/36_document_topic_map.sql
```

Until the table exists, document topic chips are empty (no 500, no
EXISTS fallback). Search and page OCR are unchanged.

Dry-run after apply (expect the **10 MiB** floor, not 110):

```bash
bq query --project_id=jfk-vault --use_legacy_sql=false --dry_run --format=prettyjson \
  "SELECT topic_slug
     FROM \`jfk-vault.jfk_curated.document_topic_map\`
    WHERE document_id = '124-10190-10075'"
```

After Cloud Run picks up the revision:

```bash
# Topic chips should still be present when the map has rows.
curl -sS -o /tmp/jfk-doc.json -w "%{http_code}\n" \
  "https://researchjfk.ai/api/document/124-10190-10075"
# Expect 200. relatedTopics slugs from the thin map, not an empty
# payload solely because OCR is present.

# INFORMATION_SCHEMA.JOBS_BY_PROJECT route=api_document:
# must not reference jfk_mvp.*_docs with EXISTS.
# Topic-slug job (if any) should read document_topic_map at ~10 MiB.
# Page OCR must still be search_ocr_page_meta / search_ocr_pages.
```

## Workflow Convention

Cost-producing jobs should set these values before they run:

- `COST_FEATURE`
- optional GitHub issue number in the legacy `LINEAR_ISSUE` compatibility field
- `GITHUB_WORKFLOW`
- `GITHUB_RUN_ID`

Good GitHub issue or pull-request comment after a paid or potentially paid run:

```text
Cost run summary
- Workflow: Refresh JFK media manifest
- Run: 123456789
- Feature: rights_aware_media
- Usage: 18 source records, 0 cached files, 0 bytes stored
- Estimated cost: $0.00 direct media cost
- Output: metadata-only JFK Library media pointers
```
