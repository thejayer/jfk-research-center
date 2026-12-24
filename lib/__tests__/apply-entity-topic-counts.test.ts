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

is_show=0
is_dry=0
has_cap=0
table_id=""
for a in "\${args[@]}"; do
  if [[ "$a" == "show" ]]; then is_show=1; fi
  if [[ "$a" == "--dry_run" ]]; then is_dry=1; fi
  if [[ "$a" == --maximum_bytes_billed=* ]]; then has_cap=1; fi
  if [[ "$a" == *:* ]]; then table_id="$a"; fi
done
echo "SHOW \$is_show DRY \$is_dry CAP \$has_cap TABLE \$table_id" >> "$LOG"

if [[ "$is_show" -eq 1 ]]; then
  if [[ -n "\${BQ_STUB_WARNING:-}" ]]; then echo "$BQ_STUB_WARNING" >&2; fi
  ident="\${table_id#*:}"
  if [[ -n "\${BQ_STUB_SHOW_FAIL:-}" ]]; then
    echo "BigQuery error in show operation: \${BQ_STUB_SHOW_FAIL}" >&2
    exit 1
  fi
  if [[ "\${BQ_STUB_NOT_FOUND:-}" == *"|\$ident|"* ]]; then
    echo "BigQuery error in show operation: Not found: Table \${table_id}" >&2
    exit 1
  fi
  mtime="1"
  IFS=',' read -ra pairs <<< "\${BQ_STUB_MTIMES:-}"
  for pair in "\${pairs[@]}"; do
    key="\${pair%%=*}"
    val="\${pair#*=}"
    if [[ "$key" == "\$ident" ]]; then
      mtime="\$val"
    fi
  done
  echo "SHOW_JSON lastModifiedTime=\$mtime ident=\$ident" >> "$LOG"
  python3 -c "import json; print(json.dumps({'kind': 'bigquery#table', 'id': '\$table_id', 'lastModifiedTime': str('\$mtime')}))"
  exit 0
fi

if [[ "\${BQ_STUB_FAIL_REAL:-0}" != "0" && "$is_dry" -eq 0 ]]; then
  echo "stub bq failing real job" >&2
  exit "\${BQ_STUB_FAIL_REAL}"
fi

