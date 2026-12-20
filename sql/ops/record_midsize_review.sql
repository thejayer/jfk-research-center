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
where p.prior_status='metadata_only' and p.document_id in ('124-10199-10489','124-10225-10321','124-90056-10006','104-10135-10326','124-10224-10029','124-10264-10134','180-10143-10099')
  and p.citation_url=concat(p.pdf_url,'#page=',cast(p.page_num as string))
  and p.text_sha256=d.original_hash and p.text_sha256=to_hex(sha256(p.page_text))
  and r.alt_sha256 is not distinct from d.retry_hash
  and r.alt_sha256 is not distinct from to_hex(sha256(r.alt_text))
  and (not p.needs_review or (r.alt_sha256 is not null and q.next_check is not null)
    or (p.page_text='' and r.document_id is null and q.document_id is null and
       ((p.document_id='104-10135-10326' and p.page_num=5)
        or (p.document_id='180-10143-10099' and p.page_num in (2,6,7)))))
  and length(trim(d.reviewed_text))>40 and length(trim(d.review_note))>0
  and (p.page_num!=1 or (d.title is not null and d.description is not null and d.date_as_printed is not null));

assert array_length(json_query_array(parse_json(@inventory)))=58
  and (select count(*)=58 and countif(needs_review)=21
       and countif(prior_check is not null)=17 and countif(needs_review and alt_sha256 is null)=4 from readings)
  and (select count(*)=7 and count(distinct document_id)=7 from (
    select document_id,pdf_sha256,pdf_pages from readings
    group by 1,2,3 having count(*)=pdf_pages and count(distinct page_num)=pdf_pages
      and min(page_num)=1 and max(page_num)=pdf_pages and countif(needs_review)>0
  )) as 'Expected seven complete records with 17 retry flags and four empty OCR pages';

create table jfk_staging.nara_jan2026_midsize_review_v1 as select * from readings;
