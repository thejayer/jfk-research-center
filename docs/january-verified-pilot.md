# January review and incremental publication

The review queue and OCR retries are evidence only. The dispatch is manual, limited to the repository owner on main. It checks the PDF hashes and writes isolated staging tables. The January manifest identifies the inventory, not the date of release. Never concatenate editions by record number. Retain the supplied file URL, PDF hash and one-based physical page for each candidate. Prior citation positions stay on their original text.

## First verified record

[179-10003-10015](https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10015.PDF) is a two-page scan. The form counts the enclosed memorandum only. Preserve the form at position 0 and the memorandum at position 1. The checked text normalizes spacing and excludes marginalia, signatures and review stamps. Use the facsimile for those. The 1963 date is the memorandum date. Leave release date null.

Keep jfk_staging.nara_verified_v1 as a permanent, versioned input. Its schema in column order is document_id, file_name, pdf_url, pdf_sha256, title, doc_date (DATE), description, agency, record_group, document_type and pages (ARRAY of STRING). Other fields are strings. The SHA-256 in SQL/09 and the transaction pins the entire approved row, including corrected text. Never substitute raw OCR. For future additions use a new immutable input and review a fresh diff, digest and transaction.

## Operator procedure

1. In jfk-vault US run SQL/09, SQL/93 and the read-only preview described in development-workflow.md. Expected delta is one record, one version, one transcript and two chunks. All mismatch counts must remain zero. Keep snapshots of the eight target tables and the previous view definition.
2. Apply SQL/11a. Its new branch requires a published matching version. Run sql/ops/publish_verified_pilot.sql once as one GoogleSQL job with the project set to jfk-vault. It fails on existing keys. Never run it in the normal rebuild. Check job status before any retry.
3. Recheck SQL/09 and SQL/93, the search term Guillermo, the form and memorandum, and the page 2 scan link. A future normal rebuild reads the same reviewed input.
4. On failed assertions the transaction aborts. For a post-commit reversal pause writers, verify there have been no intervening changes and restore the matching snapshot set and view, or remove only this exact pilot in a reviewed transaction if other writes have occurred. Revert the reviewed input references before rebuilding. Never revert unrelated records.
