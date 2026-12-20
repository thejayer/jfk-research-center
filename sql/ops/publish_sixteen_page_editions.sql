-- Once only. Back up the publication and topic tables and deploy the mixed-edition reader first.
begin transaction;
-- Maps and aggregate counts stay unchanged. Compare SQL/52 separately.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='e48f86651734efa0f8a1a2535e2611424a18f4d33ad9084ff28813ea5c027f34'
  from jfk_staging.nara_verified_v8 r) as 'Prior input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='520ea7d97b3163acc5c4c4b241780ec6a0005c62374c99c31cdf8a743422d5ca'
  from jfk_staging.nara_verified_v9 r) as 'Reviewed input changed';
assert not ((select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-10287-10185','124-10292-10057','124-10371-10131')) is distinct from '99c127b4ae4e84d19a64bb68f700e503545b3baf8ca8032c9bfee7f9d3be9fea') as 'Earlier file inventory changed';
create temp table batch as
select n.*, c.previous_pdf_url, c.previous_release_set
from jfk_staging.nara_verified_v9 n
join jfk_staging.nara_jan2026_candidates_v1 c using(document_id,pdf_sha256,pdf_url,pdf_pages)
where n.document_id in ('124-10287-10185','124-10292-10057','124-10371-10131') and c.prior_status='metadata_only'
  and n.document_id not in (select document_id from jfk_staging.nara_verified_v8)
  and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=3 and count(distinct document_id)=3 and sum(pdf_pages)=48 from batch)
  as 'Unexpected review scope';

-- Pin exact prior rows, including the five earlier versions, three fallback
-- chunks, source links, topic keys and entity scores. Refuse partial reruns.
assert (select count(*)=3 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,entity_id)))='2424af47842a576dc87af2164f1b06d0fd67e75c3a5649129b07bc27781374f5'
  from jfk_curated.jfk_document_entity_map r where document_id in (select document_id from batch)) as 'Changed jfk_document_entity_map';
assert (select count(*)=4 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,topic_slug)))='dd598d0fbf2d121c6238bbd0afc0c76520038b825cc385f7ac9d8743ed7c9e6c'
  from jfk_curated.document_topic_map r where document_id in (select document_id from batch)) as 'Changed document_topic_map';
assert (select count(*)=3 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='fac67e2de031b544d8d5e5471d8bb3b2d626b6db269c592a60f8b8ea8a0b0133'
  from jfk_curated.jfk_records r where document_id in (select document_id from batch)) as 'Changed jfk_records';
assert (select count(*)=5 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,release_set)))='f9cf7dad9bbfd5cfabee43eaaaef3ca8948f29238982ec9bd5385b4f841e9b56'
  from jfk_curated.document_versions r where document_id in (select document_id from batch)) as 'Changed document_versions';
assert (select count(*)=3 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,chunk_id)))='869353fc0ea7712fbb7932ee55f6b22c675122719485bdc90d879aa03a9e67e2'
  from jfk_curated.jfk_text_chunks r where document_id in (select document_id from batch)) as 'Changed jfk_text_chunks';
assert (select countif(not r.has_ocr and r.release_set=b.previous_release_set
  and r.agency=b.agency and r.source_url=b.previous_pdf_url and r.digital_object_url=r.source_url
  and b.pdf_url!=r.source_url)=3 from jfk_curated.jfk_records r join batch b using(document_id))
  as 'Catalog linkage changed';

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

assert (select count(*)=48 and count(distinct chunk_id)=48 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=48 and count(distinct chunk_id)=48 from add_search_ocr_pages)
 and (select count(*)=48 from add_search_ocr_chunks)
 and (select count(*)=3 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=3 from add_search_ocr_document_tokens)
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

insert into jfk_curated.document_versions
  (document_id, naid, release_set, release_date, source_kind, is_ocr_source,
   title, description, agency, document_type, record_group, start_date, end_date,
   num_pages, pages_released, withholding_status, pdf_url)
select document_id, document_id, 'unassigned', cast(null as date), 'nara-reviewed', true,
       title, description, agency, document_type, record_group, doc_date, doc_date,
       pdf_pages, null, null, pdf_url from batch;
