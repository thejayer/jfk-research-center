-- Cumulative reviewed edition. Include only the two complete PDF sequences.
create table jfk_staging.nara_verified_v4 as
with additions as (
  select document_id,pdf_sha256,array_agg(reviewed_text order by page_num) pages
  from jfk_staging.nara_jan2026_comparison_review_v1
  where document_id in ('124-90104-10111','124-10280-10160')
  group by document_id,pdf_sha256
  having count(*)=count(distinct page_num) and min(page_num)=1 and max(page_num)=count(*)
     and countif(disposition in ('checked','partial') and length(trim(reviewed_text))>40
       and to_hex(sha256(reviewed_text))=reviewed_sha256)=count(*)
)
select * from jfk_staging.nara_verified_v3
union all
select p.document_id,p.file_name,p.pdf_url,p.pdf_sha256,
  if(p.document_id='124-90104-10111','Sebastian John La Rocca','Crime Conditions in the Los Angeles Division'),
  if(p.document_id='124-90104-10111',date '1961-09-19',date '1962-11-15'),
  if(p.document_id='124-90104-10111',
    'Pittsburgh FBI report on Sebastian John La Rocca, his associates and Mercer County property records. The 26 PDF pages include the identification form and 25 pages of the report. This partial search transcript omits source identities, some personal details and annotations. Check the linked scan before quoting.',
    'Newton E. Yost’s Los Angeles FBI report. This 16-page file contains cover material, a partly legible stamp on PDF page 3, a source list and excerpts numbered 28, 111, 161 and 164. The partial search transcript omits the identifying column, some personal details and annotations. Check the linked scan before quoting.'),
  'FBI','HQ','PAPER, TEXTUAL DOCUMENT',a.pages,p.pdf_pages,
  if(p.document_id='124-90104-10111','09/19/1961','11/15/1962')
from jfk_staging.nara_jan2026_candidates_v1 p join additions a using(document_id,pdf_sha256)
where p.prior_status='metadata_only' and p.pdf_pages=array_length(a.pages);
