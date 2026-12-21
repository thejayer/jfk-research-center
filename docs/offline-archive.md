# Offline research archive pilot

This is an offline prototype. No public archive, new web route, scheduled query or hosted model is enabled. The existing site, reader, crawler blocks, login gates and key requirements stay in effect.

## Where costs arise

For the 24 hours ending December 21, 2026 at 3 p.m. Central, the [aggregate job query](../tools/archive/usage.sql) counted 33,270 BigQuery query jobs labeled jfk_research_center. 18,731 reported cache hits and 1,873 reported errors. These are jobs, not visitor or page counts. One page can issue several queries. Investigate the errors separately before attributing them to a specific cause.

| Route group | Jobs | Billed bytes |
| --- | ---: | ---: |
| Search pages and search API | 15,670 | 221,009,412,096 |
| Document pages | 10,360 | 10,407,116,800 |
| OCR reader API | 728 | 4,718,592,000 |
| Other labeled work | 6,512 | 5,013,241,856 |
| Total | 33,270 | 241,148,362,752 |

Search accounted for 91.6% of billed bytes. Browser and unknown labels cannot establish AI usage. Billed bytes do not measure actual spend, credits, requests or transfer charges. The billing_export dataset had no visible tables during this audit. Reconcile with Cloud Billing before forecasting savings.

The curated table metadata showed 37,152 records and 153,171 OCR page rows. These are inventory counts, not publication eligibility. The deployed workflow limits individual BigQuery jobs to 256 MiB and disables semantic search. Review [cost controls](../lib/cost-controls.ts), [middleware](../middleware.ts), [Cloud Armor notes](cloud-armor.md) and [API access](public-api-access-control.md). Named crawlers face restrictions, and v1 data requests require a key. First-party SSR and API cache misses, including search, record and entity reads, can still invoke the warehouse. No user-agent classification proves a human is present. This pilot isolates its own retrieval path. It cannot guarantee that unidentified automation never uses the normal website.

## Release design

1. An operator prepares a small candidate set outside the site. Use [metadata.sql](../tools/archive/metadata.sql) manually with a short document ID list after a dry run. Check requested IDs against returned IDs. A one-ID dry run estimated 3,553,595 processed bytes. There is no query on an agent request.
2. Review each exact projection for rights, redactions, corrections and public access. Begin with metadata only. Exclude restricted, withheld, preview-only and withdrawn material. Review third-party OCR licensing independently before redistributing text. Never source text from private notes, user data or archived citation versions. The builder cannot determine legal eligibility. Approval input must come from a trusted operator.
3. Build immutable files privately. A catalog row has a document ID, title, citation, optional catalog number, date and agency, a chunk count and the relative path, size and digest of one JSON record. Search the compact catalog locally, then fetch just the matching record. For full-text work download the compressed bulk file once per version. Zero chunks means no published text in this release.
4. Future hosting should use a separate static origin and a read-only edge cache with no Next.js rewrite, warehouse identity, compute fallback or object listing. Use versioned paths, reject unknown paths and cache misses for nonexistent objects with a static 404. Ignore query strings in cache keys, disable unnecessary methods, restrict origin access to the edge, and serve gzip files as downloadable binary objects without transparent decoding. Keep citation URLs for human verification. Agents must not follow them automatically.
5. Before public routing, test 200/304/404, expired cache behavior, restrictions, throttling and rollback on a private staging origin. Compare job labels during isolated tests and verify zero warehouse calls from that origin. Track edge requests, cache fill, bytes delivered, storage and publishing costs. Require a transfer budget, enforce per-client and aggregate request and byte limits at the edge and test a hard stop for the archive hostname. Budget alerts alone cannot stop usage. Block bulk first on elevated transfer. Leave the live site available.
6. Publish a short-lived version pointer last, after checking every checksum. Keep previous versions private for rollback. For withdrawals, revoke the affected objects, bulk package and catalog and purge caches before publishing a replacement. Already downloaded copies cannot be recalled. Add discovery links only on the static host after validating its crawler policy. Never loosen the main site's robots rules to make discovery work.

## Private operator walkthrough

Use Python 3.11+ with SQLite FTS5. Keep all working files outside this checkout and the web root. The source is UTF-8 JSON Lines. A metadata candidate looks like this.

```json
{"document_id":"demo","title":"Synthetic record","agency":"Example"}
```

For separately cleared text only, supply a chunks array with integer chunk_order and verbatim chunk_text on each record. The ID controls the citation route. Preserve zero and negative chunk orders. No OCR processing runs here.

```sh
python tools/archive/archive.py review /private/source.jsonl
```

Inspect the candidate and digest. Make a separate private approvals.jsonl with one row per reviewed item. Replace the placeholder with the reviewed SHA-256. Use access transcript only for explicitly authorized text. A changed public field invalidates approval. A checksum checks equality, not authority.

```json
{"id":"demo","access":"metadata","sha256":"REVIEWED_DIGEST"}
```

```sh
python tools/archive/archive.py build /private/source.jsonl /private/approvals.jsonl /private/release-001
```

The destination must be new. The limits are 50,000 records, 8 MiB per row and 512 MiB uncompressed input and projected records. Oversized releases fail before publication. Split them and review again. Never publish the inputs, approvals or working directory. The manifest covers both gzip files and the catalog covers individual objects. Distribute the manifest digest through a trusted release channel.

## Visitor setup

Use a trusted release and the compressed archive digest from its verified manifest. The CLI builds a temporary in-memory search index for each run. The MCP adapter holds it for the client session. Size the local machine for the expanded text and index. Benchmark memory on a real pilot before expanding.

```sh
python tools/archive/archive.py search /local/archive.jsonl.gz SHA256 "pilot phrase"
python -m pip install -r tools/archive/requirements.txt
python tools/archive/server.py /local/archive.jsonl.gz SHA256
```

The optional adapter uses the [official Python SDK](https://github.com/modelcontextprotocol/python-sdk). Register the last command with an MCP client that launches local stdio servers. Use absolute paths to the Python interpreter, server script and downloaded file. Search returns up to 25 matches with source URLs. Read a chunk by exact document ID, order and character offset, up to 4,000 characters at a time. No URL fetching, arbitrary SQL, public listener or model key is exposed. Visitors control which results they send to their AI provider. A remote assistant without a local connector needs the static files or an uploaded subset.

## Checks

Run python tools/archive/test_archive.py -v for the local suite. Install the optional requirements and set TEST_ARCHIVE_MCP=1 for the actual stdio client/server check. Tests use synthetic data. They do not certify production publication rights, billing, caching or end-user client compatibility.
