-- Once only. Back up the publication and topic tables and deploy the mixed-edition reader first.
begin transaction;
-- Maps and aggregate counts stay unchanged. Compare SQL/52 separately.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='4d6aebb24217b43af93495bdd7de994d87f15c4f3cc5a39d17884e71c595eed8'
  from jfk_staging.nara_verified_v6 r) as 'Prior input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='c36a4e6a5b7c3a5c6b214816fdaeb0ab113780cc1030158d7c0f12a7c5963b83'
  from jfk_staging.nara_verified_v7 r) as 'Reviewed input changed';
assert not ((select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-10199-10489','124-10225-10321','124-90056-10006','104-10135-10326','124-10224-10029','124-10264-10134','180-10143-10099')) is distinct from '673c0b14b2ae91bd10980a509c823290ef01b60257693fe968a0d53540c989c5') as 'Earlier file inventory changed';
create temp table batch as
select n.*, c.previous_pdf_url, c.previous_release_set
from jfk_staging.nara_verified_v7 n
join jfk_staging.nara_jan2026_candidates_v1 c using(document_id,pdf_sha256,pdf_url,pdf_pages)
where n.document_id in ('124-10199-10489','124-10225-10321','124-90056-10006','104-10135-10326','124-10224-10029','124-10264-10134','180-10143-10099') and c.prior_status='metadata_only'
  and n.document_id not in (select document_id from jfk_staging.nara_verified_v6)
  and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=7 and count(distinct document_id)=7 and sum(pdf_pages)=58 from batch)
  as 'Unexpected review scope';

-- Pin exact prior rows, including the 11 earlier versions, seven fallback
-- chunks, source links, topic keys and entity scores. Refuse partial reruns.
assert (select count(*)=8 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,entity_id)))='1fc87d5095222e2f8e92a051aff40012b72df10ecde72adc81b96a3bfbad48ce'
  from jfk_curated.jfk_document_entity_map r where document_id in (select document_id from batch)) as 'Changed jfk_document_entity_map';
assert (select count(*)=8 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,topic_slug)))='8c65c964ab0ffbe5ee6ca7e160ceb93c8d6fea75f1ba756ae45cfee2a2904da1'
  from jfk_curated.document_topic_map r where document_id in (select document_id from batch)) as 'Changed document_topic_map';
assert (select count(*)=7 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='51b88fe9b67cd7eeb93b35ef64ea8dab5a58321d47e81405de99f6799bd24378'
  from jfk_curated.jfk_records r where document_id in (select document_id from batch)) as 'Changed jfk_records';
assert (select count(*)=11 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,release_set)))='34199a1cfa7fde97d05f593b57f25bd63eb4c37d2ca5fe4b47299b98bcebd515'
  from jfk_curated.document_versions r where document_id in (select document_id from batch)) as 'Changed document_versions';
assert (select count(*)=7 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,chunk_id)))='15e80482a0309004c92a243df6b40c5a1384b49c56a061183635a27312ab737f'
  from jfk_curated.jfk_text_chunks r where document_id in (select document_id from batch)) as 'Changed jfk_text_chunks';
assert (select countif(not r.has_ocr and r.release_set=b.previous_release_set
  and r.agency=b.agency and r.source_url=b.previous_pdf_url and r.digital_object_url=r.source_url
  and b.pdf_url!=r.source_url)=7 from jfk_curated.jfk_records r join batch b using(document_id))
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

assert (select count(*)=58 and count(distinct chunk_id)=58 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=58 and count(distinct chunk_id)=58 from add_search_ocr_pages)
 and (select count(*)=58 from add_search_ocr_chunks)
 and (select count(*)=7 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=7 from add_search_ocr_document_tokens)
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
assert @@row_count=7 as 'Version count changed';
update jfk_curated.jfk_records r
set has_ocr=true, title=b.title, description=b.description, digital_object_url=b.pdf_url,
    num_pages=b.pdf_pages, release_history=array_concat(
      [struct('unassigned' as release_set, cast(null as date) as release_date, true as is_ocr_source)],
      r.release_history)
from batch b where r.document_id=b.document_id;
assert @@row_count=7 as 'Catalog count changed';
delete from jfk_curated.jfk_text_chunks
where source_type='description' and document_id in (select document_id from batch);
assert @@row_count=7 as 'Fallback count changed';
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
assert (select count(*)=8 from new_hits)
  and not exists (
    select 1 from new_hits h left join jfk_curated.jfk_document_entity_map m using(document_id,entity_id)
    where m.entity_id is null or m.match_source is distinct from if(title_hit,'title','description')
      or m.confidence is distinct from if(title_hit,'high','medium')
      or m.score is distinct from (if(title_hit,1.0,0.0)+if(description_hit,0.6,0.0))
      or m.match_text is not null
  ) as 'Reconcile changed entity scores before publication';

-- SQL/21. The HSCA record also belongs to the CIA topic at medium confidence.
create temp table agency_rows as
select document_id,lower(agency) topic_slug,'high' confidence from changed_records
union all
select document_id,entity_id,'medium' from new_hits join changed_records using(document_id)
where entity_id!=lower(agency);
assert (select count(*)=8 from agency_rows)
  and not exists (
    select document_id,topic_slug from agency_rows except distinct
    select document_id,topic_slug from jfk_curated.document_topic_map
    where document_id in (select document_id from batch)
  ) as 'Agency links changed';
assert (select count(*)=5 and count(distinct document_id)=5
  from jfk_mvp.fbi_docs where document_id in (select document_id from batch)
  and document_id in (select document_id from agency_rows where topic_slug='fbi'))
  as 'Missing fbi_docs';
delete from jfk_mvp.fbi_docs where document_id in (select document_id from batch);
assert @@row_count=5 as 'Changed fbi_docs';
insert into jfk_mvp.fbi_docs
select r.*,a.confidence from changed_records r join agency_rows a using(document_id) where a.topic_slug='fbi';
assert @@row_count=5 as 'Unexpected fbi_docs';
assert (select count(*)=2 and count(distinct document_id)=2
  from jfk_mvp.cia_docs where document_id in (select document_id from batch)
  and document_id in (select document_id from agency_rows where topic_slug='cia'))
  as 'Missing cia_docs';
delete from jfk_mvp.cia_docs where document_id in (select document_id from batch);
assert @@row_count=2 as 'Changed cia_docs';
insert into jfk_mvp.cia_docs
select r.*,a.confidence from changed_records r join agency_rows a using(document_id) where a.topic_slug='cia';
assert @@row_count=2 as 'Unexpected cia_docs';
assert (select count(*)=1 and count(distinct document_id)=1
  from jfk_mvp.hsca_docs where document_id in (select document_id from batch)
  and document_id in (select document_id from agency_rows where topic_slug='hsca'))
  as 'Missing hsca_docs';
delete from jfk_mvp.hsca_docs where document_id in (select document_id from batch);
assert @@row_count=1 as 'Changed hsca_docs';
insert into jfk_mvp.hsca_docs
select r.*,a.confidence from changed_records r join agency_rows a using(document_id) where a.topic_slug='hsca';
assert @@row_count=1 as 'Unexpected hsca_docs';
commit transaction;