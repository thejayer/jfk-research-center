-- One-time staging only. A change to readings or prior editions needs review.
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id)))='2bac02a1edc16db4a465fdae3bc7b4b850bdb07a2bf71e33105743500afda6dc'
  from jfk_staging.nara_verified_v4 r) as 'Earlier reading copies changed';
assert (select to_hex(sha256(string_agg(to_json_string(r),'\n' order by document_id,page_num)))='7e4a8f511b0d7f17f95a52a4fa361a53030ea29c588d5b88c785701f377edf03'
  from jfk_staging.nara_jan2026_short_review_v1 r) as 'Short record review changed';

create temp table additions as
with readings as (
  select document_id,pdf_sha256,pdf_pages,
    max(if(page_num=1,title,null)) title,
    max(if(page_num=1,date_as_printed,null)) date_as_printed,
    max(if(page_num=1,description,null)) description,
    array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_short_review_v1
  group by 1,2,3
  having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
    and min(page_num)=1 and max(page_num)=pdf_pages
    and countif(to_hex(sha256(reviewed_text))=reviewed_sha256 and length(trim(reviewed_text))>40)=pdf_pages
)
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,a.title,
  parse_date('%m/%d/%Y',nullif(a.date_as_printed,'00/00/0000')) doc_date,
  a.description,'FBI' agency,'HQ' record_group,'PAPER, TEXTUAL DOCUMENT' document_type,
  a.pages,p.pdf_pages,a.date_as_printed
from jfk_staging.nara_jan2026_candidates_v1 p join readings a using(document_id,pdf_sha256,pdf_pages)
where p.prior_status='metadata_only' and p.pdf_url=concat('https://www.archives.gov/files/research/jfk/releases/2025/0318/',p.file_name)
  and p.document_id not in (select document_id from jfk_staging.nara_verified_v4);
assert (select count(*)=10 and count(distinct document_id)=10 and sum(pdf_pages)=25
  and countif(doc_date is null)=1 and countif(document_id='124-90086-10241' and doc_date is null)=1
  from additions) as 'Incomplete or changed short records';

create table jfk_staging.nara_verified_v5 as
select * from jfk_staging.nara_verified_v4
union all select * from additions;
