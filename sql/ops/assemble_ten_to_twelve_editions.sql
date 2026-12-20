-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='c36a4e6a5b7c3a5c6b214816fdaeb0ab113780cc1030158d7c0f12a7c5963b83'
  from jfk_staging.nara_verified_v7 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='5da83fa556d0733af7c1b0cf61f55a929b62c8034f9bfbfa115dc4eabfc8739c'
  from jfk_staging.nara_jan2026_ten_to_twelve_review_v1 r) as 'Ten to twelve page record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_ten_to_twelve_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  case when p.document_id='124-10203-10196' and a.date_as_printed='08/21/69' then date '1969-08-21'
       else parse_date('%m/%d/%Y',nullif(a.date_as_printed,'00/00/00')) end doc_date,
  a.description,
  case p.document_id when '104-10130-10081' then 'CIA' when '194-10005-10031' then 'Department of Defense' else 'FBI' end agency,
  case p.document_id when '104-10130-10081' then 'JFK'
    when '194-10005-10031' then 'DOD-AFFILIATED PERSONNEL AND INCIDENT INVESTIGATIONS' else 'HQ' end record_group,
  if(p.document_id='104-10130-10081','PAPER','PAPER, TEXTUAL DOCUMENT') document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v7);
assert (select count(*)=4 and count(distinct document_id)=4 and sum(pdf_pages)=44
  and countif(doc_date is null)=1 and countif(agency='FBI')=2 and countif(agency='Department of Defense')=1 and countif(agency='CIA')=1
  from additions) as 'Incomplete or changed 10–12 page records';

create table jfk_staging.nara_verified_v8 as
select * from jfk_staging.nara_verified_v7
union all select * from additions;
