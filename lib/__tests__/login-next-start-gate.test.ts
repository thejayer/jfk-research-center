/**
 * Production `next start` integration for the login document gate.
 *
 * Spawns `node --import ./scripts/login-test-hooks.mjs next start` with
 * JFK_LOGIN_GATE_ENABLED=true. The import hook mocks firebase-admin
 * so one test cookie verifies; it cannot activate in production because
 * Cloud Run never passes that --import. No env-var session backdoor.
 *
 * CI runs this via `npm test` (shares a lock-guarded `next build` with
 * html-cache-control-http). Manual:
 *   npx vitest run lib/__tests__/login-next-start-gate.test.ts
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { USER_SESSION_COOKIE_NAME } from "../user-session";
import { ensureMockProductionBuild } from "./ensure-next-production-build";

const ROOT = process.cwd();
const DOC_ID = "wc-report-1964";
const TEST_SESSION = "login-pr2-test-session";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const FORGED_ACCESS = {
  "x-jfk-login-access": "full",
  "x-jfk-login-access-token": "forged-token",
};

const nextBin = fileURLToPath(
  new URL("../../node_modules/next/dist/bin/next", import.meta.url),
);
const hooksFile = path.join(ROOT, "scripts/login-test-hooks.mjs");

let child: ChildProcess | undefined;
let origin = "";
const childLogs: string[] = [];

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("no port"));
        return;
      }
      const port = address.port;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForReady(url: string, proc: ChildProcess, ms: number) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < ms) {
    if (proc.exitCode != null) {
      throw new Error(
        `next start exited ${proc.exitCode}: ${childLogs.slice(-20).join("")}`,
      );
    }
    try {
      const res = await fetch(url, {
        headers: { "user-agent": BROWSER_UA },
        redirect: "manual",
      });
      if (res.status > 0) return;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`next start not ready: ${last}\n${childLogs.slice(-40).join("")}`);
}

async function request(
  pathname: string,
  init: {
    cookie?: string;
    headers?: Record<string, string>;
    accept?: string;
    method?: string;
    body?: unknown;
  } = {},
) {
  const headers = new Headers({
    "user-agent": BROWSER_UA,
    accept: init.accept ?? "application/json",
    ...init.headers,
  });
  if (init.cookie) headers.set("cookie", init.cookie);
  const method = init.method ?? "GET";
  return fetch(`${origin}${pathname}`, {
    method,
    headers,
    redirect: "manual",
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

function sessionCookieHeader() {
  return `${USER_SESSION_COOKIE_NAME}=${TEST_SESSION}`;
}

function varyTokens(header: string | null): string[] {
  return (header ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
}

/** Next.js 15 `next start` App Router Vary tokens (order is not load-bearing). */
const NEXT_PRODUCTION_ROUTER_VARY_TOKENS = [
  "rsc",
  "next-router-state-tree",
  "next-router-prefetch",
  "next-router-segment-prefetch",
] as const;

