-- 52_entity_topic_counts.sql
--
-- Purpose:
--   Precomputed per-entity, per-collection document counts for /entity
--   pages. Live fetchEntity still runs ~11 COUNT(*) joins of full-width
--   jfk_mvp.*_docs copies against jfk_document_entity_map (~5 GiB billed
--   across ~35 entity pages). This table is one row per
--   (entity_id, topic_slug) so the app is a single clustered lookup.
--
--   APPLY via scripts/apply_entity_topic_counts.sh only. Dry-run is the
--   default. --apply writes a staging table, checks row bounds, then
--   swaps live. Do not pipe this file to bq from deploy.yml, push-to-
--   main, Cloud Build, or the default warehouse rebuild. Opt-in:
--   rebuild_warehouse.sh --apply-counts (still dry-run gated). Requires
--   an explicit runtime GO (workflow_dispatch apply=true or --apply).
--   Merge does not apply SQL and does not enable the weekly schedule.
--   Until this table exists, entity pages omit related topic chips
--   (empty list). They must NOT fall back to the per-collection
--   COUNT(*) joins or the regex alias scan of jfk_text_chunks.
--
-- Table:
--   jfk_curated.entity_topic_counts
--     entity_id STRING, topic_slug STRING, document_count INT64
--     One row per (entity_id, topic_slug) with document_count > 0.
--     CLUSTER BY entity_id, topic_slug (lookup keys) so
--     `entity_id = @slug` stays at the on-demand 10 MiB floor even if
--     clustering is a no-op (three thin columns).
--
-- Dependencies (source maps; skip-if-fresh compares bq show lastModifiedTime):
--   - jfk_curated.jfk_document_entity_map (sql/13)
--   - jfk_mvp.*_docs from sql/21 + sql/21b
--     (same 11 slugs as lib/warehouse.ts MVP_QUERYABLE_TOPIC_SLUGS)
--
-- Notes:
--   - physical-evidence is not an MVP docs table; omit it.
--   - No Vertex / no new GCP product.
--   - Refresh after entity/topic map rebuilds with the apply script.
--     Measured apply 2026-12-01 10:49 AM CT, job
--     bqjob_r53e7e4f5de1eda80_000001a23283166e_1: 120 MiB billed, 276
--     rows (cap 256 MiB; default bounds 50–2000). That live table is
--     CLUSTER BY entity_id. This file now clusters by entity_id,
--     topic_slug, so the next apply rebuilds rather than matching the
--     live layout.
--   - Staging COPY then DROP is not atomic; re-run heals leftover staging.
--   - The app caches a missing-table miss for ~15 minutes so a not-yet-
--     applied warehouse does not retry this table on every request.
--
-- Estimated origin bytes after apply (not measured): entity pages drop
-- the ~145 MiB jfk_text_chunks regex scan and the ~11 MVP COUNT joins.

create or replace table `jfk-vault.jfk_curated.entity_topic_counts`
cluster by entity_id, topic_slug
as
select m.entity_id, 'warren-commission' as topic_slug, count(*) as document_count
  from `jfk-vault.jfk_mvp.warren_commission_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'hsca', count(*)
  from `jfk-vault.jfk_mvp.hsca_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'mexico-city', count(*)
  from `jfk-vault.jfk_mvp.mexico_city_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'cia', count(*)
  from `jfk-vault.jfk_mvp.cia_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'fbi', count(*)
  from `jfk-vault.jfk_mvp.fbi_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'cuba', count(*)
  from `jfk-vault.jfk_mvp.cuba_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'tippit-murder', count(*)
  from `jfk-vault.jfk_mvp.tippit_murder_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'dealey-plaza', count(*)
  from `jfk-vault.jfk_mvp.dealey_plaza_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'church-committee', count(*)
  from `jfk-vault.jfk_mvp.church_committee_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'arrb-releases', count(*)
  from `jfk-vault.jfk_mvp.arrb_releases_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'mob-castro-plots', count(*)
  from `jfk-vault.jfk_mvp.mob_castro_plots_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id;
