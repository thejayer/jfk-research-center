-- Bind @inventory as a JSON string. Partial readings keyed to physical pages of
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
where p.prior_status='metadata_only' and p.document_id in ('124-10218-10137','124-90086-10117')
  and p.citation_url=concat(p.pdf_url,'#page=',cast(p.page_num as string))
  and p.text_sha256=d.original_hash and p.text_sha256=to_hex(sha256(p.page_text))
  and r.alt_sha256 is not distinct from d.retry_hash
  and r.alt_sha256 is not distinct from to_hex(sha256(r.alt_text))
  and p.needs_review=(r.alt_sha256 is not null)
  and p.needs_review=(q.next_check is not null)
  and if(p.page_num=2 or (p.document_id='124-10218-10137' and p.page_num in (11,12,13,16)),
    p.needs_review and q.text_sha256=p.text_sha256 and q.alt_sha256=r.alt_sha256
    and q.citation_url=p.citation_url and r.citation_url=p.citation_url and r.text_sha256=p.text_sha256,
    not p.needs_review and r.document_id is null and q.document_id is null)
  and length(trim(d.reviewed_text))>40 and length(trim(d.review_note))>0
  and (p.page_num!=1 or (d.title is not null and d.description is not null and d.date_as_printed is not null));

assert array_length(json_query_array(parse_json(@inventory)))=58
  and (select count(*)=58 and countif(needs_review)=6
       and countif(prior_check='needs_new_reading' and document_id='124-10218-10137' and page_num=2)=1
       and countif(prior_check='compare_dates' and document_id='124-90086-10117' and page_num=2)=1
       and countif(prior_check='compare_layout_or_missing_lines' and page_num in (11,12,13,16))=4 from readings)
  and (select count(*)=2 and count(distinct document_id)=2 from (
    select document_id,pdf_sha256,pdf_pages from readings
    group by 1,2,3 having pdf_pages=29 and count(*)=pdf_pages and count(distinct page_num)=pdf_pages
      and min(page_num)=1 and max(page_num)=pdf_pages and countif(needs_review)>0
  )) as 'Expected two complete records with six retry flags';

create table jfk_staging.nara_jan2026_twenty_nine_page_review_v1 as select * from readings;
