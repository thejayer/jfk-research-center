-- Phase 3H only. Pass via --sql-file to scripts/apply_entity_topic_counts.sh.
-- Its destination rewrite selects the job's staging table. Never use a live
-- destination here. The projection below is SQL/52 with live clustering.
-- Require the frozen 276-row baseline and its exact five increments.
-- The helper stops on empty staging, before COPY, even for a sixth difference
-- that leaves the row count unchanged. See docs/january-verified-expansion.md.
create or replace table `jfk-vault.jfk_curated.entity_topic_counts_staging_phase3h`
cluster by entity_id
as
with proposed as (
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
 group by m.entity_id
),
checks as (
  select count(*)=276
    and count(distinct to_json_string(struct(entity_id,topic_slug)))=276
    and countif(document_count>0)=276
    and to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
      ='3577a218e7dc60c110e694b3449b3f24773374a0ffb3c36e0f9ec8fabfad4f52' as valid
  from proposed
),
baseline as (
  select to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug))) as fingerprint
  from `jfk-vault.jfk_curated.entity_topic_counts`
)
select entity_id,topic_slug,document_count
from proposed cross join checks cross join baseline
where checks.valid and baseline.fingerprint='c9dd0576d142a4ea0003ab5d2a99fb12546c003282f3f1ae1c9d70ca71bb5c99';
