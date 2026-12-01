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

  it("returns HTTP 404 and no-store for a missing topic, including a warm request", async () => {
    const cold = await fetchHtml("/topic/definitely-not-a-topic");
    const warm = await fetchHtml("/topic/definitely-not-a-topic");
    expect(cold.status).toBe(404);
    expect(warm.status).toBe(404);
    expect(cold.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(warm.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(cold.body).toContain("not in the archive");
  }, 60_000);

  it("keeps a warm missing-document 404 at 404 with no-store", async () => {
    const pathname = "/document/warm-404-not-a-real-id";
    const cold = await fetchHtml(pathname);
    const warm = await fetchHtml(pathname);
    expect(cold.status).toBe(404);
    expect(warm.status).toBe(404);
    expect(cold.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(warm.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
  }, 60_000);

  it("keeps degraded entity HTML at 200 with no-store", async () => {
    const response = await fetchHtml(`/entity/${MOCK_DEGRADED_ENTITY_SLUG}`);
    expect(response.status).toBe(200);
    expect(response.cacheControl).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
  }, 60_000);

  it("sends the public CDN header on a complete topic page", async () => {
    const response = await fetchHtml("/topic/warren-commission");
    expect(response.status).toBe(200);
    expect(response.cacheControl).toBe(PUBLIC_HTML_CACHE_CONTROL);
  }, 60_000);

  it("keeps search and admin HTML uncacheable", async () => {
    const search = await fetchHtml("/search?q=oswald");
    const admin = await fetchHtml("/admin/login");
    expect(search.status).toBe(200);
    expect(admin.status).toBe(200);
    expect(search.cacheControl).toMatch(/no-store/);
    expect(admin.cacheControl).toMatch(/no-store|no-cache|private/i);
  }, 60_000);

  it("emits a self canonical and page-specific OG tags on public catalog pages", async () => {
    const home = await fetchHtml("/");
    const document = await fetchHtml("/document/wc-report-1964");
    const entity = await fetchHtml("/entity/oswald");
    const topic = await fetchHtml("/topic/warren-commission");

    expect(canonical(home.body)?.replace(/\/$/, "")).toBe("https://researchjfk.ai");
    expect(metaProperty(home.body, "og:url")?.replace(/\/$/, "")).toBe(
      "https://researchjfk.ai",
    );
    expect(metaProperty(document.body, "og:url")).toBe(
      "https://researchjfk.ai/document/wc-report-1964",
    );
    expect(canonical(document.body)).toBe(
      "https://researchjfk.ai/document/wc-report-1964",
    );
    expect(metaProperty(document.body, "og:title")).toMatch(/Warren Commission/i);
    expect(metaProperty(entity.body, "og:title")).toMatch(/Lee Harvey Oswald/);
    expect(canonical(entity.body)).toBe("https://researchjfk.ai/entity/oswald");
    expect(canonical(topic.body)).toBe(
      "https://researchjfk.ai/topic/warren-commission",
    );
    expect(metaProperty(topic.body, "og:title")).toMatch(/Warren Commission/i);
    expect(jsonLdTypes(document.body)).toEqual(
      expect.arrayContaining(["ScholarlyArticle", "BreadcrumbList", "WebSite"]),
    );
    expect(jsonLdTypes(entity.body)).toEqual(
      expect.arrayContaining(["Person", "BreadcrumbList", "WebSite"]),
    );
  }, 60_000);

  it("keeps search and admin noindex without a homepage canonical", async () => {
    const search = await fetchHtml("/search?q=oswald");
    const admin = await fetchHtml("/admin/login");
    expect(robots(search.body)).toMatch(/noindex/);
    expect(robots(admin.body)).toMatch(/noindex/);
    expect(canonical(search.body)).not.toBe("https://researchjfk.ai");
    expect(canonical(admin.body)).not.toBe("https://researchjfk.ai");
    expect(titleOf(admin.body)).toMatch(/^Admin\b/);
  }, 60_000);

  it("gives 404s a Page not found title, noindex, archive h1, and no homepage canonical", async () => {
    const missingPath = await fetchHtml("/arc11-missing-page-20261201");
    const missingDocument = await fetchHtml("/document/ARC11-NOT-A-REAL-ID");
    for (const response of [missingPath, missingDocument]) {
      expect(response.status).toBe(404);
      expect(titleOf(response.body)).toMatch(/Page not found · JFK Research Center/);
      expect(robots(response.body)).toMatch(/noindex/);
      expect(canonical(response.body)).not.toBe("https://researchjfk.ai");
      expect(response.body).toContain("The page you requested is not in the archive.");
    }
    expect(h1(missingPath.body)).toBe(
      "The page you requested is not in the archive.",
    );
    expect(h1(missingDocument.body)).toBe(
      "The page you requested is not in the archive.",
    );
  }, 60_000);
});

function titleOf(html: string): string {
  return decode(html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
}

function canonical(html: string): string | null {
  return (
    html.match(
      /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i,
    )?.[1] ??
    html.match(
      /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i,
    )?.[1] ??
    null
  );
}

function metaProperty(html: string, property: string): string | null {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    html.match(
      new RegExp(
        `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
        "i",
      ),
    )?.[1] ??
    html.match(
      new RegExp(
        `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`,
        "i",
      ),
    )?.[1] ??
    null
  );
}

function robots(html: string): string {
  return metaProperty(html, "robots") ?? "";
}

function h1(html: string): string {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  const match = main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return decode(
    match?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() ?? "",
  );
}

function jsonLdTypes(html: string): string[] {
  const types: string[] = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    try {
      const parsed = JSON.parse(match[1] ?? "") as { "@type"?: string | string[] };
      const value = parsed["@type"];
      if (Array.isArray(value)) types.push(...value);
      else if (typeof value === "string") types.push(value);
    } catch {
      // Ignore non-JSON script bodies.
    }
  }
  return types;
}

function decode(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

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
