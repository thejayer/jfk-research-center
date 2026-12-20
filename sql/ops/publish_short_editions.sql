-- Once only. Back up the publication and topic tables and deploy the mixed-edition reader first.
begin transaction;
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='2bac02a1edc16db4a465fdae3bc7b4b850bdb07a2bf71e33105743500afda6dc'
  from jfk_staging.nara_verified_v4 r) as 'Prior input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='9b9a5aec4dfe4d9eff5158004b4937147bf8a4d14a1d65e8cf64e12119560f9c'
  from jfk_staging.nara_verified_v5 r) as 'Reviewed input changed';
assert not ((select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-90039-10004','124-90055-10279','124-90086-10241','124-90137-10052','124-90141-10015','124-90055-10019','124-90086-10240','124-90104-10087','124-90141-10027','124-90146-10081')) is distinct from '91b34f9b9b2e433e392e4724f2531d1d54d9897066948d871204df5568112aba') as 'Earlier file inventory changed';
create temp table batch as
select n.*, c.previous_pdf_url
from jfk_staging.nara_verified_v5 n
join jfk_staging.nara_jan2026_candidates_v1 c using(document_id,pdf_sha256,pdf_url,pdf_pages)
where n.document_id in ('124-90039-10004','124-90055-10279','124-90086-10241','124-90137-10052','124-90141-10015','124-90055-10019','124-90086-10240','124-90104-10087','124-90141-10027','124-90146-10081') and c.prior_status='metadata_only'
  and n.document_id not in (select document_id from jfk_staging.nara_verified_v4)
  and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=10 and count(distinct document_id)=10 and sum(pdf_pages)=25 from batch)
  as 'Unexpected review scope';

-- An additional file never changes the earlier releases.
assert (select count(*)=20 and count(distinct struct_key)=20
  and countif(source_kind='manifest' and not is_ocr_source and release_set in ('2017-2018','2022'))=20
  from (select *,concat(document_id,'/',release_set) struct_key from jfk_curated.document_versions
        where document_id in (select document_id from batch))) as 'Prior editions changed';
assert (select count(*)=10 and count(distinct document_id)=10
    and countif(r.naid=b.document_id and not r.has_ocr and (r.start_date is not distinct from b.doc_date)
      and r.release_set='2022' and r.source_url=b.previous_pdf_url and r.digital_object_url=b.previous_pdf_url
      and array_length(r.release_history)=2 and not exists (
        select 1 from unnest(r.release_history) h where h.is_ocr_source or h.release_set not in ('2017-2018','2022')
      ))=10
  from batch b join jfk_curated.jfk_records r using(document_id)) as 'Catalog changed';
-- Two 33-character descriptions never met the chunk threshold.
assert (select count(*)=10 and count(distinct document_id)=10
    and countif(if(b.document_id in ('124-90039-10004','124-90055-10279'),
        c.document_id is null and length(trim(r.description))=33,
        c.source_type='description' and c.chunk_order=0 and c.chunk_text=trim(r.description)
        and c.chunk_id=concat(b.document_id,'-0-description')))=10
  from batch b join jfk_curated.jfk_records r using(document_id)
  left join jfk_curated.jfk_text_chunks c using(document_id)) as 'Existing text changed';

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

assert (select count(*)=25 and count(distinct chunk_id)=25 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=25 and count(distinct chunk_id)=25 from add_search_ocr_pages)
 and (select count(*)=25 from add_search_ocr_chunks)
 and (select count(*)=10 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=10 from add_search_ocr_document_tokens)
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
assert @@row_count=10 as 'Version count changed';
update jfk_curated.jfk_records r
set has_ocr=true, title=b.title, description=b.description, digital_object_url=b.pdf_url,
    num_pages=b.pdf_pages, release_history=array_concat(
      [struct('unassigned' as release_set, cast(null as date) as release_date, true as is_ocr_source)],
      r.release_history)
from batch b where r.document_id=b.document_id;
assert @@row_count=10 as 'Catalog count changed';
delete from jfk_curated.jfk_text_chunks
where source_type='description' and document_id in (select document_id from batch);
assert @@row_count=8 as 'Fallback count changed';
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

-- Compare these ten records with SQL/13, 21, 21b and 36 before applying.
-- All ten belong to FBI by agency. Only three also qualify for Cuba.
-- The timeline is a separate copy, not a document_topic_map slug.
create temp table changed_records as
select * from jfk_curated.jfk_records where document_id in (select document_id from batch);
assert (select countif(agency='FBI')=10 from changed_records) as 'FBI scope changed';
assert (select count(*)=10 and count(distinct document_id)=10 and countif(topic_slug='fbi')=10
  from jfk_curated.document_topic_map where document_id in (select document_id from batch))
  as 'Earlier topic links changed';

delete from jfk_mvp.fbi_docs where document_id in (select document_id from batch);
assert @@row_count=10 as 'FBI copies changed';
insert into jfk_mvp.fbi_docs select r.*, 'high' as confidence from changed_records r;
delete from jfk_mvp.timeline_1963_docs where document_id in (select document_id from batch);
assert @@row_count=1 as 'Timeline changed';
insert into jfk_mvp.timeline_1963_docs
select * from changed_records where start_date between date '1963-01-01' and date '1963-12-31';
assert @@row_count=1 as 'Unexpected timeline membership';

assert not exists (select 1 from jfk_mvp.cuba_docs where document_id in (select document_id from batch))
  as 'Earlier Cuba membership changed';
insert into jfk_mvp.cuba_docs
select r.* from changed_records r
where regexp_contains(lower(coalesce(r.title, '')),       r'\b(cuba|cuban|castro|jmwave|dre|fpcc)\b')
   or regexp_contains(lower(coalesce(r.description, '')), r'\b(cuba|cuban|castro|jmwave|dre|fpcc)\b');
assert @@row_count=3 as 'Unexpected Cuba membership';
insert into jfk_curated.document_topic_map (document_id,topic_slug)
select document_id,'cuba' from jfk_mvp.cuba_docs where document_id in (select document_id from batch);
assert @@row_count=3 as 'Cuba links changed';

-- SQL/13 scores reviewed records by metadata only. Neither side has
-- a pair of entity hits, so no SQL/32 co-occurrence row changes.
assert (select count(*)=7 and count(distinct document_id)=7
    and countif(entity_id='fbi' and match_source='description' and confidence='medium' and score=0.6)=7
  from jfk_curated.jfk_document_entity_map where document_id in (select document_id from batch))
  as 'Earlier entity matches changed';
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
assert (select count(*)=1 and countif(document_id='124-90137-10052' and entity_id='fbi'
  and description_hit and not title_hit)=1 from new_hits) as 'Unexpected entity matches';
delete from jfk_curated.jfk_document_entity_map
where document_id in (select document_id from batch)
  and document_id not in (select document_id from new_hits);
assert @@row_count=6 as 'Entity delta changed';
assert (select count(*)=1 from jfk_curated.jfk_document_entity_map
  join new_hits using(document_id,entity_id)) as 'Expected retained FBI match missing';
commit transaction;