assert @@row_count=3 as 'Version count changed';
update jfk_curated.jfk_records r
set has_ocr=true, title=b.title, description=b.description, digital_object_url=b.pdf_url,
    num_pages=b.pdf_pages, release_history=array_concat(
      [struct('unassigned' as release_set, cast(null as date) as release_date, true as is_ocr_source)],
      r.release_history)
from batch b where r.document_id=b.document_id;
assert @@row_count=3 as 'Catalog count changed';
delete from jfk_curated.jfk_text_chunks
where source_type='description' and document_id in (select document_id from batch);
assert @@row_count=3 as 'Fallback count changed';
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

-- SQL/13. The reviewed source is scored on metadata, not as ABBYY.
create temp table changed_records as
select * from jfk_curated.jfk_records where document_id in (select document_id from batch);
create temp table new_hits as
with alias_expansion as (
  select
    e.entity_id,
    lower(regexp_replace(alias, r'([.\\+*?\[\]{}()|^$])', r'\\\1')) as alias_re
  from jfk_curated.jfk_entities e,
  unnest(e.aliases) as alias
)
select r.document_id, a.entity_id,
  logical_or(regexp_contains(lower(r.title),format(r'\b%s\b',a.alias_re))) title_hit,
  logical_or(regexp_contains(lower(r.description),format(r'\b%s\b',a.alias_re))) description_hit
from changed_records r cross join alias_expansion a
group by 1,2 having title_hit or description_hit;

-- Equal key counts plus an exact match on every distinct projected pair.
assert (select count(*)=3 from new_hits)
  and not exists (
    select 1 from new_hits h left join jfk_curated.jfk_document_entity_map m using(document_id,entity_id)
    where m.entity_id is null or m.match_source is distinct from if(title_hit,'title','description')
      or m.confidence is distinct from if(title_hit,'high','medium')
      or m.score is distinct from (if(title_hit,1.0,0.0)+if(description_hit,0.6,0.0))
      or m.match_text is not null
  ) as 'Reconcile changed entity scores before publication';

-- SQL/21. The Veciana record also belongs to the CIA topic at medium confidence.
create temp table agency_rows as
select document_id,lower(agency) topic_slug,'high' confidence from changed_records
union all
select document_id,entity_id,'medium' from new_hits join changed_records using(document_id)
where entity_id='cia' and entity_id!=lower(agency);
assert (select count(*)=4 from agency_rows)
  and not exists (
    select document_id,topic_slug from agency_rows except distinct
    select document_id,topic_slug from jfk_curated.document_topic_map
    where document_id in (select document_id from batch)
  ) as 'Agency links changed';
assert (select count(*)=3 and count(distinct document_id)=3
  from jfk_mvp.fbi_docs where document_id in (select document_id from batch)
  and document_id in (select document_id from agency_rows where topic_slug='fbi'))
  as 'Missing fbi_docs';
delete from jfk_mvp.fbi_docs where document_id in (select document_id from batch);
assert @@row_count=3 as 'Changed fbi_docs';
insert into jfk_mvp.fbi_docs
select r.*,a.confidence from changed_records r join agency_rows a using(document_id) where a.topic_slug='fbi';
assert @@row_count=3 as 'Unexpected fbi_docs';
assert (select count(*)=1 and count(distinct document_id)=1
  from jfk_mvp.cia_docs where document_id in (select document_id from batch)
  and document_id in (select document_id from agency_rows where topic_slug='cia'))
  as 'Missing cia_docs';
delete from jfk_mvp.cia_docs where document_id in (select document_id from batch);
assert @@row_count=1 as 'Changed cia_docs';
insert into jfk_mvp.cia_docs
select r.*,a.confidence from changed_records r join agency_rows a using(document_id) where a.topic_slug='cia';
assert @@row_count=1 as 'Unexpected cia_docs';

-- The calendar is a separate copy outside document_topic_map.
assert (select count(*)=1 and countif(document_id='124-10287-10185')=1
  from jfk_mvp.timeline_1963_docs where document_id in (select document_id from batch))
  as 'Unexpected prior timeline membership';
delete from jfk_mvp.timeline_1963_docs where document_id in (select document_id from batch);
assert @@row_count=1 as 'Changed timeline';
insert into jfk_mvp.timeline_1963_docs
select * from changed_records where start_date between date '1963-01-01' and date '1963-12-31';
assert @@row_count=1 as 'Unexpected timeline count';
commit transaction;
