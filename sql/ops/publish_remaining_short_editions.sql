-- Once only. Back up the publication and topic tables and deploy the mixed-edition reader first.
begin transaction;
-- Require the same frozen baseline as the staged SQL/52 override.
assert (select to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
    ='c9dd0576d142a4ea0003ab5d2a99fb12546c003282f3f1ae1c9d70ca71bb5c99'
  from jfk_curated.entity_topic_counts) as 'Topic count baseline changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='9b9a5aec4dfe4d9eff5158004b4937147bf8a4d14a1d65e8cf64e12119560f9c'
  from jfk_staging.nara_verified_v5 r) as 'Prior input changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='4d6aebb24217b43af93495bdd7de994d87f15c4f3cc5a39d17884e71c595eed8'
  from jfk_staging.nara_verified_v6 r) as 'Reviewed input changed';
assert not ((select to_hex(sha256(string_agg(to_json_string(m),'\n' order by record_num,release_set,file_name))) from jfk_raw.nara_manifest m where record_num in ('124-10289-10485','124-90039-10003','124-90120-10036','124-10198-10303','124-90056-10011','124-10271-10074','104-10130-10088')) is distinct from '77be4c0ec1df8300e47a820cf4929cc65152d1d74296c8d013dc84a81b7ab2eb') as 'Earlier file inventory changed';
create temp table batch as
select n.*, c.previous_pdf_url, c.previous_release_set
from jfk_staging.nara_verified_v6 n
join jfk_staging.nara_jan2026_candidates_v1 c using(document_id,pdf_sha256,pdf_url,pdf_pages)
where n.document_id in ('124-10289-10485','124-90039-10003','124-90120-10036','124-10198-10303','124-90056-10011','124-10271-10074','104-10130-10088') and c.prior_status='metadata_only'
  and n.document_id not in (select document_id from jfk_staging.nara_verified_v5)
  and array_length(n.pages)=n.pdf_pages;
assert (select count(*)=7 and count(distinct document_id)=7 and sum(pdf_pages)=28 from batch)
  as 'Unexpected review scope';

-- Pin exact prior rows, including the 13 earlier versions, five fallback
-- chunks, source links, topic keys and entity scores. Refuse partial reruns.
assert (select count(*)=5 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,entity_id)))='2b62cb181ca4925154cbdc49052b59e8d8d2e6c089cd25612346076ed5d5e09c'
  from jfk_curated.jfk_document_entity_map r where document_id in (select document_id from batch)) as 'Changed jfk_document_entity_map';
assert (select count(*)=7 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,topic_slug)))='3e17832dd8be13dca88fb16ba6f5242aee0c0132eca4659a2b2888edc859f51b'
  from jfk_curated.document_topic_map r where document_id in (select document_id from batch)) as 'Changed document_topic_map';
assert (select count(*)=7 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='2d6858a80f9a2016968f4fc959149cc02b1b2912c31a4b029c618a0d89cd5ba6'
  from jfk_curated.jfk_records r where document_id in (select document_id from batch)) as 'Changed jfk_records';
assert (select count(*)=13 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,release_set)))='3cc0fd1057fb42060a59db3041a57a1f94490b4da8e1840989d65168f3dd9489'
  from jfk_curated.document_versions r where document_id in (select document_id from batch)) as 'Changed document_versions';
assert (select count(*)=5 and to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,chunk_id)))='80228f21dab95e206827faa5d7fc7458e73040bbe0cd23ca2704ce9da8d9f78b'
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

assert (select count(*)=28 and count(distinct chunk_id)=28 and min(length(trim(chunk_text)))>40
  from add_jfk_text_chunks) as 'Invalid page set';
assert (select count(*)=28 and count(distinct chunk_id)=28 from add_search_ocr_pages)
 and (select count(*)=28 from add_search_ocr_chunks)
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
assert @@row_count=5 as 'Fallback count changed';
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

assert (select count(*)=6 and countif(entity_id='fbi')=4
  and countif(entity_id='cia' and document_id='104-10130-10088')=1
  and countif(entity_id='trafficante' and document_id='124-10198-10303')=1
  and countif(entity_id='fbi' and document_id='124-10198-10303')=1 from new_hits)
  as 'Unexpected entity scope';
delete from jfk_curated.jfk_document_entity_map where document_id in (select document_id from batch);
insert into jfk_curated.jfk_document_entity_map
  (document_id,entity_id,match_source,confidence,score,match_text)
select document_id,entity_id,if(title_hit,'title','description'),if(title_hit,'high','medium'),
  if(title_hit,1.0,0.0)+if(description_hit,0.6,0.0),null from new_hits;

-- The pinned old map contains no pairs. SQL/32 gains just one 1963 pair.
create temp table new_pairs as
select a.entity_id entity_a,b.entity_id entity_b,extract(year from r.start_date) as year
from new_hits a join new_hits b using(document_id) join changed_records r using(document_id)
where a.entity_id<b.entity_id and extract(year from r.start_date) between 1950 and 2005;
assert (select count(*)=1 and countif(entity_a='fbi' and entity_b='trafficante' and year=1963)=1 from new_pairs)
  and not exists (select 1 from jfk_curated.entity_cooccurrence join new_pairs using(entity_a,entity_b,year))
  as 'Unexpected graph change';
