#!/usr/bin/env bash
# Source-of-truth constants for jfk-search-armor p803 and p900.
#
# Applied live on policy jfk-search-armor (project jfk-vault) at
# 10:06 AM CT Dec 1 2026. Repo sync only. Default is dry-run.
# Do not invent other rule priorities. Do not delete the policy or
# the HTTPS load balancer.

set -euo pipefail

PROJECT="${GCP_PROJECT_ID:-jfk-vault}"
POLICY="${ARMOR_POLICY_NAME:-jfk-search-armor}"
APPLY="${APPLY:-0}"

SSR_JA4_A="t13d5912h1_a33745022dd6_dbd39dd1d406"
SSR_JA4_B="t13d5911h1_a33745022dd6_1f22a2ca17c4"
META_WEBINDEXER_JA4="t13d3111h2_e8f1e7e78f70_5ac7197df9d2"

P803_PRIORITY=803
P803_RATE_COUNT=2
P803_RATE_INTERVAL_SEC=60
P803_ENFORCE_ON_KEY="TLS_JA4_FINGERPRINT"
P803_EXCEED_ACTION="deny-429"
P803_DESCRIPTION="Throttle meta-webindexer / JA4 t13d3111h2_e8f1e7e78f70_5ac7197df9d2 at 2/60s. Exclude facebookexternalhit, Cloud Run SSR JA4s, and HTTP/3 q13d0312h3_ prefix. Applied live 2026-12-01 10:06 CT."

# Verbatim live CEL (10:06 AM CT Dec 1 2026).
read -r P803_EXPR <<'EOF'
(request.headers['user-agent'].lower().contains('meta-webindexer') || origin.tls_ja4_fingerprint == 't13d3111h2_e8f1e7e78f70_5ac7197df9d2') && !request.headers['user-agent'].lower().contains('facebookexternalhit') && origin.tls_ja4_fingerprint != 't13d5912h1_a33745022dd6_dbd39dd1d406' && origin.tls_ja4_fingerprint != 't13d5911h1_a33745022dd6_1f22a2ca17c4' && !origin.tls_ja4_fingerprint.startsWith('q13d0312h3_')
EOF

P900_PRIORITY=900
P900_RATE_COUNT=20
P900_RATE_INTERVAL_SEC=60
P900_ENFORCE_ON_KEY="TLS_JA4_FINGERPRINT"
P900_EXCEED_ACTION="deny-429"
P900_DESCRIPTION="JA4 throttle 20/60s on search/document/evidence/entity/topic/timeline/graph/open-questions/tensions/compare HTML+API. Exclude Cloud Run SSR JA4s. Path regex synced live 2026-12-22."

# Path regex is the only p900 matcher change in this sync. Rate stays 20/60s.
# Two Cloud Run SSR JA4 exclusions are unchanged.
read -r P900_PATH_REGEX <<'EOF'
^/api/search|^/api/document|^/api/evidence|^/api/entity|^/api/graph|^/api/topics|^/api/open-questions|^/api/compare|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline|^/graph|^/open-questions|^/tensions|^/compare
EOF

read -r P900_EXPR <<'EOF'
request.path.matches('^/api/search|^/api/document|^/api/evidence|^/api/entity|^/api/graph|^/api/topics|^/api/open-questions|^/api/compare|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline|^/graph|^/open-questions|^/tensions|^/compare') && origin.tls_ja4_fingerprint != 't13d5912h1_a33745022dd6_dbd39dd1d406' && origin.tls_ja4_fingerprint != 't13d5911h1_a33745022dd6_1f22a2ca17c4'
EOF

refuse_foreign_project() {
  if [ "${PROJECT}" != "jfk-vault" ]; then
    echo "Refusing to run against GCP_PROJECT_ID=${PROJECT} (expected jfk-vault)." >&2
    echo "This script only documents jfk-search-armor. Do not retarget it." >&2
    exit 1
  fi
}

parse_apply_args() {
  APPLY=0
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --dry-run)
        APPLY=0
        ;;
      --apply)
        echo "Refusing --apply. p803 and p900 are already live on jfk-search-armor" >&2
        echo "(p803 2026-12-01, p900 2026-12-22). This repo sync must not run gcloud." >&2
        exit 1
        ;;
      -h|--help)
        return 2
        ;;
      *)
        echo "Unknown argument: $1" >&2
        return 2
        ;;
    esac
    shift
  done
}

print_context() {
  echo "Project: ${PROJECT}"
  echo "Policy:  ${POLICY}"
  echo "Mode:    dry-run (live rules already applied: p803 2026-12-01 10:06 CT, p900 2026-12-22 08:42 CT)"
  echo
}

# Print the gcloud update for one throttle rule. Never executes gcloud.
print_throttle_rule() {
  local priority="$1"
  local description="$2"
  local expression="$3"
  local count="$4"
  local interval="$5"

  cat <<EOF
gcloud compute security-policies rules update ${priority} \\
  --security-policy=${POLICY} \\
  --project=${PROJECT} \\
  --billing-project=${PROJECT} \\
  --description=${description@Q} \\
  --expression=${expression@Q} \\
  --action=throttle \\
  --rate-limit-threshold-count=${count} \\
  --rate-limit-threshold-interval-sec=${interval} \\
  --conform-action=allow \\
  --exceed-action=deny-429 \\
  --enforce-on-key-configs=tls-ja4-fingerprint \\
  --no-preview \\
  --quiet
EOF
}
