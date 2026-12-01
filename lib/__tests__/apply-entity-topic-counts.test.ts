import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = process.cwd();
const APPLY_SH = path.join(ROOT, "scripts/apply_entity_topic_counts.sh");
const REBUILD_SH = path.join(ROOT, "scripts/rebuild_warehouse.sh");
const SQL_52 = path.join(ROOT, "sql/52_entity_topic_counts.sql");
const DEPLOY_YML = path.join(ROOT, ".github/workflows/deploy.yml");
const COST_MONITOR_YML = path.join(ROOT, ".github/workflows/cost-monitor.yml");
const APPLY_WF_YML = path.join(
  ROOT,
  ".github/workflows/apply-entity-topic-counts.yml",
);

const BYTES_CAP = 268435456;
const BYTES_FLOOR = 10485760;
const MIB_120 = 120 * 1024 * 1024;
const MIB_200 = 200 * 1024 * 1024;

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { force: true, recursive: true });
  }
});

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeStub(dir: string): string {
  const stub = path.join(dir, "bq");
  writeFileSync(
    stub,
    `#!/usr/bin/env bash
set -euo pipefail
LOG="\${BQ_STUB_LOG:?}"
args=("$@")
stdin=""
if [[ ! -t 0 ]]; then
  stdin=$(cat || true)
fi
{
  echo "-----"
  echo "ARGS \${args[*]}"
  echo "STDIN \${stdin}"
} >> "$LOG"

payload="\${args[*]} \${stdin}"

is_dry=0
has_cap=0
for a in "\${args[@]}"; do
  if [[ "$a" == "--dry_run" ]]; then is_dry=1; fi
  if [[ "$a" == --maximum_bytes_billed=* ]]; then has_cap=1; fi
done
echo "DRY \$is_dry CAP \$has_cap" >> "$LOG"

if [[ "\${BQ_STUB_FAIL_REAL:-0}" != "0" && "$is_dry" -eq 0 ]]; then
  echo "stub bq failing real job" >&2
  exit "\${BQ_STUB_FAIL_REAL}"
fi

if [[ "$payload" == *INFORMATION_SCHEMA* ]]; then
  echo "\${BQ_STUB_TABLES_JSON:-[]}"
  exit 0
fi

if [[ "$payload" == *"SELECT COUNT(*) AS n"* ]]; then
  echo "[{\\"n\\":\\"\${BQ_STUB_ROW_COUNT:-276}\\"}]"
  exit 0
fi

next_bytes() {
  local file="\${BQ_STUB_DRY_RUN_BYTES_FILE:-}"
  if [[ -n "\$file" && -f "\$file" ]]; then
    local first
    first=$(head -n 1 "\$file" || true)
    if [[ -n "\$first" ]]; then
      tail -n +2 "\$file" > "\${file}.tmp" || true
      mv "\${file}.tmp" "\$file"
      echo "\$first"
      return
    fi
  fi
  echo "\${BQ_STUB_DRY_RUN_BYTES:-0}"
}

if [[ "$is_dry" -eq 1 ]]; then
  bytes="$(next_bytes)"
  python3 -c "import json; print(json.dumps({'statistics':{'query':{'totalBytesProcessed': str('\$bytes')}}}))"
  exit 0
fi

bytes="\${BQ_STUB_BILLED_BYTES:-0}"
python3 -c "import json; print(json.dumps({'statistics':{'query':{'totalBytesBilled': str('\$bytes')}}}))"
exit 0
`,
    "utf8",
  );
  chmodSync(stub, 0o755);
  return stub;
}

type RunResult = {
  status: number | null;
  stdout: string;
  stderr: string;
  log: string;
};

