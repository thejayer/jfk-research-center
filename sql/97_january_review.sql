-- BigQuery Standard SQL. Run each SELECT independently after SQL/96.
-- Counts are for PDF pages, not records, chapters, or text chunks.
SELECT prior_status, COUNT(DISTINCT document_id) records, COUNT(DISTINCT pdf_sha256) files,
       COUNT(*) pages, COUNTIF(page_text='') no_words, COUNTIF(needs_review) flagged,
       COUNTIF(NOT needs_review) passes_heuristic, COUNTIF(psm=11) sparse_retry_used,
       COUNTIF(approved_for_publication OR verified_release_date IS NOT NULL) hold_errors
FROM jfk_staging.nara_jan2026_pages_v1
GROUP BY 1 ORDER BY 1;

-- Compare selected searchable editions. These are distinct word sets after
-- removing digits and short tokens. Changes in OCR, inserts and redactions
-- all affect the counts. Do not treat overlap as evidence of a release date.
WITH prior AS (
 SELECT document_id, source_type, COUNT(DISTINCT page_label) AS old_labels,
        STRING_AGG(chunk_text,' ' ORDER BY chunk_order) AS body
 FROM jfk_curated.jfk_text_chunks
 WHERE document_id IN ('124-10167-10499','124-10185-10099','124-10274-10011','124-10276-10400')
 GROUP BY 1,2
), fresh AS (
 SELECT document_id, pdf_sha256, COUNT(*) AS pdf_pages, COUNTIF(needs_review) AS flagged,
        STRING_AGG(page_text,' ' ORDER BY page_num) AS body
 FROM jfk_staging.nara_jan2026_pages_v1
 WHERE prior_status IN ('other_transcript','different_abbyy_file')
 GROUP BY 1,2
), old_words AS (
 SELECT DISTINCT document_id, word FROM prior, UNNEST(REGEXP_EXTRACT_ALL(LOWER(body),r'[a-z]{4,}')) word
), new_words AS (
 SELECT DISTINCT document_id, word FROM fresh, UNNEST(REGEXP_EXTRACT_ALL(LOWER(body),r'[a-z]{4,}')) word
), counts AS (
 SELECT COALESCE(o.document_id,n.document_id) AS document_id,
        COUNT(o.word) old_words, COUNT(n.word) new_words,
        COUNTIF(o.word IS NOT NULL AND n.word IS NOT NULL) AS shared_words
 FROM old_words o FULL OUTER JOIN new_words n USING(document_id,word)
 GROUP BY 1
)
SELECT document_id, p.source_type, p.old_labels, f.pdf_pages, f.flagged,
       c.old_words, c.new_words, c.shared_words,
       p.body=f.body AS same_text
FROM prior p FULL JOIN fresh f USING(document_id) LEFT JOIN counts c USING(document_id)
ORDER BY 1;

-- Search in staging and resolve each hit through the independently staged
-- manifest and physical page number. The URL refers to the NARA PDF viewer.
WITH hits AS (
 SELECT q AS term, p.pdf_sha256, p.page_num, p.text_sha256, p.citation_url
 FROM jfk_staging.nara_jan2026_pages_v1 p
 CROSS JOIN UNNEST(['kennedy','oswald','dallas','ruby']) q
 WHERE REGEXP_CONTAINS(LOWER(page_text),CONCAT(r'\b',q,r'\b'))
)
SELECT term, COUNT(*) hits, COUNT(DISTINCT c.document_id) records,
       COUNTIF(c.pdf_url IS NULL OR p.text_sha256 IS NULL OR p.text_sha256!=h.text_sha256
         OR h.page_num NOT BETWEEN 1 AND c.pdf_pages
         OR h.citation_url!=CONCAT(c.pdf_url,'#page=',CAST(h.page_num AS STRING))) citation_errors
FROM hits h LEFT JOIN jfk_staging.nara_jan2026_candidates_v1 c USING(pdf_sha256)
LEFT JOIN jfk_staging.nara_jan2026_pages_v1 p USING(pdf_sha256,page_num)
GROUP BY 1 ORDER BY 1;
