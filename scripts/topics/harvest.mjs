#!/usr/bin/env node
/**
 * Guarded thin-table topic metadata harvester for JFK Phase 4 dossiers.
 *
 * - Default mode is `--dry-run`: prints the planned capped SQL statements
 *   and exits 0 with ZERO BigQuery jobs.
 * - `--apply` requires `--confirm-project jfk-vault` and refuses any
 *   other project (including sibling vaults).
 * - Hard maximum_bytes_billed = 1073741824 (1 GiB).
 */

import { spawnSync } from "node:child_process";

const ALLOWED_PROJECT = "jfk-vault";
const CURATED_DATASET = "jfk_curated";
const MAX_BYTES_BILLED = 1_073_741_824;
const SAFE_DOC_ID_RE = /^[A-Za-z0-9_-]{1,160}$/;

const ALLOWED_TABLES = [
  "document_topic_map",
  "search_text_document_detail",
];

function parseLimit(raw) {
  if (typeof raw !== "string" || !/^\d+$/.test(raw.trim())) {
    throw new Error(`Invalid --limit value "${raw}". Must be an integer between 1 and 100.`);
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    throw new Error(`Out-of-range --limit value "${raw}". Must be between 1 and 100.`);
  }
  return parsed;
}

function parseArgs(argv) {
  const args = {
    apply: false,
    project: process.env.GCP_PROJECT_ID || ALLOWED_PROJECT,
    confirmProject: "",
    topic: "warren-commission",
    limit: 25,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--dry-run") {
      args.apply = false;
      continue;
    }
    if (token === "--apply") {
      args.apply = true;
      continue;
    }
    const eqIdx = token.indexOf("=");
    const flag = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
    const inlineVal = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;
    const readVal = () => {
      if (inlineVal !== undefined) {
        if (!inlineVal.length) {
          throw new Error(`Missing value for ${flag}.`);
        }
        return inlineVal;
      }
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--")) {
        throw new Error(`Missing value for ${flag}.`);
      }
      i += 1;
      return argv[i];
    };

    if (flag === "--project") {
      args.project = readVal();
    } else if (flag === "--confirm-project") {
      args.confirmProject = readVal();
    } else if (flag === "--topic") {
      args.topic = readVal();
    } else if (flag === "--limit") {
      args.limit = parseLimit(readVal());
    } else if (flag.startsWith("--")) {
      throw new Error(`Unknown option: ${flag}`);
    }
  }
  return args;
}

function buildStep1MapSql(project, topicSlug, limit) {
  const safeTopic = String(topicSlug).replace(/[^a-z0-9-]/gi, "");
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25));
  return [
    "SELECT document_id, score",
    `FROM \`${project}.${CURATED_DATASET}.${ALLOWED_TABLES[0]}\``,
    `WHERE topic_id = '${safeTopic}'`,
    "ORDER BY score DESC, document_id ASC",
    `LIMIT ${safeLimit};`,
  ].join("\n");
}

function formatLiteralIdList(ids) {
  const safe = ids.filter((id) => typeof id === "string" && SAFE_DOC_ID_RE.test(id));
  if (safe.length === 0) return null;
  return safe.map((id) => `'${id}'`).join(", ");
}

function buildStep2DetailSql(project, ids) {
  const literalList = formatLiteralIdList(ids);
  if (!literalList) {
    throw new Error("At least one valid document_id is required for detail lookup.");
  }
  return [
    "SELECT",
    "  document_id,",
    "  title,",
    "  agency,",
    "  start_date,",
    "  document_type,",
    "  source_url",
    `FROM \`${project}.${CURATED_DATASET}.${ALLOWED_TABLES[1]}\``,
    `WHERE document_id IN (${literalList});`,
  ].join("\n");
}

function runBqJson(sql) {
  const res = spawnSync(
    "bq",
    [
      `--project_id=${ALLOWED_PROJECT}`,
      "query",
      "--use_legacy_sql=false",
      "--format=json",
      `--maximum_bytes_billed=${MAX_BYTES_BILLED}`,
      sql,
    ],
    { encoding: "utf8" },
  );
  if (res.error) {
    throw new Error(`Failed to execute bq: ${res.error.message}`);
  }
  if ((res.status ?? 1) !== 0) {
    throw new Error(res.stderr || res.stdout || `bq exited with status ${res.status}`);
  }
  return JSON.parse(res.stdout || "[]");
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  if (opts.project !== ALLOWED_PROJECT) {
    console.error(
      `Refusing project "${opts.project}". Only "${ALLOWED_PROJECT}" is permitted.`,
    );
    process.exit(1);
  }

  const step1Sql = buildStep1MapSql(opts.project, opts.topic, opts.limit);
  const placeholderIds = ["wc-report-1964", "hsca-final-report"];
  const step2PlanSql = buildStep2DetailSql(opts.project, placeholderIds);

  if (!opts.apply) {
    console.log("harvest.mjs --dry-run (0 BigQuery jobs executed)");
    console.log(`project=${opts.project}`);
    console.log(`maximum_bytes_billed=${MAX_BYTES_BILLED}`);
    console.log(`tables=${ALLOWED_TABLES.join(",")}`);
    console.log("--- step 1: map-only top-N document_ids (no JOIN) ---");
    console.log(step1Sql);
    console.log("--- step 2: detail lookup via literal IN (...) list ---");
    console.log(step2PlanSql);
    return;
  }

  if (opts.confirmProject !== ALLOWED_PROJECT) {
    console.error(
      `--apply requires --confirm-project ${ALLOWED_PROJECT}. Aborting with 0 BigQuery jobs.`,
    );
    process.exit(1);
  }

  try {
    const mapRows = runBqJson(step1Sql);
    const ids = mapRows
      .map((row) => row.document_id)
      .filter((id) => typeof id === "string" && SAFE_DOC_ID_RE.test(id));
    if (ids.length === 0) {
      console.log(JSON.stringify({ topic: opts.topic, ids: [], details: [] }, null, 2));
      return;
    }
    const details = runBqJson(buildStep2DetailSql(opts.project, ids));
    console.log(JSON.stringify({ topic: opts.topic, ids, details }, null, 2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

main();
