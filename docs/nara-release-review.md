# JFK release review, December 19, 2026

## Scope

The [National Archives release index](https://www.archives.gov/research/jfk/release-2025)
lists 2,709 PDFs and 94,643 pages across six batches. This inventory covers the
RIF table. The additional FBI transfers in [catalog series 495982978](https://catalog.archives.gov/id/495982978)
need a separate catalog inventory because NARA assigns no RIF to those files.

| Published batch | PDF files | Pages |
| --- | ---: | ---: |
| March 18, 2025, first | 1,123 | 31,419 |
| March 18, 2025, second | 1,062 | 37,127 |
| March 20, 2025 | 161 | 14,318 |
| March 26, 2025 | 16 | 53 |
| April 3, 2025 | 207 | 704 |
| January 30, 2026 | 140 | 11,022 |

The rendered table repeats 03/18/2025 for every filename. Treat this as raw
display text only. The January candidates match [Joseph Backes's February 2 list](https://justiceforkennedy.substack.com/p/there-was-a-jfk-doc-release-on-jan)
by 139 exact labels plus one cross-checked target. Both links for
124-10210-10284.pdf lead to the same NARA PDF despite a truncated label on
the secondary list. Some January candidates have a 2025/0318 directory.
Never infer dates from URL paths or row positions. Obtain separate release
evidence before promoting any batch. The remaining 2,569 entries are unassigned.

## Warehouse comparison

The [reviewed labels](../data/nara/release-2025.tsv) cover 2,688 distinct leading
RIFs. The [review queue](../data/nara/review-queue.tsv) contains the 542 files
without a unique, case-sensitive match to a staged ABBYY filename. Each row is
one PDF. A multi-RIF file can contain additional records.

| Initial classification | All PDFs | January candidates |
| --- | ---: | ---: |
| Exact filename only | 2,167 | 0 |
| Different ABBYY file on same RIF | 11 | 3 |
| Other searchable edition | 1 | 1 |
| Metadata only | 423 | 124 |
| Missing from catalog | 107 | 12 |

Of the exact filenames, six are alternate sources rather than the selected reader
edition. One previously staged file, 124-10190-10075.pdf, now has two listed parts.
There are 47 multi-RIF files, five multipart files, and three case-colliding pairs.
Keep part numbers, DocIDs, capitalization and suffixes. The January candidates
span 139 leading RIFs including two DocIDs for 124-10273-10040.
Prioritize the 12 missing January RIFs, then the 123 metadata-only January RIFs.
Review the four existing transcripts for differences before replacing any text.

## Reproduce

Python 3.10+ with the standard library is sufficient for the offline path.
Use a new output directory per capture. Run from the repository root.

```bash
python3 scripts/test_nara_release_review.py
python3 scripts/nara_release_review.py --baseline --out /tmp/jfk-baseline
python3 scripts/nara_release_review.py --fetch --samples --out /tmp/jfk-live
bq query --project_id=jfk-vault --use_legacy_sql=false --maximum_bytes_billed=268435456 --format=json --max_rows=10000 < /tmp/jfk-live/review.sql
```

Use the baseline SQL to reproduce the original classification. Only the live
capture binds actual hrefs. Omit `--samples` to skip downloading PDFs. The
three optional probes read the [ABBYY mirror](https://github.com/abbyy/JFK-OCR)
and the original government scans. They require Poppler and Tesseract with
English data. Each probe compares page counts, rendered grayscale pages and
local OCR token overlap, and hashes the extracted text for comparison with staging.
Image-only PDFs have a null text hash. The OCR overlap score is a review aid.
Never promote an edition from this score or a filename alone. Run
these on an isolated runner without cloud credentials. To replay just the
table use `--html /tmp/jfk-live/source.html`. The output includes source and
baseline hashes, a filename diff, and a SELECT for the warehouse. A source
change stops SQL generation until the diff has been reviewed. Compare the
per-file URLs in inventory.json with the previous capture as well.

A text match means the extracted text agrees with the staged transcript.
A mismatch can reflect differences in extraction software. Check page images,
redactions, and provenance before assigning a new version. The review SQL
does not publish release dates or write data. No changes to mock mode,
production tables, search indexes, or the existing reader are needed.
Reverting this change only removes the review tooling and baseline.
