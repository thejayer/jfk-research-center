-- Once only. Back up the publication and topic tables and deploy the mixed-edition reader first.
begin transaction;
-- Publish page data, topic rows, graph and a full SQL/52 refresh together.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='520ea7d97b3163acc5c4c4b241780ec6a0005c62374c99c31cdf8a743422d5ca'
  from jfk_staging.nara_verified_v9 r) as 'Prior input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='063c50031e6e78145c24068b25cea167b76e9cf7a3c32fd2bd7c5dbaf2aeb406'
  from jfk_staging.nara_verified_v10 r) as 'Reviewed input changed';
assert not ((select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-10210-10284','124-10214-10018')) is distinct from '9ab1585ebbbb3b7e332f048e5beb32e1e0568946e5ea43877c5761b6b7787545') as 'Earlier file inventory changed';
create temp table batch as
select n.*, c.previous_pdf_url, c.previous_release_set
from jfk_staging.nara_verified_v10 n
join jfk_staging.nara_jan2026_candidates_v1 c using(document_id,pdf_sha256,pdf_url,pdf_pages)
where n.document_id in ('124-10210-10284','124-10214-10018') and c.prior_status='metadata_only'
  and n.document_id not in (select document_id from jfk_staging.nara_verified_v9)
  and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=2 and count(distinct document_id)=2 and sum(pdf_pages)=36 from batch)
  as 'Unexpected review scope';

-- Pin exact prior rows, including the two earlier versions, two fallback
-- chunks, source links, topic keys and entity scores. Refuse partial reruns.
assert (select count(*)=2 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,entity_id)))='d4bc4f869a17f6b65428b037283d6fea141d42250bdbdc249ec430a04335d6a3'
  from jfk_curated.jfk_document_entity_map r where document_id in (select document_id from batch)) as 'Changed jfk_document_entity_map';
assert (select count(*)=2 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,topic_slug)))='58b9cadd1fd2d63b823f82d3c07aed4f845cbf7b43d66dba32c73bab2be8fd08'
  from jfk_curated.document_topic_map r where document_id in (select document_id from batch)) as 'Changed document_topic_map';
assert (select count(*)=2 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='e5fc4471590dbd031632a2435148bd61a6ad4b6f668eeec04ba08de213d05148'
  from jfk_curated.jfk_records r where document_id in (select document_id from batch)) as 'Changed jfk_records';
assert (select count(*)=2 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,release_set)))='d77334211bff2ec7f464171f28ae3282e414b9a701583dd9d6da8dc6479d54bc'
  from jfk_curated.document_versions r where document_id in (select document_id from batch)) as 'Changed document_versions';
assert (select count(*)=2 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,chunk_id)))='354c202dccd7bc48436180391d1f50f2a04c0d352a3eab13f62154cc479f27f1'
  from jfk_curated.jfk_text_chunks r where document_id in (select document_id from batch)) as 'Changed jfk_text_chunks';
assert (select countif(not r.has_ocr and r.release_set=b.previous_release_set
  and r.agency=b.agency and r.source_url=b.previous_pdf_url and r.digital_object_url=r.source_url
  and b.pdf_url!=r.source_url)=2 from jfk_curated.jfk_records r join batch b using(document_id))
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

assert (select count(*)=36 and count(distinct chunk_id)=36 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=36 and count(distinct chunk_id)=36 from add_search_ocr_pages)
 and (select count(*)=36 from add_search_ocr_chunks)
 and (select count(*)=2 from add_search_ocr_card_excerpts)
 and (select count(distinct document_id)=2 from add_search_ocr_document_tokens)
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
assert @@row_count=2 as 'Version count changed';
update jfk_curated.jfk_records r
set has_ocr=true, title=b.title, description=b.description, digital_object_url=b.pdf_url,
    num_pages=b.pdf_pages, release_history=array_concat(
      [struct('unassigned' as release_set, cast(null as date) as release_date, true as is_ocr_source)],
      r.release_history)
from batch b where r.document_id=b.document_id;
assert @@row_count=2 as 'Catalog count changed';
delete from jfk_curated.jfk_text_chunks
where source_type='description' and document_id in (select document_id from batch);
assert @@row_count=2 as 'Fallback count changed';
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

-- Both files keep their FBI title and description scores. The new title
-- hit on Marcello adds one high-confidence entity per record.
assert (select count(*)=4 and countif(entity_id='fbi' and title_hit and description_hit)=2
  and countif(entity_id='marcello' and title_hit and not description_hit)=2 from new_hits)
  as 'Unexpected entity scope';
insert into jfk_curated.jfk_document_entity_map
  (document_id,entity_id,match_source,confidence,score,match_text)
select document_id,entity_id,'title','high',1.0,null from new_hits where entity_id='marcello';
assert @@row_count=2 as 'Unexpected entity additions';

