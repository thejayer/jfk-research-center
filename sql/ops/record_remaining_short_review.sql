-- Bind @inventory as a JSON string. Reviewed against the physical pages of
-- the public NARA PDFs. Keep text in staging and the two OCR passes intact.
create temp table readings as
with decisions as (
  select json_value(e,'$.id') document_id, json_value(e,'$.hash') pdf_sha256,
    cast(json_value(e,'$.page') as int64) page_num, json_value(e,'$.link') citation_url,
    json_value(e,'$.original') original_hash, json_value(e,'$.retry') retry_hash,
    json_value(e,'$.text') reviewed_text, json_value(e,'$.note') review_note,
    json_value(e,'$.title') title, json_value(e,'$.date') date_as_printed,
    json_value(e,'$.description') description
  from unnest(json_query_array(parse_json(@inventory))) e
)
select p.document_id, p.pdf_sha256, p.page_num, p.citation_url, p.text_sha256,
  r.alt_sha256, q.next_check as prior_check, 'partial' as disposition, d.review_note,
  d.reviewed_text, to_hex(sha256(d.reviewed_text)) reviewed_sha256,
  false as approved_for_publication, d.title, d.date_as_printed, d.description,
  p.pdf_pages, p.needs_review
from jfk_staging.nara_jan2026_pages_v1 p
join decisions d using(document_id,pdf_sha256,page_num,citation_url)
left join jfk_staging.nara_jan2026_reread_v1 r using(document_id,pdf_sha256,page_num)
left join jfk_staging.nara_jan2026_reread_review_v1 q using(document_id,pdf_sha256,page_num)
where p.prior_status='metadata_only' and p.document_id in ('124-10289-10485','124-90039-10003','124-90120-10036','124-10198-10303','124-90056-10011','124-10271-10074','104-10130-10088')
  and p.citation_url=concat(p.pdf_url,'#page=',cast(p.page_num as string))
  and p.text_sha256=d.original_hash and p.text_sha256=to_hex(sha256(p.page_text))
  and r.alt_sha256 is not distinct from d.retry_hash
  and r.alt_sha256 is not distinct from to_hex(sha256(r.alt_text))
  and (not p.needs_review or (r.alt_sha256 is not null and q.next_check is not null))
  and length(trim(d.reviewed_text))>40 and length(trim(d.review_note))>0
  and (p.page_num!=1 or (d.title is not null and d.description is not null and (d.date_as_printed is not null or p.document_id='124-10289-10485')));

assert array_length(json_query_array(parse_json(@inventory)))=28
  and (select count(*)=28 and countif(needs_review)=15 from readings)
  and (select count(*)=7 and count(distinct document_id)=7 from (
    select document_id,pdf_sha256,pdf_pages from readings
    group by 1,2,3 having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
      and min(page_num)=1 and max(page_num)=pdf_pages and countif(needs_review)>0
  )) as 'Expected seven complete records with 15 flagged pages';

create table jfk_staging.nara_jan2026_remaining_short_review_v1 as select * from readings;
