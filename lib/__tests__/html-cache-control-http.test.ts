import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PRIVATE_NO_STORE_CACHE_CONTROL,
  PUBLIC_HTML_CACHE_CONTROL,
} from "../html-cache-control";
import { MOCK_DEGRADED_ENTITY_SLUG } from "../mock-data";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const ROOT = process.cwd();
const NEXT_BIN = path.join(ROOT, "node_modules/next/dist/bin/next");
const STANDALONE_DIR = path.join(ROOT, ".next/standalone");
const STANDALONE_SERVER = path.join(STANDALONE_DIR, "server.js");

let server: ChildProcess | undefined;
let baseUrl = "";

describe("production HTML Cache-Control and status", () => {
  beforeAll(async () => {
    await ensureMockProductionBuild();
    prepareStandaloneStatic();
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [STANDALONE_SERVER], {
      cwd: STANDALONE_DIR,
      env: {
        ...process.env,
        JFK_DATA_SOURCE: "mock",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(port),
        HOSTNAME: "127.0.0.1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let readyOutput = "";
    server.stdout?.on("data", (chunk) => {
      const text = String(chunk);
      readyOutput += text;
      process.stdout.write(text);
    });
    server.stderr?.on("data", (chunk) => process.stderr.write(chunk));
    await waitForReady(server, () => readyOutput);
  }, 300_000);

  afterAll(async () => {
    await stopServer(server);
  });

  it("sends the public CDN header on a complete entity page, including a warm request", async () => {
    const cold = await fetchHtml("/entity/oswald");
    const warm = await fetchHtml("/entity/oswald");
    expect(cold.status).toBe(200);
    expect(cold.cacheControl).toBe(PUBLIC_HTML_CACHE_CONTROL);
    expect(warm.status).toBe(200);
    expect(warm.cacheControl).toBe(PUBLIC_HTML_CACHE_CONTROL);
    expect(cold.body).toContain("Lee Harvey Oswald");
  }, 60_000);

  it("sends the public CDN header on a complete document page", async () => {
    const response = await fetchHtml("/document/wc-report-1964");
    expect(response.status).toBe(200);
    expect(response.cacheControl).toBe(PUBLIC_HTML_CACHE_CONTROL);
    expect(response.body).toMatch(/Warren|Report|NAID/i);
  }, 60_000);

  it("returns HTTP 404 and no-store for a missing document", async () => {
    const response = await fetchHtml("/document/definitely-not-a-document-id");
    expect(response.status).toBe(404);
    expect(response.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(response.body).toContain("not in the archive");
  }, 60_000);

  it("returns HTTP 404 and no-store for a missing entity", async () => {
    const response = await fetchHtml("/entity/definitely-not-an-entity");
    expect(response.status).toBe(404);
    expect(response.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(response.body).toContain("not in the archive");
  }, 60_000);

  it("keeps degraded entity HTML at 200 with no-store", async () => {
    const response = await fetchHtml(`/entity/${MOCK_DEGRADED_ENTITY_SLUG}`);
    expect(response.status).toBe(200);
    expect(response.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
  }, 60_000);
});

async function fetchHtml(pathname: string): Promise<{
  status: number;
  cacheControl: string | null;
  body: string;
}> {
  const response = await fetch(`${baseUrl}${pathname}`, {
    headers: { "user-agent": BROWSER_UA },
    redirect: "manual",
  });
  const body = await response.text();
  return {
    status: response.status,
    cacheControl: response.headers.get("cache-control"),
    body,
  };
}

async function ensureMockProductionBuild(): Promise<void> {
  await runCommand(process.execPath, [NEXT_BIN, "build"], {
    JFK_DATA_SOURCE: "mock",
    NEXT_TELEMETRY_DISABLED: "1",
  });
}

function prepareStandaloneStatic(): void {
  const staticSrc = path.join(ROOT, ".next/static");
  const staticDest = path.join(STANDALONE_DIR, ".next/static");
  if (existsSync(staticSrc)) {
    mkdirSync(path.dirname(staticDest), { recursive: true });
    cpSync(staticSrc, staticDest, { recursive: true });
  }
  const publicSrc = path.join(ROOT, "public");
  const publicDest = path.join(STANDALONE_DIR, "public");
  if (existsSync(publicSrc)) {
    cpSync(publicSrc, publicDest, { recursive: true });
  }
  if (!existsSync(STANDALONE_SERVER)) {
    throw new Error(`standalone server missing at ${STANDALONE_SERVER}`);
  }
}

function runCommand(
  command: string,
  args: string[],
  extraEnv: Record<string, string>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: ROOT,
      env: { ...process.env, ...extraEnv },
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(
        new Error(
          `${command} ${args.join(" ")} failed (${signal ?? `exit ${code}`})`,
        ),
      );
    });
  });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (!address || typeof address === "string") {
        probe.close();
        reject(new Error("could not allocate a TCP port"));
        return;
      }
      const { port } = address;
      probe.close((error) => {
        if (error) reject(error);
        else resolve(port);
      });
    });
  });
}

async function waitForReady(
  child: ChildProcess,
  readOutput: () => string,
): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) {
      throw new Error(`standalone server exited with code ${child.exitCode}`);
    }
    if (/Ready in /i.test(readOutput())) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Timed out waiting for standalone server Ready");
}

async function stopServer(child: ChildProcess | undefined): Promise<void> {
  if (!child || child.exitCode != null) return;
  child.kill("SIGTERM");
  await Promise.race([
    new Promise<void>((resolve) => child.once("exit", () => resolve())),
    new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
  ]);
  if (child.exitCode == null) child.kill("SIGKILL");
}