-- SQL/32. Neither pair existed in the original single-entity records.
create temp table new_pairs as
select a.entity_id entity_a,b.entity_id entity_b,extract(year from r.start_date) as year
from new_hits a join new_hits b using(document_id) join changed_records r using(document_id)
where a.entity_id<b.entity_id and extract(year from r.start_date) between 1950 and 2005;
assert (select count(*)=2 and count(distinct year)=2
  and countif(entity_a='fbi' and entity_b='marcello' and year in (1959,1961))=2 from new_pairs)
  and not exists (select 1 from jfk_curated.entity_cooccurrence join new_pairs using(entity_a,entity_b,year))
  as 'Unexpected graph change';
insert into jfk_curated.entity_cooccurrence (entity_a,entity_b,year,cooccurrence_count)
select entity_a,entity_b,year,1 from new_pairs;

-- SQL/21, 21b and 36. Marcello is a keyword in the existing topic rule.
assert (select count(*)=2 and count(distinct document_id)=2 from jfk_mvp.fbi_docs
  where document_id in (select document_id from batch)) as 'Missing FBI copies';
delete from jfk_mvp.fbi_docs where document_id in (select document_id from batch);
assert @@row_count=2 as 'Changed FBI copies';
insert into jfk_mvp.fbi_docs select r.*, 'high' as confidence from changed_records r where agency='FBI';
assert @@row_count=2 as 'Unexpected FBI copies';
assert not exists (select 1 from jfk_mvp.mob_castro_plots_docs where document_id in (select document_id from batch))
  as 'Existing mob_castro_plots_docs';
insert into jfk_mvp.mob_castro_plots_docs
select r.*
from changed_records r
where regexp_contains(lower(coalesce(r.title, '')),
        r'\bamlash\b|\bzrrifle\b|\bmongoose\b|cubela|trafficante|marcello|giancana|roselli|rosselli|assassinat.+castro|castro.+assassinat|anti[- ]castro|jmwave|cia[- ]mafia|\bmafia\b|la cosa nostra')
   or regexp_contains(lower(coalesce(r.description, '')),
        r'\bamlash\b|\bzrrifle\b|\bmongoose\b|cubela|trafficante|marcello|giancana|roselli|rosselli|assassinat.+castro|castro.+assassinat|anti[- ]castro|jmwave|cia[- ]mafia|\bmafia\b|la cosa nostra');
assert @@row_count=2 as 'Unexpected mob_castro_plots_docs';
insert into jfk_curated.document_topic_map (document_id,topic_slug)
select document_id,'mob-castro-plots' from jfk_mvp.mob_castro_plots_docs where document_id in (select document_id from batch);
assert @@row_count=2 as 'Wrong topic delta';

-- Require the complete SQL/52 distribution and the SQL/36 map to agree.
-- Three counts rise by two: Marcello in both topics and FBI in the new topic.
assert (select count(*)=276 and to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
  ='3577a218e7dc60c110e694b3449b3f24773374a0ffb3c36e0f9ec8fabfad4f52' from jfk_curated.entity_topic_counts) as 'Unexpected jfk_curated.entity_topic_counts distribution';
create temp table projected_counts as
select m.entity_id, 'warren-commission' as topic_slug, count(*) as document_count
  from `jfk-vault.jfk_mvp.warren_commission_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'hsca', count(*)
  from `jfk-vault.jfk_mvp.hsca_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'mexico-city', count(*)
  from `jfk-vault.jfk_mvp.mexico_city_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'cia', count(*)
  from `jfk-vault.jfk_mvp.cia_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'fbi', count(*)
  from `jfk-vault.jfk_mvp.fbi_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'cuba', count(*)
  from `jfk-vault.jfk_mvp.cuba_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'tippit-murder', count(*)
  from `jfk-vault.jfk_mvp.tippit_murder_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'dealey-plaza', count(*)
  from `jfk-vault.jfk_mvp.dealey_plaza_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'church-committee', count(*)
  from `jfk-vault.jfk_mvp.church_committee_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'arrb-releases', count(*)
  from `jfk-vault.jfk_mvp.arrb_releases_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id
union all
select m.entity_id, 'mob-castro-plots', count(*)
  from `jfk-vault.jfk_mvp.mob_castro_plots_docs` t
  join `jfk-vault.jfk_curated.jfk_document_entity_map` m using (document_id)
 group by m.entity_id;
assert (select count(*)=276 and to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
  ='1e19ff091485a7bfb78a4927405b872e8c439d9cd89bdf8d5041291ffcd178d6' from projected_counts) as 'Unexpected projected_counts distribution';
create temp table map_counts as
select entity_id,topic_slug,count(*) document_count
from jfk_curated.jfk_document_entity_map join jfk_curated.document_topic_map using(document_id)
group by 1,2;
assert (select count(*)=276 and to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
  ='1e19ff091485a7bfb78a4927405b872e8c439d9cd89bdf8d5041291ffcd178d6' from map_counts) as 'Unexpected map_counts distribution';
-- Replace all counts in this transaction to preserve clustering and avoid
-- marking a partial aggregate refresh as current.
delete from jfk_curated.entity_topic_counts where true;
assert @@row_count=276 as 'Changed count baseline';
insert into jfk_curated.entity_topic_counts (entity_id,topic_slug,document_count)
select entity_id,topic_slug,document_count from projected_counts;
assert @@row_count=276 as 'Incomplete counts';
commit transaction;
