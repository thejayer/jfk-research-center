# jfk-search-armor (p803 + p900 repo sync)

Source of truth for two live Cloud Armor rules on policy `jfk-search-armor`
in project `jfk-vault`, applied at **10:06 AM CT Dec 1 2026**.

This directory is a **repo sync**. It does not apply the rules. The setup
scripts print `gcloud` updates and refuse `--apply`. Do not wire them to
CI or `workflow_dispatch`. Do not delete Cloud Armor or the HTTPS load
balancer.

Other live priorities on `jfk-search-armor` are unchanged and are not
invented here.

## Live rules in this snapshot

| Priority | Action | Rate | Key | Exceed |
|---|---|---|---|---|
| 803 | throttle | 2 / 60s | `TLS_JA4_FINGERPRINT` | deny(429) |
| 900 | throttle | 20 / 60s | `TLS_JA4_FINGERPRINT` | deny(429) |

- **p803 CEL** (verbatim): matches `meta-webindexer` or JA4
  `t13d3111h2_e8f1e7e78f70_5ac7197df9d2`; excludes `facebookexternalhit`,
  the two Cloud Run SSR JA4s, and `q13d0312h3_`.
- **p900**: only the path regex changed in this sync, to
  `^/api/search|^/api/document|^/api/evidence|^/api/entity|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline`.
  Rate stays 20/60s. Same two SSR JA4 exclusions.

See `docs/cloud-armor.md`.
