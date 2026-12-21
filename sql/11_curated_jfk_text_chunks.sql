-- 11_curated_jfk_text_chunks.sql
--
-- Purpose:
--   Build `jfk_curated.jfk_text_chunks`: one row per searchable passage.
--   ABBYY OCR is preferred; DocAI OCR fills in for documents not in the
--   2025 ABBYY re-release; NARA description is last-resort fallback.
--
-- Dependencies:
--   - jfk_staging.abbyy_text_chunks     (loaded by scripts/ingest_abbyy.py)
--   - jfk_staging.abbyy_to_nara_map     (sql/05)
--   - jfk_staging.docai_text_chunks     (loaded by scripts/jfk_docai_ingest.py)
--   - jfk_curated.jfk_records           (sql/10)
--
-- source_type values:
--   'abbyy_ocr'   — per-page text from ABBYY-enhanced PDF, chunked at ~1,200 chars
--   'docai_ocr'   — Document AI OCR over the original release PDF, ~1,000 char
--                   chunks with 100-char overlap (chunker in jfk_docai_ingest.py)
--   'description' — fallback: a single chunk holding the NARA description
--   'nara_reviewed' — visually checked NARA scans, one position per physical page
--   'nara_ocr'    — reserved for future use if NARA ever adds an OCR layer
--
-- Precedence:
--   ABBYY > DocAI > description. If a doc has ABBYY chunks, its DocAI
--   chunks (if any) and description fallback are dropped — ABBYY is the
--   2025 image-enhanced re-OCR and wins on quality. If no ABBYY but
--   DocAI is present, description fallback is dropped. The DocAI chunks
--   themselves stay in jfk_staging.docai_text_chunks regardless, so
--   nothing is destroyed by the precedence rule.

-- Rebuild uses truncate+insert so search indexes on this table survive a
-- rebuild. Schema changes (adding/renaming columns) still require a drop
-- and recreate.
begin
  create or replace temp table _new_chunks as
  with ranked_variants as (
    -- Choose an entire transcript, never fill its tail from a sibling PDF.
    -- Prefer the most usable positions. Preserve the established ID tie break.
    select m.document_id, m.naid, m.abbyy_doc_id
    from jfk_staging.abbyy_to_nara_map m
    join jfk_staging.abbyy_text_chunks c using (abbyy_doc_id)
    where c.chunk_chars > 40
    group by m.document_id, m.naid, m.abbyy_doc_id
    qualify row_number() over (
      partition by m.document_id
      order by count(distinct c.chunk_order) desc, m.abbyy_doc_id
    ) = 1
  ),
  abbyy_chunks as (
    select
      m.document_id,
      m.naid,
      c.chunk_order,
      c.chunk_text,
      c.chunk_chars,
      c.token_estimate,
      c.page_label,
      c.abbyy_doc_id
    from ranked_variants m
    join jfk_staging.abbyy_text_chunks c using (abbyy_doc_id)
  ),
  docs_with_abbyy as (
    select distinct document_id from abbyy_chunks
  ),
  docai_chunks as (
    -- DocAI staging chunks for any doc not already covered by ABBYY.
    -- naid hydrated from jfk_records (staging chunks have it null).
    select
      c.document_id,
      r.naid,
      c.chunk_order,
      c.chunk_text,
      c.chunk_chars,
      c.token_estimate,
      c.page_label,
      cast(null as string) as abbyy_doc_id
    from jfk_staging.docai_text_chunks c
    join jfk_curated.jfk_records r using (document_id)
    where c.document_id not in (select document_id from docs_with_abbyy)
  ),
  reviewed_chunks as (
    select document_id, document_id as naid, pos as chunk_order, body as chunk_text,
           length(body) as chunk_chars, cast(length(body) / 4 as int64) as token_estimate,
           format('p. %d', pos + 1) as page_label, cast(null as string) as abbyy_doc_id
    from jfk_staging.nara_verified_v12 cross join unnest(pages) body with offset pos
  ),
  docs_with_text as (
    select document_id from reviewed_chunks
    union distinct
    select document_id from docs_with_abbyy
    union distinct
    select distinct document_id from docai_chunks
  ),
  description_fallback as (
    select
      r.document_id,
      r.naid,
      0 as chunk_order,
      trim(r.description) as chunk_text,
      length(trim(r.description)) as chunk_chars,
      cast(length(r.description) / 4 as int64) as token_estimate,
      cast(null as string) as page_label,
      cast(null as string) as abbyy_doc_id
    from jfk_curated.jfk_records r
    where r.description is not null
      and length(trim(r.description)) >= 20
      and r.document_id not in (select document_id from docs_with_text)
  ),
  all_chunks as (
    select *, 'nara_reviewed' as source_type from reviewed_chunks
    union all
    select
      *,
      'abbyy_ocr' as source_type
    from abbyy_chunks
    union all
    select
      *,
      'docai_ocr' as source_type
    from docai_chunks
    union all
    select
      *,
      'description' as source_type
    from description_fallback
  ),
  numbered as (
    -- Previous editions own the original URL positions, including unchanged pages.
    select * replace (chunk_order + case document_id
      when '104-10004-10143' then 4
      when '104-10326-10014' then 7
      else 0 end as chunk_order)
    from all_chunks
  )
  select
    concat(document_id, '-', cast(chunk_order as string), '-', source_type) as chunk_id,
    document_id,
    naid,
    chunk_order,
    chunk_text,
    chunk_chars,
    token_estimate,
    page_label,
    source_type,
    abbyy_doc_id
  from numbered
  where length(trim(chunk_text)) > 40;

  create table if not exists jfk_curated.jfk_text_chunks as
    select * from _new_chunks limit 0;

  assert (select count(*) > 0 and count(*) = count(distinct chunk_id) from _new_chunks)
    as 'Missing or duplicate transcript keys';
  assert (
    select count(*) = 11 and to_hex(sha256(string_agg(to_json_string(struct(
      document_id, chunk_id, chunk_order, chunk_text, page_label, doc_shard,
      prev_chunk_order, next_chunk_order
    )), '\n' order by document_id, chunk_order))) = 'a45a30690334c14ad8814ec42f1fda86fb082b776b1839cf6ab272f5140c12a7'
    from jfk_curated.ocr_citation_archive
  ) as 'Missing or altered historical citations. Restore the verified archive before rebuilding';
  assert (
    select count(*) = 11
      and to_hex(sha256(string_agg(to_json_string(struct(document_id, abbyy_doc_id, chunk_order, page_label, chunk_text)), '\n' order by document_id, chunk_order)))
        = '196ae73447baca042b578d0ebff82b0417e317b6f4973f95d15a6fc689fd3283'
      and countif(document_id = '104-10004-10143'
        and abbyy_doc_id = '104-10004-10143__C06932208'
        and chunk_order between 4 and 7) = 4
      and countif(document_id = '104-10326-10014'
        and abbyy_doc_id = '104-10326-10014__c06931192'
        and chunk_order between 7 and 13) = 7
    from _new_chunks
    where document_id in ('104-10004-10143', '104-10326-10014')
  ) as 'Transcript edition changed. Review citations before assigning new positions';
  begin transaction;
    truncate table jfk_curated.jfk_text_chunks;
    insert into jfk_curated.jfk_text_chunks select * from _new_chunks;
  commit transaction;
end;