function runBash(
  script: string,
  args: string[],
  env: Record<string, string>,
  stubDir: string,
): RunResult {
  const log = env.BQ_STUB_LOG ?? path.join(stubDir, "bq.log");
  const result = spawnSync("bash", [script, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${stubDir}:${process.env.PATH ?? ""}`,
      BQ_STUB_LOG: log,
      ...env,
    },
  });
  let logText = "";
  try {
    logText = readFileSync(log, "utf8");
  } catch {
    logText = "";
  }
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    log: logText,
  };
}

function writeBytesFile(dir: string, values: number[]): string {
  const file = path.join(dir, "dry-run-bytes.txt");
  writeFileSync(file, values.map((n) => `${n}`).join("\n") + "\n");
  return file;
}

function twoStatementSql(dir: string): string {
  const file = path.join(dir, "two_statements.sql");
  writeFileSync(
    file,
    `-- fixture: two statements so per-statement dry-run can be summed
create or replace table \`jfk-vault.jfk_curated.entity_topic_counts\`
cluster by entity_id, topic_slug
as
select 'oswald' as entity_id, 'cia' as topic_slug, 1 as document_count
from \`jfk-vault.jfk_curated.jfk_document_entity_map\`;

select 1 from \`jfk-vault.jfk_mvp.cia_docs\`;
`,
    "utf8",
  );
  return file;
}

function tablesJson(opts: {
  countsMs?: number | null;
  entityMapMs?: number;
  topicMs?: number;
}): string {
  const rows: Array<Record<string, unknown>> = [];
  if (opts.countsMs != null) {
    rows.push({
      table_schema: "jfk_curated",
      table_name: "entity_topic_counts",
      last_modified_time: String(opts.countsMs),
    });
  }
  rows.push({
    table_schema: "jfk_curated",
    table_name: "jfk_document_entity_map",
    last_modified_time: String(opts.entityMapMs ?? 100),
  });
  rows.push({
    table_schema: "jfk_mvp",
    table_name: "cia_docs",
    last_modified_time: String(opts.topicMs ?? 90),
  });
  return JSON.stringify(rows);
}

describe("apply_entity_topic_counts.sh", () => {
  it("defaults to dry-run, applies the 10 MiB floor, and does not mutate", () => {
    const dir = tempDir("jfk-etc-floor-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52],
      { BQ_STUB_DRY_RUN_BYTES: "1" },
      dir,
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`processed=1 estimated=${BYTES_FLOOR}`);
    expect(result.stdout).toContain(`dry-run total estimated bytes=${BYTES_FLOOR}`);
    expect(result.stdout).toMatch(/dry-run only; live table untouched/);
    expect(result.log).toContain("--dry_run");
    expect(result.log).not.toContain(`--maximum_bytes_billed=${BYTES_CAP}`);
    expect(result.log).not.toContain("COPY");
    expect(result.log).not.toContain("DROP TABLE");
    expect(result.log).not.toContain("entity_topic_counts_staging");
  });

  it("sums per-statement dry-run estimates using the 10 MiB floor", () => {
    const dir = tempDir("jfk-etc-sum-");
    writeStub(dir);
    const sql = twoStatementSql(dir);
    const bytesFile = writeBytesFile(dir, [1, 1]);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", sql, "--dry-run"],
      { BQ_STUB_DRY_RUN_BYTES_FILE: bytesFile },
      dir,
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("dry-run: 2 statement(s)");
    expect(result.stdout).toContain(`dry-run total estimated bytes=${BYTES_FLOOR * 2}`);
    const dryRuns = result.log.split("-----").filter((block) =>
      block.includes("--dry_run"),
    );
    expect(dryRuns).toHaveLength(2);
  });

  it("aborts over the 256 MiB cap and never applies", () => {
    const dir = tempDir("jfk-etc-cap-");
    writeStub(dir);
    const sql = twoStatementSql(dir);
    const bytesFile = writeBytesFile(dir, [MIB_200, MIB_200]);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", sql, "--apply"],
      { BQ_STUB_DRY_RUN_BYTES_FILE: bytesFile },
      dir,
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/ABORT: estimated billed bytes/);
    expect(result.stderr).toContain(String(MIB_200 * 2));
    expect(result.stderr).toContain(String(BYTES_CAP));
    expect(result.log).not.toContain("COPY");
    expect(result.log).not.toContain("entity_topic_counts_staging");
    const realJobs = result.log.split("-----").filter((block) => {
      return block.includes("ARGS") && !block.includes("--dry_run");
    });
    expect(realJobs).toHaveLength(0);
  });

  it("skips when entity_topic_counts is at least as new as source maps", () => {
    const dir = tempDir("jfk-etc-fresh-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--skip-if-fresh", "--apply"],
      {
        BQ_STUB_TABLES_JSON: tablesJson({ countsMs: 500, entityMapMs: 200, topicMs: 100 }),
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
      },
      dir,
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/skip-if-fresh:.*no-op/);
    expect(result.log).toContain("INFORMATION_SCHEMA");
    expect(result.log).not.toContain("--dry_run");
    expect(result.log).not.toContain("COPY");
    expect(result.log).toContain(`--maximum_bytes_billed=${BYTES_CAP}`);
  });

  it("continues past skip-if-fresh when the table is missing or stale", () => {
    const dir = tempDir("jfk-etc-stale-");
    writeStub(dir);
    const missing = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--skip-if-fresh", "--dry-run"],
      {
        BQ_STUB_TABLES_JSON: tablesJson({ countsMs: null, entityMapMs: 200 }),
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
      },
      dir,
    );
    expect(missing.status).toBe(0);
    expect(missing.stdout).toMatch(/skip-if-fresh: table missing or stale; continuing/);
    expect(missing.stdout).toMatch(/dry-run only; live table untouched/);
    expect(missing.log).toContain("--dry_run");

    const staleDir = tempDir("jfk-etc-stale2-");
    writeStub(staleDir);
    const stale = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--skip-if-fresh", "--dry-run"],
      {
        BQ_STUB_TABLES_JSON: tablesJson({ countsMs: 50, entityMapMs: 200, topicMs: 300 }),
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
      },
      staleDir,
    );
    expect(stale.status).toBe(0);
    expect(stale.stdout).toMatch(/skip-if-fresh: table missing or stale; continuing/);
    expect(stale.log).toContain("--dry_run");
  });

  it("builds staging, verifies 276-class row count, then swaps live and drops staging", () => {
    const dir = tempDir("jfk-etc-swap-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
        BQ_STUB_BILLED_BYTES: String(MIB_120),
      },
      dir,
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("staging rows=276");
    expect(result.stdout).toContain("applied entity_topic_counts rows=276");
    expect(result.log).toContain("entity_topic_counts_staging");
    expect(result.log).toMatch(/CREATE OR REPLACE TABLE `jfk-vault\.jfk_curated\.entity_topic_counts` COPY/);
    expect(result.log).toContain("DROP TABLE IF EXISTS `jfk-vault.jfk_curated.entity_topic_counts_staging`");
    const realJobs = result.log.split("-----").filter((block) => {
      return block.includes("ARGS") && !block.includes("--dry_run");
    });
    expect(realJobs.length).toBeGreaterThan(0);
    for (const job of realJobs) {
      expect(job).toContain(`--maximum_bytes_billed=${BYTES_CAP}`);
    }
  });

  it("aborts empty staging without swapping live", () => {
    const dir = tempDir("jfk-etc-empty-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "0",
      },
      dir,
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/ABORT: staging empty; live table untouched/);
    expect(result.log).toContain("entity_topic_counts_staging");
    expect(result.log).toContain("DROP TABLE");
    expect(result.log).not.toMatch(/\bCOPY\b/);
  });

  it("aborts out-of-range staging without swapping live", () => {
    const dir = tempDir("jfk-etc-range-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply", "--min-rows", "50", "--max-rows", "2000"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "99999",
      },
      dir,
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/ABORT: staging row count 99999 outside 50-2000; live table untouched/);
    expect(result.log).not.toMatch(/\bCOPY\b/);
    expect(result.log).toContain("DROP TABLE");
  });

  it("fails closed on a bq error before touching live", () => {
    const dir = tempDir("jfk-etc-bqerr-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_FAIL_REAL: "1",
      },
      dir,
    );
    expect(result.status).not.toBe(0);
    expect(result.log).not.toMatch(/\bCOPY\b/);
  });

  it("--check-freshness reports missing, stale, and fresh without applying sql/52", () => {
    const missingDir = tempDir("jfk-etc-chk-miss-");
    writeStub(missingDir);
    const missing = runBash(
      APPLY_SH,
      ["--check-freshness"],
      { BQ_STUB_TABLES_JSON: tablesJson({ countsMs: null }) },
      missingDir,
    );
    expect(missing.status).toBe(11);
    expect(missing.stderr).toMatch(/entity_topic_counts is missing/);
    expect(missing.log).not.toContain("--dry_run");

    const staleDir = tempDir("jfk-etc-chk-stale-");
    writeStub(staleDir);
    const stale = runBash(
      APPLY_SH,
      ["--check-freshness"],
      { BQ_STUB_TABLES_JSON: tablesJson({ countsMs: 1, entityMapMs: 9 }) },
      staleDir,
    );
    expect(stale.status).toBe(10);

    const freshDir = tempDir("jfk-etc-chk-fresh-");
    writeStub(freshDir);
    const fresh = runBash(
      APPLY_SH,
      ["--check-freshness"],
      { BQ_STUB_TABLES_JSON: tablesJson({ countsMs: 20, entityMapMs: 9, topicMs: 8 }) },
      freshDir,
    );
    expect(fresh.status).toBe(0);
    expect(fresh.stdout).toMatch(/at least as new as source maps/);
  });

  it("writes billed bytes and row counts to GITHUB_STEP_SUMMARY", () => {
    const dir = tempDir("jfk-etc-summary-");
    writeStub(dir);
    const summary = path.join(dir, "summary.md");
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
        GITHUB_STEP_SUMMARY: summary,
      },
      dir,
    );
    expect(result.status, result.stderr).toBe(0);
    const body = readFileSync(summary, "utf8");
    expect(body).toContain("applied");
    expect(body).toContain(String(MIB_120));
    expect(body).toContain("276");
    expect(body).toContain("256");
  });

  it("refuses a non jfk-vault project", () => {
    const dir = tempDir("jfk-etc-proj-");
    writeStub(dir);
    const result = runBash(APPLY_SH, ["--project", "other-project"], {}, dir);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/only jfk-vault is allowed/);
    expect(result.log).toBe("");
  });
});

