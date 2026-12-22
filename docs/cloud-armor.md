# Cloud Armor (`jfk-search-armor`)

Public traffic reaches Cloud Run through an HTTPS load balancer with Cloud
Armor policy `jfk-search-armor` in project `jfk-vault`. Do not remove the
policy, the backend, or the load balancer.

This document is a **repo sync** of two live rules applied at **10:06 AM CT
Dec 1 2026**. Other live priorities are unchanged and are not restated
here. The scripts under `scripts/armor/` print the matching `gcloud`
updates and refuse `--apply`. Do not run them from CI.

## p803 — meta-webindexer / crawler JA4 throttle

| Field | Live value |
|---|---|
| Priority | 803 |
| Action | throttle |
| Rate | 2 requests per 60s |
| Enforce-on-key | `TLS_JA4_FINGERPRINT` |
| Exceed | deny(429) |

Expression, verbatim:

```
(request.headers['user-agent'].lower().contains('meta-webindexer') || origin.tls_ja4_fingerprint == 't13d3111h2_e8f1e7e78f70_5ac7197df9d2') && !request.headers['user-agent'].lower().contains('facebookexternalhit') && origin.tls_ja4_fingerprint != 't13d5912h1_a33745022dd6_dbd39dd1d406' && origin.tls_ja4_fingerprint != 't13d5911h1_a33745022dd6_1f22a2ca17c4' && !origin.tls_ja4_fingerprint.startsWith('q13d0312h3_')
```

This throttles the November 2026 meta-webindexer crawl (user-agent match or
the observed crawler JA4) without touching `facebookexternalhit`, Cloud Run
SSR JA4s, or the HTTP/3 `q13d0312h3_` prefix.

## p900 — search / document / entity path throttle

| Field | Live value |
|---|---|
| Priority | 900 |
| Action | throttle |
| Rate | 20 requests per 60s (unchanged) |
| Enforce-on-key | `TLS_JA4_FINGERPRINT` |
| Exceed | deny(429) |

The **only** matcher change in the **8:42 AM CT Dec 22 2026** sync (`2026-12-22T14:42:36Z`) is the path regex (adding graph, topics, open-questions, tensions, and compare HTML+API routes):

```
^/api/search|^/api/document|^/api/evidence|^/api/entity|^/api/graph|^/api/topics|^/api/open-questions|^/api/compare|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline|^/graph|^/open-questions|^/tensions|^/compare
```

The two Cloud Run SSR JA4 exclusions are unchanged:

- `t13d5912h1_a33745022dd6_dbd39dd1d406`
- `t13d5911h1_a33745022dd6_1f22a2ca17c4`

Expression as recorded for this sync:

```
request.path.matches('^/api/search|^/api/document|^/api/evidence|^/api/entity|^/api/graph|^/api/topics|^/api/open-questions|^/api/compare|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline|^/graph|^/open-questions|^/tensions|^/compare') && origin.tls_ja4_fingerprint != 't13d5912h1_a33745022dd6_dbd39dd1d406' && origin.tls_ja4_fingerprint != 't13d5911h1_a33745022dd6_1f22a2ca17c4'
```

## Scripts

- `scripts/armor/jfk-search-armor-p803-p900.json` — structured snapshot of
  these two rules.
- `scripts/armor/lib.sh` — CEL, rates, and SSR JA4 constants.
- `scripts/armor/sync-p803-p900.sh` — dry-run printer. Refuses `--apply`.

Canonical constants and tests live in `lib/__tests__/cloud-armor-rules.test.ts`.
