-- SELECT only. Run before any rebuild DDL. Missing inputs, unsupported
-- batches and the loss of existing source keys require reconciliation.
with manifest as (
  select record_num as document_id, release_set
  from jfk_raw.nara_manifest
  group by 1, 2
),
abbyy as (
  select a.normalized_key as document_id, a.abbyy_doc_id, a.release_batch,
         countif(c.chunk_chars > 40) as usable,
         count(c.chunk_order) as chunks, count(distinct c.chunk_order) as positions
  from jfk_staging.abbyy_documents a
  left join jfk_staging.abbyy_text_chunks c using (abbyy_doc_id)
  group by 1, 2, 3
),
-- Check the actual winning editions before SQL/10 replaces records. Each
-- fingerprint includes the source ID, public position, label and full text.
-- A changed edition needs a new citation mapping before it can be published.
winners as (
  select document_id, abbyy_doc_id
  from abbyy
  where document_id in ('104-10004-10143', '104-10326-10014') and usable > 0
  qualify row_number() over (
    partition by document_id order by usable desc, abbyy_doc_id
  ) = 1
),
replacement_pages as (
  select w.document_id, w.abbyy_doc_id,
         c.chunk_order + if(w.document_id = '104-10004-10143', 4, 7) as chunk_order,
         c.page_label, c.chunk_text
  from winners w join jfk_staging.abbyy_text_chunks c using (abbyy_doc_id)
  where length(trim(c.chunk_text)) > 40
),
report_pages as (
  select doc_id as document_id, cast(null as string) as abbyy_doc_id,
         chunk_order, nullif(section_label, '') as page_label, chunk_text
  from jfk_staging.primary_source_chunks
),
docai as (
  select document_id, min(release_set) as release_set,
         count(distinct release_set) as releases, count(distinct gcs_pdf_uri) as files
  from jfk_staging.docai_documents
  where processing_status = 'loaded'
  group by 1
),
docai_text as (
  select document_id, countif(chunk_chars > 40) as usable,
         count(*) as chunks, count(distinct chunk_order) as positions
  from jfk_staging.docai_text_chunks group by 1
),
reports as (
  select d.doc_id as document_id, d.num_chunks, count(c.chunk_order) as chunks,
         count(distinct c.chunk_order) as positions,
         countif(nullif(trim(c.chunk_text), '') is null) as empty_chunks
  from jfk_staging.primary_source_docs d
  left join jfk_staging.primary_source_chunks c using (doc_id)
  group by 1, 2
),
reviewed as (
  select * from jfk_staging.nara_verified_v14
),
versions as (
  select document_id, 'unassigned' as release_set from reviewed
  union distinct
  select * from manifest
  union distinct
  select document_id, '2025' from abbyy
),
missing_versions as (
  select document_id, release_set from jfk_curated.document_versions
  except distinct select * from versions
),
missing_transcripts as (
  select document_id from jfk_curated.search_ocr_page_meta
  except distinct
  select document_id from (
    select document_id from abbyy
    union all select document_id from docai_text
    union all select document_id from reports
    union all select document_id from reviewed where array_length(pages) > 0
  )
),
checks as (
  select
    (select count(*) != 53 or count(distinct document_id) != 53
       or sum(array_length(pages)) != 571
       or countif(array_length(pages) != pdf_pages or pdf_pages <= 0) > 0
       or to_hex(sha256(string_agg(to_json_string(r), '\n' order by document_id)))
         is distinct from 'd34658f55b157964eacda258e1a812ff23209cf94a2491dd5038e8895c64b0ca'
       or (select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-90104-10111','124-10280-10160','124-90039-10004','124-90055-10279','124-90086-10241','124-90137-10052','124-90141-10015','124-90055-10019','124-90086-10240','124-90104-10087','124-90141-10027','124-90146-10081','124-10289-10485','124-90039-10003','124-90120-10036','124-10198-10303','124-90056-10011','124-10271-10074','104-10130-10088','124-10199-10489','124-10225-10321','124-90056-10006','104-10135-10326','124-10224-10029','124-10264-10134','180-10143-10099','104-10130-10081','124-10271-10050','194-10005-10031','124-10203-10196','124-10287-10185','124-10292-10057','124-10371-10131','124-10210-10284','124-10214-10018','124-10200-10218','180-10145-10158','177-10001-10437','124-10283-10181','124-90086-10234','124-10218-10137','124-90086-10117')) is distinct from '3b3d5e7606fb7d23af4aae2338031f1b4059efada5e50678d445f7b33e62c49c'
     from reviewed r) as changed_reviewed,
    (select count(*) from reviewed where document_id in (
       select document_id from manifest where document_id not in ('124-90104-10111','124-10280-10160','124-90039-10004','124-90055-10279','124-90086-10241','124-90137-10052','124-90141-10015','124-90055-10019','124-90086-10240','124-90104-10087','124-90141-10027','124-90146-10081','124-10289-10485','124-90039-10003','124-90120-10036','124-10198-10303','124-90056-10011','124-10271-10074','104-10130-10088','124-10199-10489','124-10225-10321','124-90056-10006','104-10135-10326','124-10224-10029','124-10264-10134','180-10143-10099','104-10130-10081','124-10271-10050','194-10005-10031','124-10203-10196','124-10287-10185','124-10292-10057','124-10371-10131','124-10210-10284','124-10214-10018','124-10200-10218','180-10145-10158','177-10001-10437','124-10283-10181','124-90086-10234','124-10218-10137','124-90086-10117')
       union all select document_id from reports
       union all select document_id from abbyy union all select document_id from docai_text
    )) as reviewed_conflicts,
    (select to_hex(sha256(string_agg(to_json_string(struct(document_id, abbyy_doc_id, chunk_order, page_label, chunk_text)), '\n' order by document_id, chunk_order)))
      from replacement_pages) is distinct from
      '196ae73447baca042b578d0ebff82b0417e317b6f4973f95d15a6fc689fd3283' as changed_replacements,
    (select to_hex(sha256(string_agg(to_json_string(struct(document_id, abbyy_doc_id, chunk_order, page_label, chunk_text)), '\n' order by document_id, chunk_order)))
      from report_pages) is distinct from
      '8a0d1ad82d6afc98fb455c65db84d1c0b4f678656b35b80535f489357f2c5152' as changed_reports,
    (select count(*) from manifest) as manifest_versions,
    (select count(distinct document_id) from abbyy) as abbyy_records,
    (select count(*) from docai_text) as docai_records,
    (select count(*) from reports) as primary_reports,
    (select count(*) from missing_versions) as lost_versions,
    (select count(*) from missing_transcripts) as lost_transcripts,
    (select count(*) from manifest
     where nullif(trim(document_id), '') is null or release_set is null
       or release_set not in ('2017-2018', '2021', '2022', '2023')) as bad_manifest,
    (select count(*) from abbyy a
     where usable = 0 or chunks != positions or coalesce(release_batch, '') != '2025-release'
       or not exists (select 1 from manifest m where m.document_id = a.document_id)) as bad_abbyy,
    (select count(*) from docai_text t full join docai d using (document_id)
     left join manifest m on d.document_id = m.document_id and d.release_set = m.release_set
     where m.document_id is null or d.releases != 1 or d.files != 1
       or coalesce(t.usable, 0) = 0 or t.chunks != t.positions) as bad_docai,
    (select count(*) from reports
     where chunks = 0 or chunks != positions or num_chunks is null
       or chunks != num_chunks or empty_chunks > 0
       or document_id in (select document_id from manifest)) as bad_reports,
    (select count(*) from jfk_curated.jfk_records r
     where release_set = 'primary-source'
       and not exists (select 1 from reports p where p.document_id = r.document_id)) as lost_reports
)
select if(
  manifest_versions > 0 and abbyy_records > 0 and docai_records > 0 and primary_reports > 0
  and not changed_reviewed and reviewed_conflicts = 0
  and not changed_replacements and not changed_reports
  and lost_versions + lost_transcripts + bad_manifest + bad_abbyy + bad_docai + bad_reports + lost_reports = 0,
  'ready', error(concat('Warehouse preflight failed: ', to_json_string(c)))
) as status, c.*
from checks c;
