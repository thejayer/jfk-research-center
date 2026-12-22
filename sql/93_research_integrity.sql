-- Read only. Compare the live transcript surfaces after a coordinated rebuild.
-- Run independently of the rebuild to measure drift before and after rollout.
-- Compare actual reader keys as well as the independently refreshed metadata.
-- Exclude full text from this bounded audit. SQL/09 checks edition content.
with expected_pages as (
  select document_id, chunk_id, chunk_order, page_label, source_type, abbyy_doc_id,
         mod(abs(farm_fingerprint(document_id)), 256) as doc_shard,
         lag(chunk_order) over w as prev_chunk_order,
         lead(chunk_order) over w as next_chunk_order
  from jfk_curated.jfk_text_chunks
  where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed')
  window w as (partition by document_id order by chunk_order, chunk_id)
),
actual_pages as (
  select document_id, chunk_id, chunk_order, page_label, source_type, doc_shard,
         prev_chunk_order, next_chunk_order, count(*) over (partition by chunk_id) as copies
  from jfk_curated.search_ocr_pages
  where doc_shard between 0 and 255
),
page_errors as (
  select document_id, count(*) as bad_keys
  from expected_pages e full join actual_pages a using(document_id, chunk_id)
  where e.chunk_order is distinct from a.chunk_order or a.copies is distinct from 1
     or e.page_label is distinct from a.page_label or e.source_type is distinct from a.source_type
     or e.doc_shard is distinct from a.doc_shard
     or e.prev_chunk_order is distinct from a.prev_chunk_order
     or e.next_chunk_order is distinct from a.next_chunk_order
  group by 1
),
text_by_doc as (
  select document_id, count(*) as chunks, count(distinct chunk_order) as positions,
         count(distinct abbyy_doc_id) as variants,
         min(chunk_order) as first_order, max(chunk_order) as last_order
  from expected_pages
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
         p.chunk_count, x.bad_keys,
         (p.first_chunk_order is distinct from t.first_order
          or p.last_chunk_order is distinct from t.last_order
          or (p.chunk_count is not null and
              p.doc_shard is distinct from mod(abs(farm_fingerprint(p.document_id)), 256))) as bad_bounds,
         c.n as cards, k.document_id is not null as indexed
  from jfk_curated.jfk_records r
  full join text_by_doc t using(document_id)
  full join jfk_curated.search_ocr_page_meta p using(document_id)
  full join page_errors x using(document_id)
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
  (select countif(start_date <= date '1900-01-01' or start_date = date '2000-01-01')
     from jfk_curated.jfk_records) as implausible_years,
  (select countif(source_kind = 'abbyy-2025-synth' and release_date is not null)
     from jfk_curated.document_versions) as dated_synthetic_versions,
  countif(chunks is not null) as transcripts,
  sum(chunks) as transcript_chunks,
  countif(variants > 1) as mixed_variants,
  countif(chunks != positions) as duplicate_positions,
  countif(has_ocr is distinct from (chunks is not null)) as flag_mismatches,
  countif(chunks is distinct from chunk_count or bad_bounds or bad_keys is not null) as reader_mismatches,
  countif(coalesce(cards, 0) != if(chunks is null, 0, 1)) as card_mismatches,
  countif(indexed != (chunks is not null)) as token_mismatches
from coverage;
