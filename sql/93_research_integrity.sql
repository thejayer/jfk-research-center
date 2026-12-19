-- Read only. Compare the live transcript surfaces after a coordinated rebuild.
-- Run independently of the rebuild to measure drift before and after rollout.
with text_by_doc as (
  select document_id, count(*) as chunks, count(distinct chunk_order) as positions,
         count(distinct abbyy_doc_id) as variants
  from jfk_curated.jfk_text_chunks
  where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source')
  group by 1
),
cards as (
  select document_id, count(*) as n
  from jfk_curated.search_ocr_card_excerpts group by 1
),
tokens as (
  select distinct document_id from jfk_curated.search_ocr_document_tokens
),
coverage as (
  select document_id, r.has_ocr, t.chunks, t.positions, t.variants,
         p.chunk_count, c.n as cards, k.document_id is not null as indexed
  from jfk_curated.jfk_records r
  full join text_by_doc t using(document_id)
  full join jfk_curated.search_ocr_page_meta p using(document_id)
  full join cards c using(document_id)
  full join tokens k using(document_id)
)
select
  (select count(*) from jfk_curated.jfk_records) as records,
  (select count(*) from jfk_curated.document_versions) as versions,
  (select countif(release_set = '2021' and release_date is null)
     from jfk_curated.document_versions) as missing_2021_release_dates,
  (select countif(release_set = '2021' and start_date is null)
     from jfk_curated.jfk_records) as missing_current_2021_dates,
  (select countif(start_date < date '0100-01-01')
     from jfk_curated.jfk_records) as implausible_years,
  (select countif(source_kind = 'abbyy-2025-synth' and release_date is not null)
     from jfk_curated.document_versions) as dated_synthetic_versions,
  countif(chunks is not null) as transcripts,
  sum(chunks) as transcript_chunks,
  countif(variants > 1) as mixed_variants,
  countif(chunks != positions) as duplicate_positions,
  countif(has_ocr is distinct from (chunks is not null)) as flag_mismatches,
  countif(chunks is distinct from chunk_count) as reader_mismatches,
  countif(coalesce(cards, 0) != if(chunks is null, 0, 1)) as card_mismatches,
  countif(indexed != (chunks is not null)) as token_mismatches
from coverage;
