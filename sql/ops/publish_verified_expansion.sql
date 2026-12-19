-- Once only, after reviewing SQL/09 and the rebuild preview. No existing record can be changed.
begin transaction;
assert (select count(*)=11 and sum(array_length(pages))=24
  and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='cfe34b4839f6426567e4212c4bdffbd3a37f086d3847140f80336519899c51aa'
  from jfk_staging.nara_verified_v2 r) as 'Reviewed publication input changed';
create temp table batch as
select * from jfk_staging.nara_verified_v2 where document_id != '179-10003-10015';
assert (select count(*)=10 and count(distinct document_id)=10 and sum(pdf_pages)=107
  and countif(array_length(pages)=pdf_pages)=4 and countif(array_length(pages)=0)=6
  and sum(array_length(pages))=22 from batch) as 'Unexpected batch';
create temp table add_document_versions as
select document_id, document_id as naid, 'unassigned' as release_set, cast(null as date) as release_date,
       'nara-reviewed' as source_kind, array_length(pages)>0 as is_ocr_source, title, description, agency, document_type, record_group,
       doc_date as start_date, doc_date as end_date, pdf_pages as num_pages, cast(null as int64) as pages_released, cast(null as string) as withholding_status, pdf_url
from batch;

create temp table add_jfk_records as
with

  manifest_ranked as (
    select *,
      row_number() over (partition by naid order by release_order asc) as manifest_rn
    from (select *, 6 as release_order from add_document_versions)
    where source_kind in ('manifest', 'nara-reviewed')
  ),
  metadata_row as (
    select * from manifest_ranked where manifest_rn = 1
  ),

  latest_row as (
    select *,
      row_number() over (partition by naid order by release_order asc) as overall_rn
    from (select *, 6 as release_order from add_document_versions)
  ),
  latest_by_naid as (
    select naid, release_set as latest_release_set, release_date as latest_release_date
    from latest_row where overall_rn = 1
  ),

  agg as (
    select
      naid,
      logical_or(is_ocr_source) as has_ocr,
      array_agg(
        struct(release_set, release_date, is_ocr_source)
        order by release_order desc
      ) as release_history
    from (select *, 6 as release_order from add_document_versions)
    group by naid
  )
  select
    m.document_id                                    as document_id,
    m.naid                                           as naid,
    coalesce(m.title, concat('Untitled Record'))     as title,
    m.description                                    as description,
    m.record_group                                   as record_group,
    m.agency                                         as agency,
    'JFK Assassination Records Collection'           as collection_name,
    m.start_date                                     as start_date,
    m.end_date                                       as end_date,
    l.latest_release_date                            as release_date,
    l.latest_release_set                             as release_set,



    m.pdf_url                                        as source_url,
    cast(null as string)                             as thumbnail_url,
    m.pdf_url                                        as digital_object_url,
    m.document_type                                  as document_type,
    a.has_ocr                                        as has_ocr,
    case when length(trim(coalesce(m.pdf_url, ''))) > 0 then true else false end as has_digital_object,
    m.num_pages                                      as num_pages,
    m.pages_released                                 as pages_released,
    m.withholding_status                             as withholding_status,
    a.release_history                                as release_history
  from metadata_row m
  join latest_by_naid l using (naid)
  join agg           a using (naid);

create temp table add_jfk_text_chunks as
select concat(document_id,'-',cast(pos as string),'-nara_reviewed') as chunk_id,
 document_id, document_id as naid, pos as chunk_order, body as chunk_text, length(body) as chunk_chars,
 cast(length(body)/4 as int64) as token_estimate, format('p. %d',pos+1) as page_label,
 'nara_reviewed' as source_type, cast(null as string) as abbyy_doc_id
from batch cross join unnest(pages) body with offset pos
union all
select concat(document_id, '-0-description'), document_id, document_id, 0, trim(description),
       length(trim(description)), cast(length(trim(description))/4 as int64), null, 'description', null
from batch where array_length(pages)=0 and length(trim(description))>40;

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
assert (select count(*)=28 and count(distinct chunk_id)=28 and countif(source_type='description')=6 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=10 and count(distinct document_id)=10
  from add_jfk_records where release_date is null and release_set='unassigned') as 'Record mismatch';
assert (select count(*)=22 and count(distinct chunk_id)=22 from add_search_ocr_pages)
 and (select count(*)=22 from add_search_ocr_chunks)
 and (select count(*)=4 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=4 from add_search_ocr_document_tokens)
 and not exists (
   select 1 from add_jfk_records r left join add_search_ocr_page_meta m using(document_id)
   where r.has_ocr is distinct from (m.document_id is not null)
      or m.chunk_count!=r.num_pages or m.first_chunk_order!=0 or m.last_chunk_order!=r.num_pages-1
 ) as 'Reader or search mismatches';
assert not exists (select 1 from jfk_curated.document_versions where document_id in (select document_id from add_jfk_records)) as 'Existing document_versions entry';
assert not exists (select 1 from jfk_curated.jfk_records where document_id in (select document_id from add_jfk_records)) as 'Existing jfk_records entry';
assert not exists (select 1 from jfk_curated.jfk_text_chunks where document_id in (select document_id from add_jfk_records)) as 'Existing jfk_text_chunks entry';
assert not exists (select 1 from jfk_curated.search_ocr_card_excerpts where document_id in (select document_id from add_jfk_records)) as 'Existing search_ocr_card_excerpts entry';
assert not exists (select 1 from jfk_curated.search_ocr_document_tokens where document_id in (select document_id from add_jfk_records)) as 'Existing search_ocr_document_tokens entry';
assert not exists (select 1 from jfk_curated.search_ocr_chunks where document_id in (select document_id from add_jfk_records)) as 'Existing search_ocr_chunks entry';
assert not exists (select 1 from jfk_curated.search_ocr_page_meta where document_id in (select document_id from add_jfk_records)) as 'Existing search_ocr_page_meta entry';
assert not exists (select 1 from jfk_curated.search_ocr_pages where doc_shard between 0 and 255 and document_id in (select document_id from add_jfk_records)) as 'Existing search_ocr_pages entry';
insert into jfk_curated.document_versions (document_id, naid, release_set, release_date, source_kind, is_ocr_source, title, description, agency, document_type, record_group, start_date, end_date, num_pages, pages_released, withholding_status, pdf_url)
select document_id, naid, release_set, release_date, source_kind, is_ocr_source, title, description, agency, document_type, record_group, start_date, end_date, num_pages, pages_released, withholding_status, pdf_url from add_document_versions;
insert into jfk_curated.jfk_records (document_id, naid, title, description, record_group, agency, collection_name, start_date, end_date, release_date, release_set, source_url, thumbnail_url, digital_object_url, document_type, has_ocr, has_digital_object, num_pages, pages_released, withholding_status, release_history)
select document_id, naid, title, description, record_group, agency, collection_name, start_date, end_date, release_date, release_set, source_url, thumbnail_url, digital_object_url, document_type, has_ocr, has_digital_object, num_pages, pages_released, withholding_status, release_history from add_jfk_records;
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
