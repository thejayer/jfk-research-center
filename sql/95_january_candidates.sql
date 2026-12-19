-- Supply manifest.json as a STRING parameter named inventory.
-- This is a new, isolated review table. Never overwrite a prior capture.
CREATE TABLE `jfk-vault.jfk_staging.nara_jan2026_candidates_v1`
OPTIONS(description='Phase 3B. January candidates only. No verified release dates or publication approval. Source inspection 50534700396.')
AS
WITH source AS (
 SELECT JSON_VALUE(item,'$.file_name') AS file_name,
   JSON_VALUE(item,'$.rif') AS document_id,
   JSON_VALUE(item,'$.match_status') AS prior_status,
   JSON_VALUE(item,'$.displayed_date') AS raw_displayed_date,
   JSON_VALUE(item,'$.pdf_url') AS pdf_url,
   JSON_VALUE(item,'$.pdf_sha256') AS pdf_sha256,
   CAST(JSON_VALUE(item,'$.pdf_bytes') AS INT64) AS pdf_bytes,
   CAST(JSON_VALUE(item,'$.pages') AS INT64) AS pdf_pages
 FROM UNNEST(JSON_QUERY_ARRAY(@inventory,'$.files')) item
), evaluated AS (
 SELECT s.*, r.release_set AS previous_release_set, r.digital_object_url AS previous_pdf_url,
   CASE WHEN r.document_id IS NULL THEN s.prior_status='absent_rif'
        WHEN r.has_ocr THEN s.prior_status IN ('other_transcript','different_abbyy_file')
        ELSE s.prior_status='metadata_only' END AS agrees
 FROM source s LEFT JOIN jfk_curated.jfk_records r USING(document_id)
), validation AS (
 SELECT COUNT(*)=140 AND COUNT(DISTINCT document_id)=139 AND COUNT(DISTINCT file_name)=140
   AND COUNT(DISTINCT pdf_sha256)=140 AND COUNT(DISTINCT pdf_url)=140
   AND COUNTIF(prior_status='absent_rif')=12 AND COUNTIF(prior_status='metadata_only')=124
   AND COUNTIF(agrees AND pdf_pages>0 AND pdf_bytes>0 AND REGEXP_CONTAINS(pdf_sha256,r'^[a-f0-9]{64}$')
      AND document_id=SUBSTR(file_name,1,15)
      AND pdf_url=CONCAT('https://www.archives.gov/files/research/jfk/releases/2025/0318/',REPLACE(file_name,' ','%20')))=140
   AND SUM(pdf_pages)=11022 AND SUM(pdf_bytes)=1448545009
   AND JSON_VALUE(@inventory,'$.candidate_batch')='2026-01-30'
   AND JSON_VALUE(@inventory,'$.index_sha256')='b4231cadb618eaf10cc9489668f76fbed951879d58ab24a77778cecc9bd81fcd' AS ok
 FROM evaluated
)
SELECT e.* EXCEPT(agrees), 'https://www.archives.gov/research/jfk/release-2025' AS index_url,
 JSON_VALUE(@inventory,'$.index_sha256') AS index_sha256, DATE '2026-01-30' AS candidate_batch,
 CAST(NULL AS DATE) AS verified_release_date, false AS approved_for_publication,
 CURRENT_TIMESTAMP() AS staged_at
FROM evaluated e CROSS JOIN validation
WHERE IF(ok, TRUE, ERROR('Invalid January capture or warehouse drift'));
