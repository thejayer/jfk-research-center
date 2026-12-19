-- One-time upgrade of the six description-only records from Phase 3D.
-- Run SQL/09, the preview and the snapshot step first. See docs/january-verified-expansion.md.
begin transaction;
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='cfe34b4839f6426567e4212c4bdffbd3a37f086d3847140f80336519899c51aa'
  from jfk_staging.nara_verified_v2 r) as 'Prior publication input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='fea7cef660e49f5e1c9e28ac03307bb0ae3c0b640c29c1123122424550a4e630'
  from jfk_staging.nara_verified_v3 r) as 'Transcript input changed';

create temp table batch as
select n.*, p.description as prior_description
from jfk_staging.nara_verified_v3 n
join jfk_staging.nara_verified_v2 p using(document_id, pdf_sha256, pdf_pages, pdf_url)
where array_length(p.pages)=0 and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=6 and count(distinct document_id)=6 and sum(pdf_pages)=85 from batch)
  as 'Unexpected transcript scope';

-- Check both identity and prior state before replacing any fallback.
assert (select count(*)=6 and count(distinct document_id)=6
    and countif(v.naid=b.document_id and v.source_kind='nara-reviewed' and not v.is_ocr_source
      and v.release_set='unassigned' and v.release_date is null and v.pdf_url=b.pdf_url
      and v.num_pages=b.pdf_pages and v.description=b.prior_description)=6
  from batch b join jfk_curated.document_versions v using(document_id)) as 'Version changed';
assert (select count(*)=6 and count(distinct document_id)=6
    and countif(r.naid=b.document_id and not r.has_ocr and r.num_pages=b.pdf_pages
      and r.release_set='unassigned' and r.release_date is null and r.description=b.prior_description
      and r.source_url=b.pdf_url and r.digital_object_url=b.pdf_url
      and array_length(r.release_history)=1 and r.release_history[safe_offset(0)].release_set='unassigned'
      and r.release_history[safe_offset(0)].release_date is null
      and not r.release_history[safe_offset(0)].is_ocr_source)=6
  from batch b join jfk_curated.jfk_records r using(document_id)) as 'Catalog changed';
assert (select count(*)=6 and count(distinct document_id)=6
    and countif(c.source_type='description' and c.chunk_order=0 and c.chunk_text=trim(b.prior_description)
      and c.chunk_id=concat(b.document_id,'-0-description'))=6
  from batch b join jfk_curated.jfk_text_chunks c using(document_id)) as 'Existing text changed';

create temp table add_jfk_text_chunks as
select concat(document_id,'-',cast(pos as string),'-nara_reviewed') as chunk_id,
 document_id, document_id as naid, pos as chunk_order, body as chunk_text, length(body) as chunk_chars,
 cast(length(body)/4 as int64) as token_estimate, format('p. %d',pos+1) as page_label,
 'nara_reviewed' as source_type, cast(null as string) as abbyy_doc_id
from batch cross join unnest(pages) body with offset pos;

create temp table add_search_ocr_card_excerpts as
select
  document_id,
  chunk_id,
  chunk_order,
  page_label,
  substr(chunk_text, 1, 500) as excerpt
from add_jfk_text_chunks
where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed')
qualify row_number() over (
  partition by document_id
  order by chunk_order, chunk_id
) = 1;

create temp table add_search_ocr_document_tokens as
select
  token,
  document_id
from (
  select
    document_id,
    token
  from add_jfk_text_chunks,
  unnest(regexp_extract_all(lower(chunk_text), r'[a-z0-9]{3,}')) as token
  where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed')
)
group by token, document_id;

create temp table add_search_ocr_chunks as
select
  document_id,
  chunk_id,
  chunk_order,
  chunk_text,
  page_label,
  source_type
from add_jfk_text_chunks
where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed');

create temp table add_search_ocr_page_meta as
select
  document_id,
  count(*) as chunk_count,
  min(chunk_order) as first_chunk_order,
  max(chunk_order) as last_chunk_order,
  mod(abs(farm_fingerprint(document_id)), 256) as doc_shard
from add_jfk_text_chunks
where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed')
group by document_id;

