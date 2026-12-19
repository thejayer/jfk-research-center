-- Read only. @inventory is the JSON string emitted by nara_release_review.py.
-- Source file and RIF are separate grains. Never use row order as provenance.
with source_rows as (
  select json_value(item, '$[0]') as file_name,
         json_value(item, '$[1]') as displayed_date,
         json_value(item, '$[2]') as candidate_batch,
         json_value(item, '$[3]') as pdf_url,
         json_value(item, '$[4]') as extracted_sha256,
         json_value(item, '$[5]') as mirror_sha256
  from unnest(json_query_array(@inventory)) as item
),
files as (
  select *, regexp_extract(file_name, r'^(\d{3}-\d{5}-\d{5})') as rif,
         count(*) over (partition by lower(file_name)) as case_variants
  from source_rows
),
matching as (
  select normalized_key as rif, source_filename as file_name, count(*) as candidates,
         min(abbyy_doc_id) as file_id, min(to_hex(sha256(raw_text))) as staged_sha256
  from jfk_staging.abbyy_documents
  where release_batch = '2025-release'
  group by 1,2
),
editions as (
  select distinct document_id as rif, abbyy_doc_id as file_id
  from jfk_curated.jfk_text_chunks where source_type = 'abbyy_ocr'
),
coverage as (
  select f.*, r.document_id is not null as in_catalog, coalesce(r.has_ocr, false) as has_text,
         e.file_id as selected_abbyy_id,
         if(m.candidates=1,m.file_id,null) as exact_filename_id,
         if(m.candidates = 1 and mirror_sha256 is not null,
            mirror_sha256 = m.staged_sha256, null) as mirror_matches_staging,
         case
           when m.candidates > 1 then 'ambiguous_filename'
           when m.candidates = 1 and extracted_sha256 is not null then
             if(extracted_sha256 = m.staged_sha256, 'text_match', 'text_mismatch')
           when m.candidates = 1 then 'filename_only'
           when e.file_id is not null then 'different_abbyy_file'
           when r.has_ocr then 'other_transcript'
           when r.document_id is not null then 'metadata_only'
           else 'absent_rif'
         end as match_status
  from files f
  left join matching m using (rif,file_name)
  left join jfk_curated.jfk_records r on f.rif = r.document_id
  left join editions e on f.rif = e.rif
)
select *, count(*) over (partition by rif) as files_for_rif,
       regexp_contains(lower(file_name), r'_part_\d+_of_\d+') as multipart,
       contains_substr(file_name, '_multirif') as multi_rif
from coverage
order by file_name;
