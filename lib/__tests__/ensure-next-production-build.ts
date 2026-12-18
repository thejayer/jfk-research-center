/**
 * Serialize `next build` across Vitest workers that share `.next/`.
 *
 * `html-cache-control-http.test.ts` and `login-next-start-gate.test.ts`
 * both spawn a production server. Without a lock they race
 * `rmdir .next/export` (ENOTEMPTY) when Vitest runs files in parallel.
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LOCK_FILE = path.join(ROOT, ".next-build.lock");
const BUILD_ID = path.join(ROOT, ".next/BUILD_ID");
const MIDDLEWARE = path.join(ROOT, ".next/server/middleware.js");
const STANDALONE = path.join(ROOT, ".next/standalone/server.js");
const NEXT_BIN = path.join(ROOT, "node_modules/next/dist/bin/next");

const LOCK_STALE_MS = 10 * 60_000;
const LOCK_WAIT_MS = 8 * 60_000;

export function productionBuildLooksCurrent(): boolean {
  if (!existsSync(BUILD_ID) || !existsSync(MIDDLEWARE) || !existsSync(STANDALONE)) {
    return false;
  }
  const src = readFileSync(MIDDLEWARE, "utf8");
  return src.includes("x-jfk-login-access");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function tryAcquireLock(): boolean {
  try {
    writeFileSync(
      LOCK_FILE,
      JSON.stringify({ pid: process.pid, startedAt: Date.now() }),
      { flag: "wx" },
    );
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    return false;
  }
}

function readLockSnapshot(): string | null {
  try {
    return readFileSync(LOCK_FILE, "utf8");
  } catch {
    return null;
  }
}

function snapshotIsStale(snapshot: string): boolean {
  try {
    const parsed = JSON.parse(snapshot) as { pid?: unknown; startedAt?: unknown };
    if (typeof parsed.pid !== "number") return true;
    try {
      process.kill(parsed.pid, 0);
    } catch {
      return true;
    }
    if (typeof parsed.startedAt === "number") {
      return Date.now() - parsed.startedAt > LOCK_STALE_MS;
    }
    return Date.now() - statSync(LOCK_FILE).mtimeMs > LOCK_STALE_MS;
  } catch {
    return true;
  }
}

function stealLockIfUnchanged(snapshot: string): void {
  try {
    if (readFileSync(LOCK_FILE, "utf8") !== snapshot) return;
    rmSync(LOCK_FILE, { force: true });
  } catch {
    // Already gone or replaced.
  }
}

function releaseLock(): void {
  rmSync(LOCK_FILE, { force: true });
}

async function acquireLock(): Promise<void> {
  const deadline = Date.now() + LOCK_WAIT_MS;
  while (Date.now() < deadline) {
    if (tryAcquireLock()) return;
    const snapshot = readLockSnapshot();
    if (snapshot && snapshotIsStale(snapshot)) {
      stealLockIfUnchanged(snapshot);
      continue;
    }
    await sleep(150);
  }
  throw new Error(
    `timed out waiting for ${LOCK_FILE} (another next build is running)`,
  );
}

function runNextBuild(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [NEXT_BIN, "build"], {
      cwd: ROOT,
      env: {
        ...process.env,
        JFK_DATA_SOURCE: "mock",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`next build failed (${signal ?? `exit ${code}`})`));
    });
  });
}

export async function ensureMockProductionBuild(): Promise<void> {
  await acquireLock();
  try {
    if (productionBuildLooksCurrent()) return;
    await runNextBuild();
    if (!productionBuildLooksCurrent()) {
      throw new Error(
        "next build finished but .next/ is not a current production build",
      );
    }
  } finally {
    releaseLock();
  }
}
