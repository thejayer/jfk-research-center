-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='4d6aebb24217b43af93495bdd7de994d87f15c4f3cc5a39d17884e71c595eed8'
  from jfk_staging.nara_verified_v6 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='8b3bbd50f0d165139b763196a270f7c02808c2c689b3424e9807aff6b41335e5'
  from jfk_staging.nara_jan2026_midsize_review_v1 r) as 'Midsize record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_midsize_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  parse_date('%m/%d/%Y',nullif(a.date_as_printed,'00/00/0000')) doc_date,
  a.description,
  case p.document_id when '104-10135-10326' then 'CIA' when '180-10143-10099' then 'HSCA' else 'FBI' end agency,
  case p.document_id when '104-10135-10326' then 'JFK' when '180-10143-10099' then 'CIA SEGREGATED COLLECTION'
    when '124-10264-10134' then 'NO' else 'HQ' end record_group,
  case p.document_id when '104-10135-10326' then 'PAPER' when '180-10143-10099' then 'NOTES'
    else 'PAPER, TEXTUAL DOCUMENT' end document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v6);
assert (select count(*)=7 and count(distinct document_id)=7 and sum(pdf_pages)=58
  and countif(doc_date is null)=0 and countif(agency='FBI')=5 and countif(agency='HSCA')=1 and countif(agency='CIA')=1
  from additions) as 'Incomplete or changed midsize records';

create table jfk_staging.nara_verified_v7 as
select * from jfk_staging.nara_verified_v6
union all select * from additions;
