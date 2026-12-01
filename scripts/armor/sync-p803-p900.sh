#!/usr/bin/env bash
# Print the live jfk-search-armor p803 and p900 updates (dry-run only).
#
# Applied live at 10:06 AM CT Dec 1 2026. This script is a repo sync of
# those two rules. It never runs gcloud. It never creates, deletes, or
# detaches the policy, backend, or HTTPS load balancer. It does not
# change any other priority.
#
# Usage: scripts/armor/sync-p803-p900.sh [--dry-run]

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=lib.sh
source "${ROOT}/lib.sh"

usage() {
  cat <<'EOF'
Usage: scripts/armor/sync-p803-p900.sh [--dry-run]

  --dry-run   Print the gcloud update commands only (default). Safe.

p803 and p900 were applied live on jfk-search-armor (project jfk-vault)
at 10:06 AM CT Dec 1 2026. This script refuses --apply. Do not run it
from CI. Do not delete Cloud Armor or the load balancer.

Rules in this snapshot (other live priorities are unchanged and not
listed here):
  p803   throttle 2/60s on TLS_JA4_FINGERPRINT. Matches meta-webindexer
         or JA4 t13d3111h2_e8f1e7e78f70_5ac7197df9d2. Excludes
         facebookexternalhit, Cloud Run SSR JA4s, and q13d0312h3_.
         Exceed action deny(429).
  p900   throttle 20/60s on TLS_JA4_FINGERPRINT. Path regex only change
         in this sync. Same two SSR JA4 exclusions. Exceed deny(429).

See docs/cloud-armor.md.
EOF
}

if ! parse_apply_args "$@"; then
  usage
  exit 2
fi

refuse_foreign_project
print_context

echo "## p803 throttle 2/60s TLS_JA4_FINGERPRINT deny(429)"
print_throttle_rule \
  "${P803_PRIORITY}" \
  "${P803_DESCRIPTION}" \
  "${P803_EXPR}" \
  "${P803_RATE_COUNT}" \
  "${P803_RATE_INTERVAL_SEC}"
echo
echo "CEL:"
echo "${P803_EXPR}"
echo

echo "## p900 throttle 20/60s TLS_JA4_FINGERPRINT deny(429) (path regex only)"
print_throttle_rule \
  "${P900_PRIORITY}" \
  "${P900_DESCRIPTION}" \
  "${P900_EXPR}" \
  "${P900_RATE_COUNT}" \
  "${P900_RATE_INTERVAL_SEC}"
echo
echo "Path regex:"
echo "${P900_PATH_REGEX}"
echo "CEL:"
echo "${P900_EXPR}"
echo

echo "Dry-run only. Live rules already applied. Not running gcloud."
echo "Do not delete policy ${POLICY} or the HTTPS load balancer."