describe("rebuild_warehouse.sh --apply-counts", () => {
  it("does not apply counts unless --apply-counts is passed", () => {
    const dir = tempDir("jfk-rebuild-off-");
    writeStub(dir);
    const result = runBash(
      REBUILD_SH,
      ["--skip-indexes", "--skip-summaries"],
      { BQ_STUB_DRY_RUN_BYTES: String(MIB_120) },
      dir,
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).not.toContain("apply entity_topic_counts");
    expect(result.log).not.toContain("entity_topic_counts_staging");
    expect(result.log).not.toContain("52_entity_topic_counts.sql");
  });

  it("invokes the apply script only when --apply-counts is passed", () => {
    const dir = tempDir("jfk-rebuild-on-");
    writeStub(dir);
    const result = runBash(
      REBUILD_SH,
      ["--skip-indexes", "--skip-summaries", "--apply-counts"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
      },
      dir,
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("apply entity_topic_counts (sql/52)");
    expect(result.stdout).toContain("applied entity_topic_counts rows=276");
    expect(result.log).toContain("entity_topic_counts_staging");
  });
});

describe("entity_topic_counts workflow isolation", () => {
  const deploy = readFileSync(DEPLOY_YML, "utf8");
  const costMonitor = readFileSync(COST_MONITOR_YML, "utf8");
  const applyWf = readFileSync(APPLY_WF_YML, "utf8");
  const applySh = readFileSync(APPLY_SH, "utf8");

  it("deploy.yml and push triggers never invoke the apply script", () => {
    expect(deploy).toContain("push:");
    expect(deploy).toContain("branches: [main]");
    expect(deploy).not.toContain("apply_entity_topic_counts");
    expect(deploy).not.toContain("entity_topic_counts");
    expect(deploy).not.toContain("apply-counts");
    expect(deploy).not.toContain("sql/52");
    expect(applyWf).not.toMatch(/^\s+push:/m);
    expect(applyWf).not.toMatch(/\npull_request:/);
    expect(applyWf).toContain("workflow_dispatch:");
    expect(applyWf).toMatch(/type:\s*boolean/);
    expect(applyWf).toMatch(/default:\s*false/);
  });

  it("keeps the weekly skip-if-fresh schedule disabled unless a repo var is on", () => {
    expect(applyWf).toMatch(/#\s*schedule:/);
    expect(applyWf).toContain("JFK_ENTITY_TOPIC_COUNTS_SCHEDULE");
    expect(applyWf).toContain("defaults off");
    expect(applyWf).toContain("--skip-if-fresh");
    expect(applyWf).toContain("jfk-deployer@jfk-vault.iam.gserviceaccount.com");
    expect(applyWf).toContain(
      "workloadIdentityPools/github/providers/thejayer-jfk-research-center",
    );
    expect(applyWf).toContain("GITHUB_STEP_SUMMARY");
  });

  it("cost-monitor checks freshness and never applies sql/52", () => {
    expect(costMonitor).toContain("apply_entity_topic_counts.sh");
    expect(costMonitor).toContain("--check-freshness");
    expect(costMonitor).not.toMatch(/apply_entity_topic_counts\.sh[^\n]*--apply/);
    expect(costMonitor).not.toContain("--apply-counts");
  });

  it("apply script documents the 120 MiB measurement and 256 MiB cap", () => {
    expect(applySh).toContain("120 MiB");
    expect(applySh).toContain("268435456");
    expect(applySh).toContain("10 MiB");
    expect(applySh).toContain("276 rows");
    expect(applySh).toContain("jfk_document_entity_map");
  });
});
