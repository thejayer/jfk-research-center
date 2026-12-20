-- Bind the reviewed page decisions as @inventory (JSON string). Do not update
-- either OCR pass. A reviewed passage alone never authorizes publication.
create table jfk_staging.nara_jan2026_comparison_review_v1 as
with decisions as (
  select json_value(entry, '$.hash') pdf_sha256,
         cast(json_value(entry, '$.page') as int64) page_num,
         json_value(entry, '$.original') original_sha256,
         json_value(entry, '$.retry') retry_sha256,
         json_value(entry, '$.note') review_note,
         json_value(entry, '$.state') disposition,
         nullif(json_value(entry, '$.text'), '') reviewed_text
  from unnest(json_query_array(@inventory)) entry
)
select p.document_id, p.pdf_sha256, p.page_num, p.citation_url,
       p.text_sha256, r.alt_sha256,
       q.next_check as prior_check, d.disposition, d.review_note,
       d.reviewed_text, to_hex(sha256(d.reviewed_text)) as reviewed_sha256,
       false as approved_for_publication
from jfk_staging.nara_jan2026_comparison_50560963473_1 i
join jfk_staging.nara_jan2026_pages_v1 p using(pdf_sha256,page_num)
join decisions d using(pdf_sha256,page_num)
left join jfk_staging.nara_jan2026_reread_v1 r using(pdf_sha256,page_num)
left join jfk_staging.nara_jan2026_reread_review_v1 q using(pdf_sha256,page_num)
where p.text_sha256=d.original_sha256 and r.alt_sha256 is not distinct from d.retry_sha256
  and p.prior_status='metadata_only' and length(i.detail)>0;

