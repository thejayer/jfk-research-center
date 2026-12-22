# Private agent downloads

The normal site and its anti-scraping rules remain in force. No public archive or new model service is configured here. Login and archive activation are independent and default to off. Follow [login approvals](login-auth.md) for Firebase, public sign-in, terms and privacy before enabling. Only the one-time private storage workflow uses the existing deployment identity. It runs on a main push changing that workflow with the explicit [create-private-archive] commit marker. It creates an empty bucket with public access prevention, uniform access and two-day usage expiry. It never updates an existing bucket, changes grants or uploads data. Verify the run result and inherited access before staging.

## Data and review

The candidate is the complete set matching [selectors.sql](../tools/archive/selectors.sql) on the audit date, not the entire collection or a clearance decision. It covers records with a unique usable public title and originator matching a live catalog ID. The formerly withheld marker is historical. Public index metadata can include entries for redacted records. No document bodies, page text, addresses from separate fields, notes, corrections or identity data enter the download. Conservative title filters can still miss personal material. Review rights, corrections and withdrawals separately before staging.

The four spreadsheets come from the National Archives [2017–18](https://www.archives.gov/research/jfk/release-2017-2018), [2021](https://www.archives.gov/research/jfk/release-2021), [2022](https://www.archives.gov/research/jfk/release-2022) and [2023](https://www.archives.gov/research/jfk/release-2023) indexes. The rehearsal uses public metadata only, never the warehouse credentials. Each line of selectors.txt contains short lookup prefixes and a separate full SHA-256 commitment to up to 100 sorted full record hashes. Prefixes alone cannot approve a row. Any difference stops the build. The selector file is a test cohort, never a publication approval.

## Staging

Use an isolated operator directory outside this checkout with Python 3.12, openpyxl and defusedxml. Follow the four spreadsheet downloads in the [isolated rehearsal](../.github/workflows/archive-rehearsal.yml). Name files nara-BATCH.xlsx. With network access off, run the first two commands. Keep outputs out of Git and CI artifacts.

```sh
python tools/archive/snapshot.py /private/input /private/version
python tools/archive/stage_private.py /private/version/archive.jsonl.gz
```

For a separately approved private upload, provision a dedicated jfk-private-archive- bucket with a unique lowercase suffix in jfk-vault. Enforce public access prevention and uniform access. No website, public grants, anonymous listing or signed URLs. Give the uploader create-only access to releases/ and permission to inspect the bucket. Limit the runtime to read on releases/ and read, create and replace on usage/ only. Keep object versioning off, configure usage/ expiry after two days, and review soft delete and retention separately. Never delete today's counter to change releases. After review, pass --bucket NAME --approved-sha256 DIGEST to the staging command. Build and validate on the same Python and zlib versions because staging compares the complete canonical gzip bytes. The uploader verifies project and privacy settings, validates the projections again and refuses to overwrite.

## Access

Only when separately enabled, /llms.txt directs an authorized operator or agent to /signup?next=/account. A dedicated, non-disposable agent mailbox and a personal inbox use the existing email verification flow. No password, shared cookie, API key or model subscription is issued. A verified session alone is insufficient. The owner must invite each Firebase UID by SHA-256 of its exact UTF-8 value in JFK_ARCHIVE_UID_HASHES (comma-delimited, up to 100). Email addresses never enter the ledger. Google sign-in remains available.

Set JFK_ARCHIVE_BUCKET, JFK_ARCHIVE_SHA256 and JFK_ARCHIVE_BYTES to the private bucket, verified digest and compressed size. Require both JFK_LOGIN_GATE_ENABLED=true and JFK_ARCHIVE_ENABLED=true. Review the deployment workflow first because it replaces Cloud Run environment settings. No changes to these settings ship here. The account form requests one fixed gzip file by same-origin POST. Only the app reads private storage. Counters use conditional generation updates across instances. Failures after reservation consume the allowance. Default limits are 1 MiB per invited account and 16 MiB shared per UTC day with no automatic retries by clients. These cap successful payload bytes, not headers, identity checks, storage operations or infrastructure cost. Rate-limit the route at the edge before activation. Watch 401, 403, 429 and 503 counts and actual transfer.

Verify disabled discovery, cross-site denial, anonymous and uninvited denial, verified download, digest, concurrent caps and revocation on staging. Test real inbox delivery separately. Disable JFK_ARCHIVE_ENABLED to stop downloads immediately on the affected revision. Revoke any withdrawn object and its prior versions. Already downloaded copies cannot be recalled.
