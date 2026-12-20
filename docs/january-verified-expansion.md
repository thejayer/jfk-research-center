# Verified expansion after the January pilot

## Phase 3H · Seven remaining files through six pages

The [National Archives release](https://www.archives.gov/research/jfk/release-2025) supplies the seven reading copies below. The staged review covers 28 physical PDF pages, including the 15 outstanding OCR checks. Search text is partial. Brackets mark gaps, tentative readings and omissions, including source identities and personal details. Use the scans for quotations.

| Record | PDF pages | Reading notes |
| --- | ---: | --- |
| [124-10289-10485](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10289-10485.PDF) | 3 | The first two sheets are severely faded. The third is an FBI name search form. The catalog gives April 1, 1983. The message date cannot be read reliably. The three scanned sheets differ from the earlier catalog count of four. |
| [124-90039-10003](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90039-10003.PDF) | 3 | NSA message about visa instructions for travel to a conference in Cuba. The heading comes from the message. The identification form and the transmission carry different titles. Country lists are retained without personal names. |
| [124-90120-10036](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90120-10036.PDF) | 3 | FBI letter and note on the Fair Play for Cuba Committee. This copy is filed under 97-4196-NR. The note bears 105-93072. The identification form resolves the faint date on the letter. |
| [124-10198-10303](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10198-10303.pdf) | 4 | Tampa FBI airtel about a reported trip to Miami. It requests follow-up in Cincinnati, Denver and Miami. The report treats the proposed meeting as unconfirmed. A deletion under the JFK Act appears on PDF page 3. |
| [124-90056-10011](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90056-10011.PDF) | 4 | San Francisco FBI teletype. It distinguishes a refusal of immediate authority from a request for departmental approval. The account includes allegations. Source identities and addresses are omitted. |
| [124-10271-10074](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10271-10074.pdf) | 5 | The form lists zero pages and no document date. The PDF includes a file slip, two copies of a January 8, 1976 memorandum and a January 7 Senate Select Committee letter. The letters concern clearance of exhibits for public hearings. |
| [104-10130-10088](https://www.archives.gov/files/research/jfk/releases/2025/0318/104-10130-10088.PDF) | 6 | CIA cable about a French television series. The file contains two identification forms and two copies of the cable. Pages 1–3 and 4–6 are separate sequences. The schedule reports what the interviewees were expected to discuss. |

### Verification and rollout

1. Keep the private readings and both OCR passes out of Git. The one-time `sql/ops/record_remaining_short_review.sql` takes the Phase 3G inventory format. Use a null printed date for the faded message and retain the literal zero date on the undated form. `assemble_remaining_short_editions.sql` pins the review ledger and appends complete sequences to v5. The new cumulative input is `jfk_staging.nara_verified_v6`. Include the remaining_short, short and comparison ledgers when counting unreviewed positions by PDF hash and page.
2. Run SQL/09, SQL/93 and the [rebuild preview](development-workflow.md) in jfk-vault US. Require 37,152 records, 56,113 versions, 3,686 transcripts, 152,804 pages and no new discrepancies. Compare the seven keys against SQL/13, 21, 21b, 32 and 36. Confirm no featured entries change. Require approval, CI and a compatible reader.
3. Snapshot the eight publication tables, document entity and topic maps, graph and topic counts, six affected MVP tables (FBI, CIA, 1963, Cuba, Church Committee and mob plots), citation archive, candidates, review ledger and v5/v6. Save source and corpus view definitions, table and index DDL. Verify a common cutoff and no intervening writes.
4. Apply SQL/11a and run `sql/ops/publish_remaining_short_editions.sql` once in a single job. On timeout poll the original job. This preserves all 13 prior versions, dated catalog URLs and record dates. Each additional scan has an unassigned release. The transaction replaces five description chunks, updates topic copies, adds four topic links and one 1963 entity pair, and updates only four affected count keys in place. No table swap or change to clustering.
5. Refresh serving instances after commit. Repeat SQL/09, SQL/93 and `sql/ops/check_verified_transcripts.sql`. Require 204 matching pages across 30 records, no duplicates and a matching corpus count. Compare all prior reader positions, text, navigation, versions and citations to backup. Check public search, both source links and every physical page, including repeated pages. Check aggregates against the topic joins.
6. Stop on a mismatch. Reconcile job state and check for later writes before any restore. Recover the matching tables, definitions and v5 configuration together if safe. Otherwise prepare key-specific recovery. Refresh caches and recheck after recovery. Reverting Git alone leaves data unchanged.

## Phase 3G · Ten short records

The [National Archives scans](https://www.archives.gov/research/jfk/release-2025) contain five two-page files and five three-page files. Each starts with an identification form. The form’s printed page count is separate from the physical PDF count. Search returns partial transcriptions with normalized spacing and bracketed editorial notes. Consult the scan for quotations, source markings, omitted names and annotations.

| Record | PDF pages | Reading notes |
| --- | ---: | --- |
| [124-90039-10004](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90039-10004.PDF) | 2 | The NSA form is dated December 21, 1961. The message carries a separate January date. Its year is unclear. Alias notes are omitted. |
| [124-90055-10279](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90055-10279.PDF) | 2 | The January 2 message concerns a proposed meeting the next day. The heading comes from the message. The identification form lists a restricted title. |
| [124-90086-10241](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10241.PDF) | 2 | Undated Chicago fragment. The form gives no valid date. Some lines resemble a separate airtel under the same file number. The fragment retains its own text and pagination. |
| [124-90137-10052](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90137-10052.PDF) | 2 | FBI inquiry about a vessel reportedly leaving Havana for the Isle of Pines. The memo gives two spellings of the vessel’s name. The proposed identification of the owner is tentative. |
| [124-90141-10015](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90141-10015.PDF) | 2 | Washington field office memorandum about the distribution and classification of enclosures. The source identification section is omitted. |
| [124-90055-10019](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90055-10019.PDF) | 3 | Message addressed to Fidel Castro and a separate note on the unidentified signature. The title comes from the message. The form lists a restricted title. |
| [124-90086-10240](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10240.PDF) | 3 | Chicago airtel reporting allegations about mortgage companies and a collection arrangement. The final scanned page breaks off in mid-sentence. The undated fragment is a separate record. |
| [124-90104-10087](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90104-10087.PDF) | 3 | Urgent teletype to headquarters and Cleveland about reported threats in Youngstown. The final sentence continues on the next PDF page. The list of potential victims is omitted. |
| [124-90141-10027](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90141-10027.PDF) | 3 | The form indexes Quintin Pino Machado. The airtel concerns Martinez Rivero and meetings in Baltimore and Washington. The PDF contains the form and two text pages. The last sentence is incomplete. |
| [124-90146-10081](https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90146-10081.PDF) | 3 | Letter to the New York office and a separate note on the Fair Play for Cuba Committee. The letter reports a proposed change in salary arrangements. The newspaper name is unclear. |

### Verification and rollout

1. The private review table `jfk_staging.nara_jan2026_short_review_v1` holds 25 physical page positions and their original OCR fingerprints. Ten also have retry fingerprints. Compare both review ledgers by PDF hash and page when measuring the remaining queue. The short review covers two date checks, three layout checks and five new readings. Entries carry no publication approval.
2. The one-time staging scripts are `sql/ops/record_short_review.sql` and `sql/ops/assemble_short_editions.sql`. The JSON array uses id, hash, page, link, original, retry (nullable), text and note. Page one also supplies title, date and description. Keep readings out of Git. The cumulative input `jfk_staging.nara_verified_v5` retains all 151 prior pages. Do not recreate these tables during a rebuild.
3. In jfk-vault (US), run SQL/09, SQL/93 and the [read-only preview](development-workflow.md). Expect 37,152 records, 56,106 versions, 3,679 transcripts and 152,776 searchable pages after rollout. Preserve the 132 unresolved current 2021 dates. Confirm the mixed-edition reader, green checks and approval before publication. Back up the eight reader and catalog tables, citation archive, inputs, both views, index definitions, FBI, Cuba and 1963 tables, document topic and entity maps, and entity topic counts. Compare the ten keys with SQL/13, 21, 21b and 36. Check for intervening writes.
4. Apply SQL/11a and SQL/14 and run `sql/ops/publish_short_editions.sql` once. The transaction replaces eight description chunks. Two records had descriptions below the search threshold. Retain each dated source URL and the 20 prior versions. Each new reading copy uses a separate PDF and a null release date. Poll the original job on timeout.
5. Confirm ten current FBI copies, three new Cuba links and one updated timeline record. Six former description matches drop out of the FBI entity map under SQL/13. All ten retain the FBI topic by agency. Refresh entity topic counts separately under the [bounded procedure](development-workflow.md). Verify the manifest passage total against SQL/93. Refresh serving instances and caches. Repeat SQL/09 and SQL/93. Run `sql/ops/check_verified_transcripts.sql` and require 23 records, 176 matching pages and zero duplicates. Compare existing citation positions, source URLs and navigation against the backup. Test public search, deep links, both editions and page boundaries, including the undated fragment.
6. On failure, stop and reconcile job status. Restore the matched backups, views, indexes and v4 rebuild configuration only if no intervening writes occurred. Otherwise use a separately reviewed recovery limited to the affected keys. Refresh caches after recovery. A Git revert alone leaves the warehouse unchanged.

## Phase 3F · Two reading copies alongside earlier releases

Phase 3F used `jfk_staging.nara_verified_v4` for rebuilds. It retains all 109 prior pages and adds 42 pages to two records already in the catalog. The titles follow the reports because both identification forms have blank title fields. Search text is partial. Consult the linked National Archives PDF for quotations, layout, handwriting, exact spellings and omissions.

| Record | PDF pages | Reading notes |
| --- | ---: | --- |
| 124-90104-10111 | 26 | Pittsburgh, September 19, 1961. The form precedes 25 report pages. Brackets distinguish omitted personal or source details from IRS redactions in the scan. |
| 124-10280-10160 | 16 | Los Angeles, November 15, 1962. PDF page 3 contains stamps. Pages 4–12 preserve anonymous symbols in printed order and omit the identifying column. The final four excerpts carry printed numbers 28, 111, 161 and 164. |

These are separate reading copies of existing 2017–2018 and 2022 records. Retain the dated catalog release and its source URL. The digital object URL supplies the reviewed scan. Keep its release date null. Match the transcript by file and physical PDF page, using a zero-based chunk position.

### Review and rollout

1. The comparison capture from run 50560963473 holds 74 page images across 20 files. The comparison ledger in `jfk_staging.nara_jan2026_comparison_review_v1` records the PDF fingerprint, page, both text fingerprints where available, citation, reading, note and disposition. The 34 priority pages include two from the pair above. An additional 40 pages complete their PDF sequences. The other 32 isolated readings stay in staging. Ledger entries alone confer no publication approval.
2. The one-time staging scripts in `sql/ops` are `record_january_comparison.sql` and `assemble_verified_editions.sql`. The first takes a JSON array with hash, page, original, retry, state, note and text fields. The second accepts only the two named, contiguous sequences. Keep review text and captured images out of source control. SQL/09 pins the cumulative input and the earlier manifest file inventory.
3. Check SQL/09 and compare the [read-only preview](development-workflow.md) with SQL/93. Expect two more versions, two more transcripts, 42 additional reader pages and unchanged record count. Verify the mixed-edition reader is deployed. Back up the eight affected tables, citation archive, both inputs, view and index definitions.
4. Apply SQL/11a and run `sql/ops/publish_verified_editions.sql` once as a single job. Poll the original job on timeout. Refresh serving instances after commit. Check all 151 pages with `sql/ops/check_verified_transcripts.sql`, compare earlier page keys and navigation against the backup and rerun SQL/09 and SQL/93. Verify search, both scan links, page navigation and the date caveat in production.
5. For rollback, pause writes, reconcile intervening changes, restore the eight tables and saved view and index definitions together, revert rebuild inputs to v3 and refresh serving instances. Retain review evidence and verify prior citations before resuming writes.

## Phase 3E · Searchable text for the six remaining scans

Phase 3E used `jfk_staging.nara_verified_v3`. It preserves all five prior transcripts (24 pages) and the same 11 PDF identities. Six description fallbacks become 85 searchable pages. The source is the [National Archives release collection](https://www.archives.gov/research/jfk/release-2025). A folder path does not establish a release date. Keep v1 and v2 for history.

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
