# Verified expansion after the January pilot

## Phase 3E · Searchable text for the six remaining scans

Use `jfk_staging.nara_verified_v3` for rebuilds. It preserves all five prior transcripts (24 pages) and the same 11 PDF identities. Six description fallbacks become 85 searchable pages. The source is the [National Archives release collection](https://www.archives.gov/research/jfk/release-2025). A folder path does not establish a release date. Keep v1 and v2 for history.

The search text was prepared from two OCR passes and checked against page images. The first pass is in `jfk_staging.nara_jan2026_pages_v1`. The retry images and alternate text are in `jfk_staging.nara_jan2026_retry_50536730422_1_0`. Match by PDF SHA-256 and physical page number. The reviewed text is stored in v3, in PDF order, including cover sheets. Never substitute raw OCR on a rebuild. A reader position is the physical PDF page minus one.

Use the original scan for quotation, layout, handwriting, routing marks, stamps and signatures. This search aid normalizes line breaks, omits running headers and marks uncertain passages in brackets. It preserves spelling differences in the source.

| Record | PDF pages | Reading notes |
| --- | ---: | --- |
| 124-10223-10219 | 6 | Some routing text omitted on page 2. The day is obscured on page 5. |
| 179-10003-10016 | 9 | Partial routing and obscured text on pages 3–4. Names vary between reports. |
| 179-10003-10046 | 10 | The form gives only the year. |
| 179-10006-10000 | 13 | Each of the 23 tasks is followed by its purpose and any considerations. Blank cells are omitted. |
| 179-10003-10047 | 20 | Partial readings on pages 2–4. Blank areas on pages 7–8 and unclear figures remain unresolved. The attachment date is separate. |
| 179-10003-10078 | 27 | Page 4 follows numbered recipient order within each series. |

### One-time rollout in jfk-vault (US)

1. Run SQL/09, SQL/93 and the read-only preview in [development-workflow.md](development-workflow.md). Expect unchanged record and version counts, six additional transcripts and 85 more transcript chunks. Back up all eight affected tables, v3, the lineage view definition and search index definitions. Keep the prior citation archive intact.
2. With the compatible reader already deployed, apply SQL/11a. The view checks live version flags so the six scans remain unmarked until the transaction commits. Run `sql/ops/publish_verified_transcripts.sql` once as one job. Check job status on timeout. It verifies both input digests, checks for exactly six existing description fallbacks and refuses existing OCR rows. No new records or versions are inserted. Future rebuilds use the regular transforms.
3. Refresh serving instances after commit to clear cached scan-only records. Repeat SQL/09 and SQL/93 and compare to the preview. Run `sql/ops/check_verified_transcripts.sql` separately for the full-text comparison. Expect 11 rows, 109 matching pages and zero duplicate rows. Check search deep links, page navigation, source links, date caveats and historical citations on the public reader.
4. On failure stop and reconcile the job first. Restore the matching snapshots, view and indexes only if no intervening writes occurred. Otherwise prepare a scoped rollback for review. Revert the rebuild input and refresh instances after rollback. A Git revert alone leaves warehouse data in place.

## Phase 3D · Historical expansion

The cumulative BigQuery input jfk_staging.nara_verified_v2 contains the two-page pilot unchanged plus ten reviewed records. Retain v1 and its original publication script for history. The pilot script is never part of a rebuild. Do not run it again.

The NARA source URL, file name, SHA-256, record number and physical page count identify each scan. The raw identification form date is retained separately from the catalog date. Two plans only identify 1962, so their exact dates remain null. For 203-10001-10012 the memorandum date on page 2 takes precedence for the catalog. Its description also records the conference date and the conflicting form date. Square brackets around the title of 124-10223-10219 indicate an editorial title for an untitled file.

The four new transcripts cover 22 PDF pages, including covers and routing sheets. Spacing and line breaks are normalized. Handwriting, review stamps and signatures require the facsimile. The uncertain reading on page 6 of 203-10001-10000 is marked in brackets. For six other files, an empty pages array identifies a scan with no checked transcript. Preserve the physical page count. Descriptions may be indexed as descriptions only. Never infer a release date from the folder name.

### Original publication (historical only)

1. Verify the US project jfk-vault, SHA-256 pin and prior citation positions. Run SQL/09 and the read-only rebuild preview from development-workflow.md. Expect 10 additional records and versions, 4 additional transcripts, 22 searchable pages and no new integrity errors. Snapshot all eight targets, input, view and index definitions before writing.
2. Deploy the reader and let the normal public checks warm its indexes. Apply SQL/11a, which requires a matching live version. Submit sql/ops/publish_verified_expansion.sql as a single one-time job. Check the job status if the client times out. The transaction refuses existing keys. Normal rebuilds use SQL/10a through SQL/11a and the standard search transforms.
3. Repeat SQL/09 and SQL/93. Compare every new reader page with its corresponding array element, check its label and neighboring positions, and verify no OCR access rows exist for scan-only files. Test the public source links, search, navigation and pre-existing citations.
4. For newly added unassigned records, a valid missing record number triggers a shared publication lookup per instance. Concurrent requests share the same check. Negative results and failures expire after 15 seconds. Reload stale record and OCR indexes only when a published row indicates a miss. Previously cached search lists, sitemaps and existing documents retain their own TTLs. Changes to existing documents and rollbacks still require cache invalidation.
5. If verification fails, pause publication. Restore the matching snapshot set and view only after ruling out intervening writes. Otherwise use a separately reviewed, key-specific rollback. Revert the corresponding rebuild input as well. Refresh the serving instances after rollback.
