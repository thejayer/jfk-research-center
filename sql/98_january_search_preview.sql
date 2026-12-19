-- Staged search review only. Preserve original OCR, hashes and citation positions in SQL/96.
-- Both ribbon records appear in NARA's historical list. Match the record number.
-- https://www.archives.gov/files/foia/pdf/jfk-list-of-denied-documents-redacted.pdf
CREATE TABLE `jfk-vault.jfk_staging.nara_jan2026_review_v1`
CLUSTER BY disposition, document_id
OPTIONS(description='Private search preview only. No promotion. Excludes ribbon scans, existing editions, unresolved versions and weak OCR.')
AS
WITH cleaned AS (
  SELECT *,
    TRIM(REGEXP_REPLACE(
      REGEXP_REPLACE(page_text,
        r'(?is)(?:\b20[12]\d\s+)?(?:\br?eleas(?:ed|e)\s+[ui]?nder\s+the\s+(?:p?resident\s+)?|\b[ui]?nder\s+the\s+p?resident\s+)j?\s*ohn\s+f?[.\s,‘“\x27|:)]{1,5}kenned[y:>)]?\)?(?:\s+a?ssassination(?:\s+records)?(?:\s+collection)?(?:\s+act\s+of\s+1992)?)?', ' '),
      r'(?i)\bassassination\s+records\s+collection\s+act\s+of\s+1992\b', ' ')) AS body
  FROM jfk_staging.nara_jan2026_pages_v1
), classified AS (
  SELECT *, CASE
    WHEN document_id IN ('180-10142-10055','180-10142-10194') THEN 'ribbon'
    WHEN prior_status IN ('other_transcript','different_abbyy_file') THEN 'compare_edition'
    WHEN document_id='124-10273-10040' THEN 'two_docids'
    WHEN page_text='' THEN 'empty'
    WHEN needs_review THEN 'check_ocr'
    WHEN REGEXP_CONTAINS(body,r'(?is)(?:\br?e?lease\s+[ui]?nder\b|\b[ui]?nder the p?resident\b|\bresident john f\b).{0,65}\bkennedy\b|\bkennedy\b.{0,26}(?:records|collection)|\bkennedy\b.{0,40}1992') THEN 'check_header'
    WHEN ARRAY_LENGTH(REGEXP_EXTRACT_ALL(body,r'[A-Za-z]{3,}'))<8 THEN 'little_body_text'
    ELSE 'preview' END AS disposition
  FROM cleaned
)
SELECT document_id, file_name, pdf_sha256, page_num, citation_url, text_sha256, prior_status,
       needs_review, disposition, approved_for_publication,
       IF(disposition='preview',body,NULL) AS search_text
FROM classified;

-- Inspect the exclusions as well as search hits. Both error counts must be zero.
SELECT disposition, COUNT(*) AS pages, COUNT(DISTINCT document_id) AS records,
       COUNTIF(approved_for_publication OR ((disposition='preview')!=(search_text IS NOT NULL))) AS hold_errors
FROM jfk_staging.nara_jan2026_review_v1 GROUP BY 1 ORDER BY 1;

WITH hits AS (
 SELECT q AS term, r.pdf_sha256,r.page_num,r.citation_url,r.text_sha256,r.document_id
 FROM jfk_staging.nara_jan2026_review_v1 r
 CROSS JOIN UNNEST(['kennedy','oswald','dallas','ruby']) q
 WHERE REGEXP_CONTAINS(LOWER(search_text),CONCAT(r'\b',q,r'\b'))
)
SELECT term,COUNT(*) AS page_hits,COUNT(DISTINCT h.document_id) AS record_hits,
       COUNTIF(p.page_num IS NULL OR p.document_id!=h.document_id OR p.text_sha256!=h.text_sha256
          OR p.needs_review OR p.approved_for_publication OR p.verified_release_date IS NOT NULL
          OR h.page_num NOT BETWEEN 1 AND p.pdf_pages
          OR h.citation_url!=CONCAT(p.pdf_url,'#page=',CAST(p.page_num AS STRING))
          OR NOT REGEXP_CONTAINS(LOWER(p.page_text),CONCAT(r'\b',term,r'\b'))) AS citation_errors
FROM hits h LEFT JOIN jfk_staging.nara_jan2026_pages_v1 p USING(pdf_sha256,page_num)
GROUP BY 1 ORDER BY 1;
