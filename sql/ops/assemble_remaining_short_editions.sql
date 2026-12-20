-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='9b9a5aec4dfe4d9eff5158004b4937147bf8a4d14a1d65e8cf64e12119560f9c'
  from jfk_staging.nara_verified_v5 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='8b60da6d2c802c60037f09339e94f5505b0b4e9791261aecff3916a710745045'
  from jfk_staging.nara_jan2026_remaining_short_review_v1 r) as 'Short record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_remaining_short_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  parse_date('%m/%d/%Y',nullif(a.date_as_printed,'00/00/0000')) doc_date,
  a.description,if(p.document_id='104-10130-10088','CIA','FBI') agency,
  if(p.document_id='104-10130-10088','JFK','HQ') record_group,
  if(p.document_id='104-10130-10088','PAPER - TEXTUAL DOCUMENT','PAPER, TEXTUAL DOCUMENT') document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v5);
assert (select count(*)=7 and count(distinct document_id)=7 and sum(pdf_pages)=28
  and countif(doc_date is null)=2 and countif(document_id in ('124-10271-10074','124-10289-10485') and doc_date is null)=2
  from additions) as 'Incomplete or changed short records';

create table jfk_staging.nara_verified_v6 as
select * from jfk_staging.nara_verified_v5
union all select * from additions;
