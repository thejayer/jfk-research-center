-- Use only explicitly checked staging tables from the approved capture.
-- Every source page must have a single row, including blank or low-quality scans.
CREATE TABLE `jfk-vault.jfk_staging.nara_jan2026_pages_v1`
CLUSTER BY document_id, pdf_sha256, page_num
OPTIONS(description='Unpublished machine text for January candidate files. Physical PDF page numbers. No release date assigned.')
AS
WITH ocr AS (
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_0`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_1`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_2`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_3`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_4`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_5`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_6`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_7`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_8`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_9`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_10`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_11`
  UNION ALL
  SELECT * FROM `jfk-vault.jfk_staging.nara_jan2026_ocr_50535062999_1_12`
), expected AS (
  SELECT c.*, n AS page_num
  FROM jfk_staging.nara_jan2026_candidates_v1 c,
       UNNEST(GENERATE_ARRAY(1,pdf_pages)) n
), checked AS (
  SELECT e.*, o.* EXCEPT(pdf_sha256,page_num),
    CONCAT(e.pdf_url,'#page=',CAST(e.page_num AS STRING)) AS citation_url,
    COUNT(*) OVER (PARTITION BY e.pdf_sha256,e.page_num) AS copies
  FROM expected e FULL JOIN ocr o USING(pdf_sha256,page_num)
), gate AS (
  SELECT COUNT(*)=11022 AND COUNT(DISTINCT pdf_sha256)=140
    AND COUNT(DISTINCT document_id)=139
    AND COUNTIF(copies=1 AND page_num BETWEEN 1 AND pdf_pages
      AND NOT approved_for_publication AND verified_release_date IS NULL
      AND text_sha256=TO_HEX(SHA256(page_text))
      AND REGEXP_CONTAINS(raster_sha256,r'^[0-9a-f]{64}$')
      AND STARTS_WITH(engine,'tesseract ') AND psm IN (3,11)
      AND ((word_count=0 AND page_text='' AND mean_word_confidence IS NULL)
           OR (word_count>0 AND LENGTH(TRIM(page_text))>0 AND mean_word_confidence BETWEEN 0 AND 100))
      AND needs_review=(word_count<8 OR IFNULL(mean_word_confidence,0)<70))=11022 AS ok
  FROM checked
)
SELECT c.* EXCEPT(copies)
FROM checked c CROSS JOIN gate
WHERE IF(ok, TRUE, ERROR('Unexpected page, source identity, quality flag or text digest'));