describe("login gate against next start (production build)", { timeout: 45_000 }, () => {
  beforeAll(async () => {
    await ensureMockProductionBuild();

    const port = await freePort();
    origin = `http://127.0.0.1:${port}`;
    child = spawn(
      process.execPath,
      ["--import", hooksFile, nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          NODE_ENV: "production",
          PORT: String(port),
          JFK_LOGIN_GATE_ENABLED: "true",
          JFK_FIREBASE_PROJECT_ID: "jfk-vault",
          JFK_FIREBASE_WEB_API_KEY: "",
          JFK_GOOGLE_OAUTH_CLIENT_ID: "",
          JFK_GOOGLE_OAUTH_CLIENT_SECRET: "",
          JFK_DATA_SOURCE: "mock",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const collect = (buf: Buffer) => {
      const text = buf.toString("utf8");
      childLogs.push(text);
      if (childLogs.length > 80) childLogs.shift();
    };
    child.stdout?.on("data", collect);
    child.stderr?.on("data", collect);
    await waitForReady(`${origin}/`, child, 60_000);
  }, 300_000);

  afterAll(() => {
    if (!child || child.exitCode != null) return;
    child.kill("SIGTERM");
  });

  it("redirects logged-out gated HTML with a Host-independent Location", async () => {
    const res = await request("/search?q=oswald", { accept: "text/html" });
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const location = res.headers.get("location") ?? "";
    expect(location).toMatch(/\/login\?next=/);
    expect(location).not.toMatch(/[\r\n]/);
    expect(location.startsWith("http://127.0.0.1")).toBe(false);
    expect(location.startsWith("https://researchjfk.ai/")).toBe(true);
  });

  it("pins logged-out /account 307 Location to authPublicOrigin", async () => {
    const res = await request("/account", {
      accept: "text/html",
      headers: {
        host: "evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "http",
      },
    });
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?next=%2Faccount",
    );
  });

  it("pins Google callback 302 Location to authPublicOrigin", async () => {
    const res = await request("/api/auth/google/callback?error=access_denied", {
      headers: {
        host: "evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "http",
      },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?error=google",
    );
  });

  it("returns 401 no-store for an unusable email-link complete", async () => {
    const res = await request("/api/auth/email-link/complete", {
      method: "POST",
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: { email: "throwaway@mailinator.com", oobCode: "used-code" },
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
    await expect(res.json()).resolves.toEqual({ error: "sign-in failed" });
  });

  it("returns 503 no-store when email-link complete cannot reach the provider", async () => {
    const res = await request("/api/auth/email-link/complete", {
      method: "POST",
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: { email: "person@example.com", oobCode: "code" },
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    await expect(res.json()).resolves.toEqual({
      error: "sign-in is unavailable",
    });
  });

  it("gives a logged-out client the document preview and 401s OCR", async () => {
    const json = await request(`/api/document/${DOC_ID}`);
    expect(json.status).toBe(200);
    const body = (await json.json()) as {
      document: { ocrPages?: unknown[]; thumbnailUrl?: string | null };
      mentions: unknown[];
    };
    expect(body.document.ocrPages).toBeUndefined();
    expect(body.document.thumbnailUrl).toBeNull();
    expect(body.mentions).toEqual([]);

    const html = await request(`/document/${DOC_ID}`, { accept: "text/html" });
    expect(html.status).toBe(200);
    const page = await html.text();
    expect(page).toContain("Public preview");
    expect(page).toContain("Sign in to read the full record");
    expect(page).toContain("OCR excerpt");
    expect(page).not.toMatch(/id="(?:mention-)?chunk-\d+"/);
    expect(page).not.toContain("Entity anchors on this loaded page");

    const ocr = await request(`/api/document/${DOC_ID}/ocr`);
    expect(ocr.status).toBe(401);
    await expect(ocr.json()).resolves.toMatchObject({
      error: "authentication required",
    });
  });

  it("ignores a forged login-access header from a logged-out client", async () => {
    const json = await request(`/api/document/${DOC_ID}`, {
      headers: FORGED_ACCESS,
    });
    expect(json.status).toBe(200);
    const body = (await json.json()) as {
      document: { ocrPages?: unknown[]; thumbnailUrl?: string | null };
    };
    expect(body.document.ocrPages).toBeUndefined();
    expect(body.document.thumbnailUrl).toBeNull();

    const html = await request(`/document/${DOC_ID}`, {
      accept: "text/html",
      headers: FORGED_ACCESS,
    });
    expect(html.status).toBe(200);
    expect(await html.text()).toContain("Public preview");

    const ocr = await request(`/api/document/${DOC_ID}/ocr`, {
      headers: FORGED_ACCESS,
    });
    expect(ocr.status).toBe(401);
  });

  it("returns private, no-store and Vary: Cookie from signed-in GET /api/auth/me", async () => {
    const missing = await request("/api/auth/me");
    expect(missing.status).toBe(401);
    expect(missing.headers.get("cache-control")).toBe("no-store");
    // 401 uses noStoreJson (plain no-store, no Cookie). Next still emits
    // router Vary tokens; do not require Cookie membership on this path.
    expect(new Set(varyTokens(missing.headers.get("vary")))).toEqual(
      new Set(NEXT_PRODUCTION_ROUTER_VARY_TOKENS),
    );

    const res = await request("/api/auth/me", { cookie: sessionCookieHeader() });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(new Set(varyTokens(res.headers.get("vary")))).toEqual(
      new Set(["cookie", ...NEXT_PRODUCTION_ROUTER_VARY_TOKENS]),
    );
    await expect(res.json()).resolves.toMatchObject({
      uid: expect.any(String),
      emailVerified: true,
    });
  });

  it("returns full mentions, OCR reader, and OCR API for a mocked valid session", async () => {
    const cookie = sessionCookieHeader();
    const json = await request(`/api/document/${DOC_ID}`, { cookie });
    expect(json.status).toBe(200);
    const body = (await json.json()) as {
      document: { ocrExcerpt?: string | null };
      mentions: unknown[];
    };
    expect(body.mentions.length).toBeGreaterThan(0);
    expect(body.document.ocrExcerpt).toMatch(/Oswald/i);

    const html = await request(`/document/${DOC_ID}`, {
      accept: "text/html",
      cookie,
    });
    expect(html.status).toBe(200);
    const page = await html.text();
    expect(page).not.toContain("Public preview");
    expect(page).toContain("OCR reader");
    expect(page).toContain('id="chunk-1"');
    expect(page).toContain("p. 21");
    expect(page).toMatch(/Oswald/);

    const ocr = await request(`/api/document/${DOC_ID}/ocr`, { cookie });
    expect(ocr.status).toBe(200);
    const ocrBody = (await ocr.json()) as { page?: { text?: string } };
    expect(ocrBody.page?.text).toMatch(/Oswald/i);
  });
});