insert into jfk_curated.entity_cooccurrence (entity_a,entity_b,year,cooccurrence_count)
select entity_a,entity_b,year,1 from new_pairs;

-- SQL/21 and 21b. Replace the existing agency and timeline copies.
delete from jfk_mvp.fbi_docs where document_id in (select document_id from batch);
assert @@row_count=6 as 'Changed fbi_docs';
insert into jfk_mvp.fbi_docs select r.*, 'high' as confidence from changed_records r where agency='FBI';
assert @@row_count=6 as 'Unexpected fbi_docs';
delete from jfk_mvp.cia_docs where document_id in (select document_id from batch);
assert @@row_count=1 as 'Changed cia_docs';
insert into jfk_mvp.cia_docs select r.*, 'high' as confidence from changed_records r where agency='CIA';
assert @@row_count=1 as 'Unexpected cia_docs';
delete from jfk_mvp.timeline_1963_docs where document_id in (select document_id from batch);
assert @@row_count=2 as 'Changed timeline_1963_docs';
insert into jfk_mvp.timeline_1963_docs select r.* from changed_records r where extract(year from start_date)=1963;
assert @@row_count=2 as 'Unexpected timeline_1963_docs';
assert not exists (select 1 from jfk_mvp.cuba_docs where document_id in (select document_id from batch))
  as 'Existing cuba_docs';
insert into jfk_mvp.cuba_docs
select r.*
from changed_records r
where regexp_contains(lower(coalesce(r.title, '')),       r'\b(cuba|cuban|castro|jmwave|dre|fpcc)\b')
   or regexp_contains(lower(coalesce(r.description, '')), r'\b(cuba|cuban|castro|jmwave|dre|fpcc)\b');
assert @@row_count=2 as 'Unexpected cuba_docs';
assert not exists (select 1 from jfk_mvp.church_committee_docs where document_id in (select document_id from batch))
  as 'Existing church_committee_docs';
insert into jfk_mvp.church_committee_docs
select r.*
from changed_records r
where regexp_contains(lower(coalesce(r.title, '')),
        r'\bchurch committee\b|\bsenate select committee\b|\bsscia\b|senator church|frank church|\bchurch\b.+intelligence|intelligence activities')
   or regexp_contains(lower(coalesce(r.description, '')),
        r'\bchurch committee\b|\bsenate select committee\b|\bsscia\b|senator church|frank church|intelligence activities');
assert @@row_count=1 as 'Unexpected church_committee_docs';
assert not exists (select 1 from jfk_mvp.mob_castro_plots_docs where document_id in (select document_id from batch))
  as 'Existing mob_castro_plots_docs';
insert into jfk_mvp.mob_castro_plots_docs
select r.*
from changed_records r
where regexp_contains(lower(coalesce(r.title, '')),
        r'\bamlash\b|\bzrrifle\b|\bmongoose\b|cubela|trafficante|marcello|giancana|roselli|rosselli|assassinat.+castro|castro.+assassinat|anti[- ]castro|jmwave|cia[- ]mafia|\bmafia\b|la cosa nostra')
   or regexp_contains(lower(coalesce(r.description, '')),
        r'\bamlash\b|\bzrrifle\b|\bmongoose\b|cubela|trafficante|marcello|giancana|roselli|rosselli|assassinat.+castro|castro.+assassinat|anti[- ]castro|jmwave|cia[- ]mafia|\bmafia\b|la cosa nostra');
assert @@row_count=1 as 'Unexpected mob_castro_plots_docs';
-- Preserve the seven agency links and add only the four new SQL/36 links.
insert into jfk_curated.document_topic_map (document_id,topic_slug)
select document_id,'cuba' from jfk_mvp.cuba_docs where document_id in (select document_id from batch)
union all
select document_id,'church-committee' from jfk_mvp.church_committee_docs where document_id in (select document_id from batch)
union all
select document_id,'mob-castro-plots' from jfk_mvp.mob_castro_plots_docs where document_id in (select document_id from batch);
assert @@row_count=4 as 'Wrong topic delta';

-- Check the four map deltas. Refresh the full SQL/52 table separately after commit.
-- A partial write can mark unrelated stale counts fresh for the timestamp probe.
create temp table count_delta as
select * from unnest([
  struct('fbi' as entity_id,'cuba' as topic_slug,128 as prior_count),
  ('fbi','mob-castro-plots',37),('trafficante','fbi',34),('trafficante','mob-castro-plots',4)
]);
assert (select count(*)=4 and countif(n=prior_count+1)=4 from (
  select entity_id,topic_slug,prior_count,count(*) n
  from jfk_curated.jfk_document_entity_map e join jfk_curated.document_topic_map t using(document_id)
  join count_delta using(entity_id,topic_slug) group by 1,2,3
)) as 'Reconcile topic aggregates before publication';
-- Check the complete projected distribution before committing the maps.
assert (select to_hex(sha256(string_agg(to_json_string(struct(entity_id,topic_slug,document_count)),'\n' order by entity_id,topic_slug)))
    ='3577a218e7dc60c110e694b3449b3f24773374a0ffb3c36e0f9ec8fabfad4f52'
  from (
    select entity_id,topic_slug,count(*) document_count
    from jfk_curated.jfk_document_entity_map join jfk_curated.document_topic_map using(document_id)
    group by 1,2
  )) as 'Unexpected projected topic counts';
commit transaction;
