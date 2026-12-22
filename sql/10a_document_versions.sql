-- 10a_document_versions.sql
--
-- Purpose:
--   Per-release history for every record. One row per (NAID × release_set).
--   Previously the pipeline collapsed to one row per NAID using "latest
--   release wins" dedup in sql/10, which silently threw away the release
--   history — we saw only the most recent metadata appearance. The 2025
--   release, which ABBYY has OCR'd but for which NARA has not yet
--   published an XLSX manifest, was being tagged with whichever older
--   release the matching RIF came from (2017-2018, 2021, 2022, or 2023),
--   making the site claim "released 2018" next to text that only became
--   readable after the March 2025 unredaction.
--
--   This table keeps one canonical row per (NAID × release) so the
--   document page can show a release history strip, corpus_manifest can
--   correctly flag 2025 coverage, and Phase 1-B redaction diffs have a
--   foundation to build on.
--
-- Dependencies:
--   - jfk_raw.nara_manifest     (the 4 XLSX releases, 72k raw rows)
--   - jfk_staging.abbyy_documents (ABBYY 2025-release OCR'd PDFs)
--   - jfk_staging.docai_documents + docai_text_chunks (loaded OCR)
--
-- Notes on dedup:
--   The NARA XLSX manifests contain same-release duplicates — RIF
--   124-10190-10078 appears 21 times in the 2017-2018 manifest alone
--   (one row per document-part). We collapse those to a single row per
--   (NAID × release) using MAX across available metadata, preferring
--   non-null values.
--
-- ABBYY identifies the release batch. It does not supply a per-file
-- release date or an original NARA URL. Keep both null until verified.
-- Never borrow a prior release's PDF for this version.

-- Handle the actual XLSX timestamp representation before grouping rows.
-- Preserve the historical first-of-month/year convention for partial MM/DD/YYYY
-- dates. Never invent a century for a two-digit year or accept invalid dates.
create temp function manifest_date(s string) as (
  case
    when regexp_contains(trim(s), r'^\d{4}-\d{2}-\d{2}( 00:00:00)?$')
     and substr(trim(s), 1, 10) > '1900-01-01'
     and substr(trim(s), 1, 10) != '2000-01-01'
      then safe.parse_date('%Y-%m-%d', substr(trim(s), 1, 10))
    when regexp_contains(trim(s), r'^\d{1,2}/\d{1,2}/\d{4}$')
     and safe_cast(split(trim(s), '/')[safe_offset(2)] as int64) >= 1900
     and not (
       safe_cast(split(trim(s), '/')[safe_offset(2)] as int64) in (1900, 2000)
       and greatest(1, safe_cast(split(trim(s), '/')[safe_offset(0)] as int64)) = 1
       and greatest(1, safe_cast(split(trim(s), '/')[safe_offset(1)] as int64)) = 1
     )
      then safe.date(
        safe_cast(split(trim(s), '/')[safe_offset(2)] as int64),
        greatest(1, safe_cast(split(trim(s), '/')[safe_offset(0)] as int64)),
        greatest(1, safe_cast(split(trim(s), '/')[safe_offset(1)] as int64))
      )
  end
);

assert manifest_date('2021-12-15 00:00:00') = date '2021-12-15'
   and manifest_date('1964-02-29') = date '1964-02-29'
   and manifest_date('12/00/1978') = date '1978-12-01'
   and manifest_date('00/00/0000') is null
   and manifest_date('01/01/1900') is null
   and manifest_date('00/00/1900') is null
   and manifest_date('1900-01-01') is null
   and manifest_date('1900-01-02') = date '1900-01-02'
   and manifest_date('01/01/2000') is null
   and manifest_date('00/00/2000') is null
   and manifest_date('2000-01-01 00:00:00') is null
   and manifest_date('2000-01-02') = date '2000-01-02'
   and manifest_date('12/00/63') is null
   and manifest_date('2021-02-29') is null
   and manifest_date('') is null
  as 'NARA manifest date parsing failed';

create or replace table jfk_curated.document_versions as
with manifest_grouped as (
  -- Collapse same-release same-NAID duplicates to one row per (NAID × release_set).
  -- Use MAX to prefer non-null values when available.
  select
    record_num                                           as document_id,
    record_num                                           as naid,
    release_set,
    max(manifest_date(release_date))             as release_date,
    max(nullif(trim(coalesce(title, '')), ''))           as raw_title,
    max(nullif(trim(coalesce(agency, '')), ''))          as raw_agency,
    max(nullif(trim(coalesce(agency_from_prefix, '')), '')) as agency_from_prefix,
    max(nullif(trim(coalesce(doc_type, '')), ''))        as raw_doc_type,
    max(nullif(trim(coalesce(from_name, '')), ''))       as raw_from,
    max(nullif(trim(coalesce(to_name, '')), ''))         as raw_to,
    max(nullif(trim(coalesce(originator, '')), ''))      as raw_originator,
    max(nullif(trim(coalesce(comments, '')), ''))        as raw_comments,
    max(nullif(trim(coalesce(formerly_withheld, '')), '')) as raw_withholding,
    max(nullif(trim(coalesce(record_series, '')), ''))   as raw_record_group,
    max(manifest_date(doc_date))                 as doc_date,
    max(safe_cast(num_pages as int64))                   as num_pages,
    max(safe_cast(pages_released as int64))              as pages_released,
    max(pdf_url)                                         as pdf_url
  from jfk_raw.nara_manifest
  group by record_num, release_set
),
abbyy_2025 as (
  -- Keep only the 2025 batch. A separate manifest row supplies display metadata.
  select distinct
    a.normalized_key as document_id,
    a.normalized_key as naid,
    '2025'           as release_set,
    cast(null as date) as release_date,
    cast(null as string) as raw_title,
    cast(null as string) as raw_agency,
    cast(null as string) as agency_from_prefix,
    cast(null as string) as raw_doc_type,
    cast(null as string) as raw_from,
    cast(null as string) as raw_to,
    cast(null as string) as raw_originator,
    cast(null as string) as raw_comments,
    cast(null as string) as raw_withholding,
    cast(null as string) as raw_record_group,
    cast(null as date)   as doc_date,
    cast(null as int64)  as num_pages,
    cast(null as int64)  as pages_released,
    cast(null as string) as pdf_url
  from jfk_staging.abbyy_documents a
  where a.release_batch = '2025-release'
    and a.normalized_key in (select document_id from manifest_grouped)
    and exists (
      select 1 from jfk_staging.abbyy_text_chunks c
      where c.abbyy_doc_id = a.abbyy_doc_id and c.chunk_chars > 40
    )
),
docai_sources as (
  -- Multiple processing logs can describe one input. Only attribute a
  -- release when exactly one loaded PDF backs the document's usable text.
  select d.document_id, min(d.release_set) as release_set
  from jfk_staging.docai_documents d
  where d.processing_status = 'loaded'
    and d.document_id in (
      select document_id from jfk_staging.docai_text_chunks where chunk_chars > 40
    )
    and d.document_id not in (select document_id from abbyy_2025)
  group by d.document_id
  having count(distinct d.release_set) = 1 and count(distinct d.gcs_pdf_uri) = 1
),
combined as (
  select m.*, 'manifest' as source_kind, d.document_id is not null as is_ocr_source
  from manifest_grouped m
  left join docai_sources d using (document_id, release_set)
  union all
  select *, 'abbyy-2025-synth' as source_kind, true as is_ocr_source from abbyy_2025
),
-- Synthesize display fields. Title / description use the same fallback
-- logic as sql/10 but operate per (NAID × release).
enriched as (
  select
    document_id,
    naid,
    release_set,
    release_date,
    source_kind,
    is_ocr_source,
    case
      when length(coalesce(raw_title, '')) > 0 then raw_title
      when length(coalesce(raw_from, '')) > 0 or length(coalesce(raw_to, '')) > 0 then
        concat(
          coalesce(raw_doc_type, 'Record'),
          case when length(coalesce(raw_from, '')) > 0 then concat(' from ', raw_from) else '' end,
          case when length(coalesce(raw_to,   '')) > 0 then concat(' to ',   raw_to)   else '' end
        )
      when length(coalesce(raw_doc_type, '')) > 0 then concat('Untitled ', raw_doc_type)
      else cast(null as string)
    end as title,
    (select string_agg(part, ' · ')
       from unnest([
         raw_originator,
         case when length(coalesce(raw_from, '')) > 0 then concat('From: ', raw_from) end,
         case when length(coalesce(raw_to,   '')) > 0 then concat('To: ',   raw_to)   end,
         raw_comments,
         case when length(coalesce(raw_withholding, '')) > 0
              then concat('Release: ', raw_withholding) end
       ]) as part
       where part is not null and part != ''
    ) as description,
    coalesce(raw_agency, agency_from_prefix) as agency,
    raw_doc_type      as document_type,
    raw_record_group  as record_group,
    doc_date          as start_date,
    doc_date          as end_date,
    num_pages,
    pages_released,
    raw_withholding   as withholding_status,
    pdf_url
  from combined
)
select * from enriched
union all
-- Individually checked scans with no authoritative per-file release date.
select document_id, document_id as naid, 'unassigned', cast(null as date),
       'nara-reviewed', array_length(pages) > 0, title, description, agency, document_type, record_group,
       doc_date, doc_date, pdf_pages, cast(null as int64), cast(null as string), pdf_url
from jfk_staging.nara_verified_v14;