if [[ "$payload" == *"DROP TABLE"* && "\${BQ_STUB_FAIL_DROP:-0}" != "0" ]]; then
  echo "BigQuery error in query operation: DROP failed" >&2
  exit 1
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
  if [[ "\${BQ_STUB_DRY_RUN_EMPTY:-0}" != "0" ]]; then
    echo "\${BQ_STUB_DRY_RUN_JSON:-{}}"
    exit 0
  fi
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
  const baseEnv = { ...process.env };
  delete baseEnv.JFK_BQ_PROJECT;
  delete baseEnv.GITHUB_RUN_ID;
  delete baseEnv.GITHUB_OUTPUT;
  delete baseEnv.GITHUB_STEP_SUMMARY;
  const result = spawnSync("bash", [script, ...args], {
    encoding: "utf8",
    env: {
      ...baseEnv,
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

const SQL_52_SOURCE_TABLES = 12;
const APPLY_EXTRA_JOBS = 2; // COUNT staging + COPY swap

function mtimesEnv(opts: {
  countsMs?: number | null;
  entityMapMs?: number;
  topicMs?: number;
}): { BQ_STUB_MTIMES: string; BQ_STUB_NOT_FOUND: string } {
  const pairs = [
    `jfk_curated.jfk_document_entity_map=${opts.entityMapMs ?? 100}`,
    `jfk_mvp.cia_docs=${opts.topicMs ?? 90}`,
  ];
  let notFound = "";
  if (opts.countsMs == null) {
    notFound = "|jfk_curated.entity_topic_counts|";
  } else {
    pairs.unshift(`jfk_curated.entity_topic_counts=${opts.countsMs}`);
  }
  return { BQ_STUB_MTIMES: pairs.join(","), BQ_STUB_NOT_FOUND: notFound };
}

describe("apply_entity_topic_counts.sh", { timeout: 45_000 }, () => {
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
    expect(result.stdout).toContain(`processed=1 tables=${SQL_52_SOURCE_TABLES}`);
    expect(result.stdout).toContain(
      `estimated=${BYTES_FLOOR * SQL_52_SOURCE_TABLES}`,
    );
    expect(result.stdout).toContain(
      `dry-run total estimated bytes=${BYTES_FLOOR * (SQL_52_SOURCE_TABLES + APPLY_EXTRA_JOBS)}`,
    );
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
    expect(result.stdout).toContain(
      `dry-run total estimated bytes=${BYTES_FLOOR * (2 + APPLY_EXTRA_JOBS)}`,
    );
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
    expect(result.stderr).toContain(String(BYTES_CAP));
    expect(Number(result.stderr.match(/estimated billed bytes (\d+)/)?.[1])).toBeGreaterThan(BYTES_CAP);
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
        ...mtimesEnv({ countsMs: 500, entityMapMs: 200, topicMs: 100 }),
        BQ_STUB_WARNING: "RequestsDependencyWarning: urllib3 ({}) or chardet ({})",
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
      },
      dir,
    );
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("RequestsDependencyWarning");
    expect(result.stdout).toMatch(/skip-if-fresh:.*no-op/);
    expect(result.log).toContain("SHOW_JSON lastModifiedTime=");
    expect(result.log).toContain("show");
    expect(result.log).not.toContain("INFORMATION_SCHEMA");
    expect(result.log).not.toContain("--dry_run");
    expect(result.log).not.toContain("COPY");
    expect(result.log).not.toContain(`--maximum_bytes_billed=${BYTES_CAP}`);
  });

  it("continues past skip-if-fresh when the table is missing or stale", () => {
    const dir = tempDir("jfk-etc-stale-");
    writeStub(dir);
    const missing = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--skip-if-fresh", "--dry-run"],
      {
        ...mtimesEnv({ countsMs: null, entityMapMs: 200 }),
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
        ...mtimesEnv({ countsMs: 50, entityMapMs: 200, topicMs: 300 }),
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
      { ...mtimesEnv({ countsMs: null }) },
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
      { ...mtimesEnv({ countsMs: 1, entityMapMs: 9 }) },
      staleDir,
    );
    expect(stale.status).toBe(10);

    const freshDir = tempDir("jfk-etc-chk-fresh-");
    writeStub(freshDir);
    const fresh = runBash(
      APPLY_SH,
      ["--check-freshness"],
      { ...mtimesEnv({ countsMs: 20, entityMapMs: 9, topicMs: 8 }) },
      freshDir,
    );
    expect(fresh.status).toBe(0);
    expect(fresh.stdout).toMatch(/at least as new as source maps/);
    expect(fresh.log).toContain("SHOW_JSON lastModifiedTime=");
    expect(fresh.log).not.toContain("INFORMATION_SCHEMA");
  });

  it("maps BigQuery Not found: Table to missing (exit 11 / NOT_FOUND)", () => {
    const dir = tempDir("jfk-etc-nf-table-");
    writeStub(dir);
    const output = path.join(dir, "github-output.txt");
    const result = runBash(
      APPLY_SH,
      ["--check-freshness"],
      {
        BQ_STUB_SHOW_FAIL:
          "Not found: Table jfk-vault:jfk_curated.entity_topic_counts",
        GITHUB_OUTPUT: output,
      },
      dir,
    );
    expect(result.status).toBe(11);
    expect(result.stderr).toMatch(/entity_topic_counts is missing/);
    expect(readFileSync(output, "utf8")).toContain("status=missing");
    expect(result.log).not.toContain("--dry_run");
  });

  it("maps BigQuery Not found: Dataset to missing (exit 11 / NOT_FOUND)", () => {
    const dir = tempDir("jfk-etc-nf-dataset-");
    writeStub(dir);
    const output = path.join(dir, "github-output.txt");
    const result = runBash(
      APPLY_SH,
      ["--check-freshness"],
      {
        BQ_STUB_SHOW_FAIL: "Not found: Dataset jfk-vault:jfk_curated",
        GITHUB_OUTPUT: output,
      },
      dir,
    );
    expect(result.status).toBe(11);
    expect(result.stderr).toMatch(/entity_topic_counts is missing/);
    expect(readFileSync(output, "utf8")).toContain("status=missing");
    expect(result.log).not.toContain("--dry_run");
  });

  it("fails closed on auth/file errors that merely contain 'not found'", () => {
    const credDir = tempDir("jfk-etc-cred-nf-");
    writeStub(credDir);
    const credOut = path.join(credDir, "github-output.txt");
    const cred = runBash(
      APPLY_SH,
      ["--check-freshness"],
      {
        BQ_STUB_SHOW_FAIL: "Access Denied: user credentials not found",
        GITHUB_OUTPUT: credOut,
      },
      credDir,
    );
    expect(cred.status).toBe(1);
    expect(cred.status).not.toBe(11);
    expect(cred.stderr).toMatch(/bq show failed|credentials not found/i);
    expect(cred.stderr).not.toMatch(/entity_topic_counts is missing/);
    expect(readFileSync(credOut, "utf8")).toContain("status=error");
    expect(readFileSync(credOut, "utf8")).not.toContain("status=missing");
    expect(cred.log).not.toContain("--dry_run");

    const fileDir = tempDir("jfk-etc-file-nf-");
    writeStub(fileDir);
    const fileOut = path.join(fileDir, "github-output.txt");
    const fileErr = runBash(
      APPLY_SH,
      ["--check-freshness"],
      {
        BQ_STUB_SHOW_FAIL: "File not found in environment",
        GITHUB_OUTPUT: fileOut,
      },
      fileDir,
    );
    expect(fileErr.status).toBe(1);
    expect(fileErr.status).not.toBe(11);
    expect(fileErr.stderr).not.toMatch(/entity_topic_counts is missing/);
    expect(readFileSync(fileOut, "utf8")).toContain("status=error");
    expect(readFileSync(fileOut, "utf8")).not.toContain("status=missing");
    expect(fileErr.log).not.toContain("--dry_run");
  });

  it("fails closed on bq show errors other than Not found (never treats them as fresh)", () => {
    const deniedDir = tempDir("jfk-etc-denied-");
    writeStub(deniedDir);
    const denied = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--skip-if-fresh", "--apply"],
      {
        ...mtimesEnv({ countsMs: 500, entityMapMs: 1 }),
        BQ_STUB_SHOW_FAIL: "Access Denied: table entity_topic_counts",
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
      },
      deniedDir,
    );
    expect(denied.status).not.toBe(0);
    expect(denied.status).not.toBe(10);
    expect(denied.status).not.toBe(11);
    expect(denied.stderr).toMatch(/Access Denied|bq show failed/i);
    expect(denied.stdout).not.toMatch(/skip-if-fresh:.*no-op/);
    expect(denied.log).not.toContain("COPY");

    const fivexxDir = tempDir("jfk-etc-5xx-");
    writeStub(fivexxDir);
    const fivexx = runBash(
      APPLY_SH,
      ["--check-freshness"],
      {
        ...mtimesEnv({ countsMs: 500 }),
        BQ_STUB_SHOW_FAIL: "backendError: 503",
      },
      fivexxDir,
    );
    expect(fivexx.status).toBe(1);
    expect(fivexx.stdout).not.toMatch(/at least as new as source maps/);
  });

  it("fails closed when dry-run omits totalBytesProcessed", () => {
    const dir = tempDir("jfk-etc-nullbytes-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_EMPTY: "1",
        BQ_STUB_DRY_RUN_JSON: '{"statistics":{"query":{}}}',
      },
      dir,
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/could not parse totalBytesProcessed/);
    expect(result.log).not.toContain("COPY");
  });

  it("warns instead of exiting 1 when post-swap DROP fails, and a re-run heals leftover staging", () => {
    const dir = tempDir("jfk-etc-drop-");
    writeStub(dir);
    const first = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
        BQ_STUB_FAIL_DROP: "1",
      },
      dir,
    );
    expect(first.status, first.stderr).toBe(0);
    expect(first.stderr).toMatch(/DROP of staging .* failed after live COPY/);
    expect(first.stdout).toContain("applied entity_topic_counts rows=276");
    expect(first.log).toMatch(/\bCOPY\b/);

    writeFileSync(path.join(dir, "bq.log"), "");
    const second = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
        BQ_STUB_FAIL_DROP: "0",
      },
      dir,
    );
    expect(second.status, second.stderr).toBe(0);
    expect(second.log).toContain("entity_topic_counts_staging");
    expect(second.log).toMatch(/\bCOPY\b/);
    expect(second.log).toContain("DROP TABLE");
  });

  it("names staging with GITHUB_RUN_ID so concurrent applies cannot collide", () => {
    const dir = tempDir("jfk-etc-runid-");
    writeStub(dir);
    const result = runBash(
      APPLY_SH,
      ["--sql-file", SQL_52, "--apply"],
      {
        BQ_STUB_DRY_RUN_BYTES: String(MIB_120),
        BQ_STUB_ROW_COUNT: "276",
        GITHUB_RUN_ID: "999001",
      },
      dir,
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.log).toContain(
      "create or replace table `jfk-vault.jfk_curated.entity_topic_counts_staging_999001`",
    );
    expect(result.log).toContain(
      "DROP TABLE IF EXISTS `jfk-vault.jfk_curated.entity_topic_counts_staging_999001`",
    );
    expect(result.log).not.toContain(
      "DROP TABLE IF EXISTS `jfk-vault.jfk_curated.entity_topic_counts_staging`",
    );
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
    expect(body).toContain("120 MiB");
    expect(body).toContain("bqjob_r53e7e4f5de1eda80_000001a23283166e_1");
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

describe("warehouse rebuild boundaries", { timeout: 45_000 }, () => {
  it("generates a single preview using staging and raw data only", () => {
    const result = spawnSync(process.execPath, ["scripts/preview-research-integrity.mjs"], {
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/^with candidate_versions as/i);
    expect(result.stdout).not.toContain("jfk_curated.");
    expect(result.stdout).toContain("jfk_raw.nara_manifest");
    expect(result.stdout).toContain("jfk_staging.primary_source_chunks");
    expect(result.stdout).toContain("jfk_staging.abbyy_text_chunks");
    expect(result.stdout).toContain("jfk_staging.docai_documents");
    expect(result.stdout).toContain("safe.parse_date('%Y-%m-%d'");
    expect(result.stdout).toContain("order by count(distinct c.chunk_order) desc");
    expect(result.stdout.match(/'abbyy_ocr', 'docai_ocr', 'primary_source'/g))
      .toHaveLength(5);
    expect(result.stdout).toContain("from candidate_pages");
    expect(result.stdout).toContain("full join actual_pages");
    expect(result.stdout.trim().split(";")).toHaveLength(2);
    expect(result.stdout).not.toMatch(/\bmax\(\s*\(\s*\(?\s*select\b/i);
    expect(result.stdout).not.toMatch(/\bmax\([\s\S]{0,600}\bfrom\s*\(/i);
    expect(result.stdout).not.toMatch(/\btrim\(s\)/i);
  });

  it("prints an offline plan without starting bq", () => {
    const dir = tempDir("jfk-plan-");
    writeStub(dir);
    const result = runBash(REBUILD_SH, [], {}, dir);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Plan only");
    expect(result.stdout).toContain("11a_document_source_files.sql");
    expect(result.stdout).toMatch(/13_curated_jfk_document_entity_map\.sql[\s\S]*32_entity_cooccurrence\.sql/);
    expect(result.log).toBe("");
  });

  it("rejects conflicting, missing and unconfirmed targets before any job", () => {
    const dir = tempDir("jfk-target-");
    writeStub(dir);
    for (const args of [
      ["--project", "sandbox"], ["--project"], ["--apply"], ["--apply-counts"],
      ["--project", "sandbox", "--project", "jfk-vault", "--apply"],
      ["--project", "jfk-vault", "--apply", "--check"],
    ]) {
      const result = runBash(REBUILD_SH, args, {}, dir);
      expect(result.status).toBe(2);
      expect(result.log).toBe("");
    }
    const override = runBash(REBUILD_SH, ["--project", "jfk-vault", "--apply"],
      { JFK_BQ_PROJECT: "sandbox" }, dir);
    expect(override.status).toBe(2);
    expect(override.log).toBe("");
  });

  it("checks inputs with one capped read and stops on a failed preflight", () => {
    const dir = tempDir("jfk-check-");
    writeStub(dir);
    const check = runBash(REBUILD_SH, ["--check"], {}, dir);
    expect(check.status, check.stderr).toBe(0);
    expect(check.log.match(/ARGS query/g)).toHaveLength(1);
    expect(check.log).toContain("--maximum_bytes_billed=268435456");
    expect(check.log).toContain("Warehouse preflight failed");
    expect(check.log).toContain("not changed_replacements and not changed_reports");
    expect(check.log).not.toMatch(/\b(create|insert|update|delete|drop|truncate|merge)\b/i);
    const failed = runBash(REBUILD_SH, ["--apply", "--project", "jfk-vault"],
      { BQ_STUB_FAIL_REAL: "9" }, dir);
    expect(failed.status).toBe(9);
    expect(failed.log).not.toMatch(/create or replace table/i);
  });
});

describe("rebuild_warehouse.sh --apply-counts", { timeout: 45_000 }, () => {
  it("does not apply counts unless --apply-counts is passed", () => {
    const dir = tempDir("jfk-rebuild-off-");
    writeStub(dir);
    const result = runBash(
      REBUILD_SH,
      ["--apply", "--project", "jfk-vault", "--skip-indexes", "--skip-summaries"],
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
      ["--apply", "--project", "jfk-vault", "--skip-indexes", "--skip-summaries", "--apply-counts"],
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
    expect(applyWf).toContain("cancel-in-progress: false");
    expect(applyWf).toContain("group: jfk-entity-topic-counts");
    expect(applyWf).toContain("jfk-deployer@jfk-vault.iam.gserviceaccount.com");
    expect(applyWf).toContain(
      "workloadIdentityPools/github/providers/thejayer-jfk-research-center",
    );
    expect(applyWf).toContain("GITHUB_STEP_SUMMARY");
  });

  it("reports costs and freshness before failing an unhealthy revision", () => {
    const health = costMonitor.slice(costMonitor.indexOf("id: service"), costMonitor.indexOf("id: signals"));
    expect(health).toContain("continue-on-error: true");
    expect(health).toContain("select(.revisionName == $latest)");
    expect(health).toContain('test "$traffic" = "100"');
    expect(costMonitor).toMatch(/Publish report[\s\S]*--check-freshness[\s\S]*steps\.service\.outcome == 'failure'[\s\S]*exit 1/);
  });

  it("cost-monitor checks freshness and never applies sql/52", () => {
    expect(costMonitor).toContain("apply_entity_topic_counts.sh");
    expect(costMonitor).toContain("--check-freshness");
    expect(costMonitor).not.toMatch(/apply_entity_topic_counts\.sh[^\n]*--apply/);
    expect(costMonitor).not.toContain("--apply-counts");
    expect(costMonitor).toContain("::warning title=entity_topic_counts stale");
    expect(costMonitor).toContain("::warning title=entity_topic_counts missing");
    expect(costMonitor).toContain("warning until the weekly apply schedule is enabled");
    expect(costMonitor).toMatch(/bq freshness check exited \$status[\s\S]*exit 1/);
  });

  it("apply script documents the measured job, lastModifiedTime, and per-table floor", () => {
    expect(applySh).toContain("bqjob_r53e7e4f5de1eda80_000001a23283166e_1");
    expect(applySh).toContain("120 MiB");
    expect(applySh).toContain("268435456");
    expect(applySh).toContain("10 MiB");
    expect(applySh).toContain("276 rows");
    expect(applySh).toContain("lastModifiedTime");
    expect(applySh).toMatch(/grep -qiE 'Not found: \(Table\|Dataset\)\\b'/);
    expect(applySh).toContain("jfk_document_entity_map");
    expect(applySh).not.toContain("INFORMATION_SCHEMA.TABLES");
    expect(applySh).toContain("not atomic");
    expect(applyWf).toContain("cancel-in-progress: false");
    expect(applyWf).toContain("group: jfk-entity-topic-counts");
  });
});
