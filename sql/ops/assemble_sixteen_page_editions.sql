-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='e48f86651734efa0f8a1a2535e2611424a18f4d33ad9084ff28813ea5c027f34'
  from jfk_staging.nara_verified_v8 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='e349c58b0544867a0ef7073061fc54ad679c9d63c516f0fd071068bf2f97bf8d'
  from jfk_staging.nara_jan2026_sixteen_page_review_v1 r) as 'Sixteen page record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_sixteen_page_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  parse_date('%m/%d/%Y',a.date_as_printed) doc_date, a.description,
  'FBI' agency, 'HQ' record_group, 'PAPER, TEXTUAL DOCUMENT' document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v8);
assert (select count(*)=3 and count(distinct document_id)=3 and sum(pdf_pages)=48
  and countif(doc_date is null)=0 and countif(pdf_pages=16)=3
  from additions) as 'Incomplete or changed 16 page records';

create table jfk_staging.nara_verified_v9 as
select * from jfk_staging.nara_verified_v8
union all select * from additions;
