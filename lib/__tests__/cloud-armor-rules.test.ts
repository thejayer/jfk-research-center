import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const ARMOR_DIR = path.join(ROOT, "scripts/armor");
const SNAPSHOT_PATH = path.join(ARMOR_DIR, "jfk-search-armor-p803-p900.json");
const LIB_SH_PATH = path.join(ARMOR_DIR, "lib.sh");
const SYNC_SH_PATH = path.join(ARMOR_DIR, "sync-p803-p900.sh");
const DOCS_PATH = path.join(ROOT, "docs/cloud-armor.md");

const P803_EXPR =
  "(request.headers['user-agent'].lower().contains('meta-webindexer') || origin.tls_ja4_fingerprint == 't13d3111h2_e8f1e7e78f70_5ac7197df9d2') && !request.headers['user-agent'].lower().contains('facebookexternalhit') && origin.tls_ja4_fingerprint != 't13d5912h1_a33745022dd6_dbd39dd1d406' && origin.tls_ja4_fingerprint != 't13d5911h1_a33745022dd6_1f22a2ca17c4' && !origin.tls_ja4_fingerprint.startsWith('q13d0312h3_')";

const P900_PATH_REGEX =
  "^/api/search|^/api/document|^/api/evidence|^/api/entity|^/api/graph|^/api/topics|^/api/open-questions|^/api/compare|^/search|^/document|^/evidence|^/entity|^/entities|^/topic|^/topics|^/timeline|^/graph|^/open-questions|^/tensions|^/compare";

const SSR_JA4_A = "t13d5912h1_a33745022dd6_dbd39dd1d406";
const SSR_JA4_B = "t13d5911h1_a33745022dd6_1f22a2ca17c4";

const P900_EXPR = `request.path.matches('${P900_PATH_REGEX}') && origin.tls_ja4_fingerprint != '${SSR_JA4_A}' && origin.tls_ja4_fingerprint != '${SSR_JA4_B}'`;

type ArmorSnapshot = {
  policy: string;
  project: string;
  appliedLiveAt: string;
  ssrJa4Exclusions: string[];
  rules: Record<
    string,
    {
      priority: number;
      action: string;
      rateLimit: { count: number; intervalSec: number };
      enforceOnKey: string;
      exceedAction: string;
      pathRegex?: string;
      expression: string;
    }
  >;
};

function readSnapshot(): ArmorSnapshot {
  return JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as ArmorSnapshot;
}

function heredocAfter(source: string, marker: string): string {
  const start = source.indexOf(`read -r ${marker} <<'EOF'`);
  expect(start).toBeGreaterThan(-1);
  const after = source.slice(start);
  const bodyStart = after.indexOf("\n") + 1;
  const bodyEnd = after.indexOf("\nEOF\n", bodyStart);
  expect(bodyEnd).toBeGreaterThan(bodyStart);
  return after.slice(bodyStart, bodyEnd);
}

describe("jfk-search-armor p803 + p900 repo sync", () => {
  const snapshot = readSnapshot();
  const libSh = readFileSync(LIB_SH_PATH, "utf8");
  const docs = readFileSync(DOCS_PATH, "utf8");

  it("records the live policy, project, and Dec 1 2026 apply time", () => {
    expect(snapshot.policy).toBe("jfk-search-armor");
    expect(snapshot.project).toBe("jfk-vault");
    expect(snapshot.appliedLiveAt).toBe("2026-12-01T10:06:00-06:00");
    expect(snapshot.ssrJa4Exclusions).toEqual([SSR_JA4_A, SSR_JA4_B]);
    expect(Object.keys(snapshot.rules).sort()).toEqual(["803", "900"]);
  });

  it("keeps p803 CEL, rate, and JA4 key verbatim", () => {
    const rule = snapshot.rules["803"];
    expect(rule.priority).toBe(803);
    expect(rule.action).toBe("throttle");
    expect(rule.rateLimit).toEqual({ count: 2, intervalSec: 60 });
    expect(rule.enforceOnKey).toBe("TLS_JA4_FINGERPRINT");
    expect(rule.exceedAction).toBe("deny(429)");
    expect(rule.expression).toBe(P803_EXPR);
    expect(heredocAfter(libSh, "P803_EXPR")).toBe(P803_EXPR);
    expect(docs).toContain(P803_EXPR);
  });

  it("changes only the p900 path regex and keeps 20/60s plus the two SSR JA4s", () => {
    const rule = snapshot.rules["900"];
    expect(rule.priority).toBe(900);
    expect(rule.action).toBe("throttle");
    expect(rule.rateLimit).toEqual({ count: 20, intervalSec: 60 });
    expect(rule.enforceOnKey).toBe("TLS_JA4_FINGERPRINT");
    expect(rule.exceedAction).toBe("deny(429)");
    expect(rule.pathRegex).toBe(P900_PATH_REGEX);
    expect(rule.expression).toBe(P900_EXPR);
    expect(heredocAfter(libSh, "P900_PATH_REGEX")).toBe(P900_PATH_REGEX);
    expect(heredocAfter(libSh, "P900_EXPR")).toBe(P900_EXPR);
    expect(rule.expression).toContain(`origin.tls_ja4_fingerprint != '${SSR_JA4_A}'`);
    expect(rule.expression).toContain(`origin.tls_ja4_fingerprint != '${SSR_JA4_B}'`);
    expect(docs).toContain(P900_PATH_REGEX);
    expect(docs).toContain(P900_EXPR);
  });

  it("does not throttle facebookexternalhit on p803 and does not invent extra priorities", () => {
    expect(snapshot.rules["803"].expression).toContain(
      "!request.headers['user-agent'].lower().contains('facebookexternalhit')",
    );
    expect(libSh).not.toMatch(/\bP1(00|000|001|010)_/);
    expect(docs).not.toMatch(/priority 100\b/);
  });

  it("prints dry-run updates and refuses --apply without running gcloud", () => {
    const dryRun = execFileSync("bash", [SYNC_SH_PATH, "--dry-run"], {
      encoding: "utf8",
    });
    expect(dryRun).toContain("gcloud compute security-policies rules update 803");
    expect(dryRun).toContain("gcloud compute security-policies rules update 900");
    expect(dryRun).toContain(P803_EXPR);
    expect(dryRun).toContain(P900_EXPR);
    expect(dryRun).toContain("--rate-limit-threshold-count=2");
    expect(dryRun).toContain("--rate-limit-threshold-count=20");
    expect(dryRun).toContain("--enforce-on-key-configs=tls-ja4-fingerprint");
    expect(dryRun).toContain("--exceed-action=deny-429");
    expect(dryRun).toContain("Dry-run only. Live rules already applied. Not running gcloud.");

    expect(() =>
      execFileSync("bash", [SYNC_SH_PATH, "--apply"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    ).toThrow(/Refusing --apply/);
  });

  it("is not wired into GitHub workflows", () => {
    const deploy = readFileSync(
      path.join(ROOT, ".github/workflows/deploy.yml"),
      "utf8",
    );
    const costMonitor = readFileSync(
      path.join(ROOT, ".github/workflows/cost-monitor.yml"),
      "utf8",
    );
    expect(deploy).not.toContain("scripts/armor");
    expect(costMonitor).not.toContain("scripts/armor");
  });
});
