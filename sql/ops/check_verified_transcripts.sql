-- Compare all 434 reviewed pages, including the prior 390. Expect 48 rows,
-- each with matched_pages = pdf_pages. SQL/93 also checks for stray keys.
with expected as (
  select r.document_id, r.pdf_url, r.pdf_pages, r.description, pos, body
  from jfk_staging.nara_verified_v11 r cross join unnest(pages) body with offset pos
),
verified as (
  select e.document_id, e.pdf_pages, e.pos,
    v.is_ocr_source and v.pdf_url=e.pdf_url and v.description=e.description
    and r.has_ocr and r.release_history[safe_offset(0)].is_ocr_source
    and r.digital_object_url=e.pdf_url and r.description=e.description
    and f.supplies_transcript and f.source_url=e.pdf_url
    and p.chunk_text=e.body and c.chunk_text=e.body and s.chunk_text=e.body
    and p.chunk_id=concat(e.document_id,'-',cast(e.pos as string),'-nara_reviewed')
    and c.chunk_id=p.chunk_id and s.chunk_id=p.chunk_id
    and p.page_label=format('p. %d',e.pos+1)
    and p.prev_chunk_order is not distinct from if(e.pos=0,null,e.pos-1)
    and p.next_chunk_order is not distinct from if(e.pos=e.pdf_pages-1,null,e.pos+1)
    as matches_page
  from expected e
  left join jfk_curated.document_versions v on v.document_id=e.document_id and v.source_kind='nara-reviewed'
  left join jfk_curated.jfk_records r on r.document_id=e.document_id
  left join jfk_curated.document_source_files f on f.document_id=e.document_id and f.source_kind='nara-reviewed'
  left join jfk_curated.search_ocr_pages p on p.document_id=e.document_id
    and p.doc_shard between 0 and 255 and p.chunk_order=e.pos
  left join jfk_curated.jfk_text_chunks c on c.document_id=e.document_id and c.chunk_order=e.pos
  left join jfk_curated.search_ocr_chunks s on s.document_id=e.document_id and s.chunk_order=e.pos
)
select document_id, pdf_pages, countif(matches_page) as matched_pages,
       count(*)-count(distinct pos) as duplicate_rows
from verified group by 1,2 order by 1;