create temp table add_search_ocr_pages as
select
  document_id,
  chunk_id,
  chunk_order,
  chunk_text,
  page_label,
  source_type,
  mod(abs(farm_fingerprint(document_id)), 256) as doc_shard,
  lag(chunk_order) over (
    partition by document_id
    order by chunk_order, chunk_id
  ) as prev_chunk_order,
  lead(chunk_order) over (
    partition by document_id
    order by chunk_order, chunk_id
  ) as next_chunk_order
from add_jfk_text_chunks
where source_type in ('abbyy_ocr', 'docai_ocr', 'primary_source', 'nara_reviewed');

assert (select count(*)=85 and count(distinct chunk_id)=85 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=85 and count(distinct chunk_id)=85 from add_search_ocr_pages)
 and (select count(*)=85 from add_search_ocr_chunks)
 and (select count(*)=6 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=6 from add_search_ocr_document_tokens)
 and not exists (
   select 1 from batch r left join add_search_ocr_page_meta m using(document_id)
   where m.document_id is null or m.chunk_count!=r.pdf_pages
      or m.first_chunk_order!=0 or m.last_chunk_order!=r.pdf_pages-1
 ) as 'Reader or search mismatches';
assert not exists (select 1 from jfk_curated.search_ocr_card_excerpts where document_id in (select document_id from batch)) as 'Existing search_ocr_card_excerpts entry';
assert not exists (select 1 from jfk_curated.search_ocr_document_tokens where document_id in (select document_id from batch)) as 'Existing search_ocr_document_tokens entry';
assert not exists (select 1 from jfk_curated.search_ocr_chunks where document_id in (select document_id from batch)) as 'Existing search_ocr_chunks entry';
assert not exists (select 1 from jfk_curated.search_ocr_page_meta where document_id in (select document_id from batch)) as 'Existing search_ocr_page_meta entry';
assert not exists (select 1 from jfk_curated.search_ocr_pages where doc_shard between 0 and 255 and document_id in (select document_id from batch)) as 'Existing search_ocr_pages entry';

update jfk_curated.document_versions v
set is_ocr_source=true, description=b.description
from batch b where v.document_id=b.document_id;
assert @@row_count=6 as 'Version count changed';
update jfk_curated.jfk_records r
set has_ocr=true, description=b.description,
    release_history=[struct(r.release_set as release_set, r.release_date as release_date, true as is_ocr_source)]
from batch b where r.document_id=b.document_id;
assert @@row_count=6 as 'Catalog count changed';
delete from jfk_curated.jfk_text_chunks
where source_type='description' and document_id in (select document_id from batch);
assert @@row_count=6 as 'Fallback count changed';
insert into jfk_curated.jfk_text_chunks (chunk_id, document_id, naid, chunk_order, chunk_text, chunk_chars, token_estimate, page_label, source_type, abbyy_doc_id)
select chunk_id, document_id, naid, chunk_order, chunk_text, chunk_chars, token_estimate, page_label, source_type, abbyy_doc_id from add_jfk_text_chunks;
insert into jfk_curated.search_ocr_card_excerpts (document_id, chunk_id, chunk_order, page_label, excerpt)
select document_id, chunk_id, chunk_order, page_label, excerpt from add_search_ocr_card_excerpts;
insert into jfk_curated.search_ocr_document_tokens (token, document_id)
select token, document_id from add_search_ocr_document_tokens;
insert into jfk_curated.search_ocr_chunks (document_id, chunk_id, chunk_order, chunk_text, page_label, source_type)
select document_id, chunk_id, chunk_order, chunk_text, page_label, source_type from add_search_ocr_chunks;
insert into jfk_curated.search_ocr_page_meta (document_id, chunk_count, first_chunk_order, last_chunk_order, doc_shard)
select document_id, chunk_count, first_chunk_order, last_chunk_order, doc_shard from add_search_ocr_page_meta;
insert into jfk_curated.search_ocr_pages (document_id, chunk_id, chunk_order, chunk_text, page_label, source_type, doc_shard, prev_chunk_order, next_chunk_order)
select document_id, chunk_id, chunk_order, chunk_text, page_label, source_type, doc_shard, prev_chunk_order, next_chunk_order from add_search_ocr_pages;
commit transaction;
