-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='063c50031e6e78145c24068b25cea167b76e9cf7a3c32fd2bd7c5dbaf2aeb406'
  from jfk_staging.nara_verified_v10 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='2d8add785624c0056b679f88c49cde4504e1b4490495413722eacf3f295a610c'
  from jfk_staging.nara_jan2026_twenty_two_page_review_v1 r) as 'Twenty-two page record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_twenty_two_page_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  parse_date('%m/%d/%Y',a.date_as_printed) doc_date, a.description,
  if(p.document_id='180-10145-10158','HSCA','FBI') agency,
  if(p.document_id='180-10145-10158','CIA SEGREGATED COLLECTION','HQ') record_group,
  if(p.document_id='180-10145-10158','NOTES','PAPER, TEXTUAL DOCUMENT') document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v10);
assert (select count(*)=2 and count(distinct document_id)=2 and sum(pdf_pages)=44
  and countif(doc_date is null)=0 and countif(pdf_pages=22)=2
  from additions) as 'Incomplete or changed 22 page records';

create table jfk_staging.nara_verified_v11 as
select * from jfk_staging.nara_verified_v10
union all select * from additions;
