-- File-level lineage. The record number alone cannot identify a PDF.
-- Retain multipart manifest rows, source names, raw dates and alternative
-- OCR files. Do not infer an original PDF URL from an ABBYY filename.
-- An OCR source can be identified by release without proving which part
-- of a multipart manifest supplied the text.
create or replace view jfk_curated.document_source_files as
with chosen as (
  select distinct document_id, abbyy_doc_id
  from jfk_curated.jfk_text_chunks where source_type = 'abbyy_ocr'
),
manifest_files as (
  select record_num as document_id, release_set, file_name, file_num,
         release_date as raw_release_date, doc_date as raw_document_date, pdf_url,
         count(*) over (partition by record_num, release_set) as parts
  from jfk_raw.nara_manifest
)
select m.document_id, m.release_set, 'manifest' as source_kind,
       m.file_name, m.file_num, m.raw_release_date, m.raw_document_date,
       m.pdf_url as source_url, cast(null as string) as source_repo,
       cast(null as string) as source_path, cast(null as string) as abbyy_doc_id,
       case when not v.is_ocr_source then false
            when m.parts = 1 then true end as supplies_transcript
from manifest_files m
join jfk_curated.document_versions v using (document_id, release_set)
union all
select a.normalized_key, '2025', 'abbyy', a.source_filename, null, null, null,
       null, a.source_repo, a.source_path, a.abbyy_doc_id, c.document_id is not null
from jfk_staging.abbyy_documents a
left join chosen c on c.document_id = a.normalized_key and c.abbyy_doc_id = a.abbyy_doc_id
where a.release_batch = '2025-release'
union all
select d.doc_id, 'primary-source', 'primary_source', null, null, null, null,
       d.source_url, null, null, null,
       exists (select 1 from jfk_curated.jfk_text_chunks t
               where t.document_id = d.doc_id and t.source_type = 'primary_source')
from jfk_staging.primary_source_docs d
union all
select r.document_id, 'unassigned', 'nara-reviewed', r.file_name, null, null,
       r.date_as_printed, r.pdf_url, null, null, null,
       v.is_ocr_source and array_length(r.pages) = r.pdf_pages
from jfk_staging.nara_verified_v12 r
join jfk_curated.document_versions v
  on v.document_id = r.document_id and v.source_kind = 'nara-reviewed'
 and v.release_set = 'unassigned' and v.pdf_url = r.pdf_url;
