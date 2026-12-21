-- Read-only candidate input. Supply a reviewed ARRAY<STRING> named document_ids.
-- Download as newline-delimited JSON to a private working directory outside the repo.
-- These rows are NOT publication approvals. OCR and gated fields are excluded.
SELECT document_id, naid, title, agency, CAST(start_date AS STRING) AS start_date
FROM `jfk-vault.jfk_curated.jfk_records`
WHERE ARRAY_LENGTH(@document_ids) BETWEEN 1 AND 100
  AND document_id IN UNNEST(@document_ids)
  AND NULLIF(TRIM(title), '') IS NOT NULL
ORDER BY document_id
