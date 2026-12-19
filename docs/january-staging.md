# January candidate staging

This is a review dataset. No production rebuild, reader update, search indexing or
release-date assignment is part of this procedure. Keep these tables out of the
reader until the edition, page quality and publication checks are resolved.

## Sources and boundaries

[National Archives release index](https://www.archives.gov/research/jfk/release-2025).
The 140 [pinned files](../data/nara/january-candidates.json) contain 11,022
physical pages, matching NARA's January total. All use the 2025/0318 path.
Neither the path nor the table date establishes the release of an individual
PDF. See [the inventory notes](nara-release-review.md) for candidate selection.
Preserve both DocIDs for 124-10273-10040. Case and suffixes are significant.
Treat the older digital_object_url as a historical link, not proof of OCR origin.

| Previous coverage | Records | PDFs | Physical pages |
| --- | ---: | ---: | ---: |
| Missing from catalog | 12 | 12 | 713 |
| Only metadata | 123 | 124 | 9,513 |
| Existing searchable text | 4 | 4 | 796 |

## Reproduce and verify

1. Run `python3 scripts/test_ocr_january.py`. Run `python3 scripts/inspect_january.py /tmp/january-fresh`
   in an isolated environment with Poppler or manually dispatch January source
   inspection. It downloads about 1.45 GB, checks the index against Phase 3A and
   writes the PDFs plus manifest.json. Use a new directory. Compare full URLs,
   identifiers, SHA-256, sizes, counts and index digest against the pinned JSON.
   Stop for review if anything changed. The inspection workflow stores metadata only.
2. [Inspection 50534700396](https://github.com/thejayer/jfk-research-center/actions/runs/50534700396)
   supplied the manifest for [SQL/95](../sql/95_january_candidates.sql). Bind the
   exact JSON as the STRING parameter inventory. The initial CREATE job was
   `job_PrZ-Jvf56Urxuvng3tkFHczROmK3` in jfk-vault, US. This table already exists.
   Do not replace it or insert these records into jfk_curated.
3. [The initial OCR run](https://github.com/thejayer/jfk-research-center/actions/runs/50535062999)
   uses offline English Tesseract on grayscale renders with longest edge 2,200
   pixels. Segmentation mode 3 is retried with sparse mode 11 for fewer than
   eight words. A retry is kept only if it adds words with mean confidence at
   least 50. Low word count or mean word confidence below 70 flags a page.
   These are review heuristics, not a transcription accuracy estimate. Check
   handwriting, faint scans, rotated pages, names, redactions and dates manually.
4. Future staging is manual on main only. Confirm the intended run in January OCR
   staging. The worker verifies source hashes and runs inside a network-disabled
   container before cloud authentication. Each successful job stores one load in
   `jfk_staging.nara_jan2026_ocr_<run>_<attempt>_<shard>`. Shard 0 is the missing
   set, 1–11 the metadata group and 12 the comparisons. Retry failed jobs only.
   Never use a wildcard across attempts. No scans or OCR text go into Git.
5. [SQL/96](../sql/96_january_pages.sql) names the capture tables explicitly.
   For any new capture, pin the successful attempts and use a new destination.
   Check the expected 140 distinct sources, 139 record IDs and 11,022 physical
   page positions, text digests, OCR flags and publication hold. Blank pages
   remain addressable. [SQL/97](../sql/97_january_review.sql) contains three
   independent read-only checks for quality, editions and staged search hits.
   Compare the page links with the source scans before accepting a transcription.
   The citation key is PDF SHA-256 and one-based physical page, never just RIF.
   The four previous transcripts must remain available under their current links.

## Recovery

Leave incomplete attempts isolated. A failed load does not affect the current
reader. Reverting code does not remove BigQuery data. Keep the manifest and
review evidence with the capture, and review any proposed cleanup separately.
No production rollback or cache flush is needed for staging.
