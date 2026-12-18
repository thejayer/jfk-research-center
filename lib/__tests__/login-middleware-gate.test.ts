import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOGIN_DISABLED_BODY } from "../login-gate";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import { USER_SESSION_COOKIE_NAME } from "../user-session";

const searchBotVerify = vi.hoisted(() => ({
  verifyDeclaredSearchBot: vi.fn(async () => false),
}));

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));

vi.mock("@/lib/search-bot-verify", () => searchBotVerify);

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

import {
  middleware,
  resetCostRateLimitBucketsForTests,
} from "../../middleware";
import { resetFirebaseAuthForTests } from "../user-session";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const GPTBOT_UA =
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot";
const GOOGLEBOT_UA =
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const AUTH_HTTP_METHODS = [
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
] as const;

const FLAG_OFF_VALUES = [
  undefined,
  "",
  "TRUE",
  "1",
  "true ",
  "false",
] as const;

const SIX_UI_PAGES = [
  "/login/ui",
  "/signup/ui",
  "/login/complete/ui",
  "/account/ui",
  "/privacy/ui",
  "/terms/ui",
] as const;

const UI_PATHS = [
  ...SIX_UI_PAGES,
  "/login/ui/",
  "/signup/ui/",
  "/login/complete/ui/",
  "/account/ui/",
  "/privacy/ui/",
  "/terms/ui/",
  "/login/ui/x",
  "/signup/ui/nested",
  "/login/complete/ui/x",
  "/account/ui/x",
  "/privacy/ui/nested",
  "/terms/ui/x",
] as const;

type Snapshot = {
  status: number;
  cacheControl: string | null;
  location: string | null;
  costControl: string | null;
  robots: string | null;
  setCookie: string | null;
  vary: string | null;
};

function mockRequest(
  url: string,
  init: {
    headers?: Record<string, string>;
    method?: string;
    cookies?: Record<string, string>;
  } = {},
) {
  const nextUrl = new URL(url) as URL & { clone: () => URL };
  nextUrl.clone = () => {
    const copy = new URL(nextUrl.toString()) as URL & { clone: () => URL };
    copy.clone = nextUrl.clone;
    return copy;
  };
  const headerStore = new Headers(init.headers);
  const cookies = init.cookies ?? {};
  return {
    url,
    method: init.method,
    nextUrl,
    headers: headerStore,
    cookies: {
      get: (name?: { name?: string } | string) => {
        const key = typeof name === "string" ? name : name?.name;
        if (!key) return undefined;
        const value = cookies[key];
        return value ? { name: key, value } : undefined;
      },
    },
  } as never;
}

async function snapshot(
  url: string,
  init: Parameters<typeof mockRequest>[1] = {},
): Promise<Snapshot> {
  const res = await middleware(mockRequest(url, init));
  return {
    status: res.status,
    cacheControl: res.headers.get("cache-control"),
    location: res.headers.get("location"),
    costControl: res.headers.get("x-jfk-cost-control"),
    robots: res.headers.get("x-robots-tag"),
    setCookie: res.headers.get("set-cookie"),
    vary: res.headers.get("vary"),
  };
}

beforeEach(() => {
  vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  resetFirebaseAuthForTests();
  auth.verifySessionCookie.mockReset();
  searchBotVerify.verifyDeclaredSearchBot.mockReset();
  searchBotVerify.verifyDeclaredSearchBot.mockResolvedValue(false);
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetCostRateLimitBucketsForTests();
  resetFirebaseAuthForTests();
});

describe("flag-off /ui method matrix", () => {
  it("lets GET/HEAD through so the page can render Next's HTML 404", async () => {
    for (const flag of FLAG_OFF_VALUES) {
      vi.unstubAllEnvs();
      if (flag !== undefined) vi.stubEnv("JFK_LOGIN_GATE_ENABLED", flag);
      for (const path of UI_PATHS) {
        for (const method of ["GET", "HEAD"] as const) {
          const res = await middleware(
            mockRequest(`https://jfk.local${path}`, {
              method,
              headers: { "user-agent": BROWSER_UA },
            }),
          );
          expect(res.status, `${flag} ${method} ${path}`).toBe(200);
          expect(res.headers.get("set-cookie")).toBeNull();
        }
      }
    }
  });

  it("returns 404 with Cache-Control no-store for every method including OPTIONS on all six /ui pages", async () => {
    const middlewareMethods = AUTH_HTTP_METHODS.filter(
      (method) => method !== "GET" && method !== "HEAD",
    );
    expect(middlewareMethods).toContain("OPTIONS");
    for (const flag of FLAG_OFF_VALUES) {
      vi.unstubAllEnvs();
      if (flag !== undefined) vi.stubEnv("JFK_LOGIN_GATE_ENABLED", flag);
      for (const path of SIX_UI_PAGES) {
        for (const method of middlewareMethods) {
          const res = await middleware(
            mockRequest(`https://jfk.local${path}`, {
              method,
              headers: { "user-agent": BROWSER_UA },
            }),
          );
          expect(res.status, `${flag} ${method} ${path}`).toBe(404);
          expect(res.headers.get("cache-control"), `${flag} ${method} ${path}`).toBe(
            NO_STORE_CACHE_CONTROL,
          );
          expect(res.headers.get("cache-control")).toContain("no-store");
          expect(res.headers.get("set-cookie")).toBeNull();
          await expect(res.json()).resolves.toEqual(LOGIN_DISABLED_BODY);
        }
      }
    }
  });

  it("returns 404 no-store JSON for non-GET methods on nested /ui paths", async () => {
    const mutating = AUTH_HTTP_METHODS.filter(
      (method) => method !== "GET" && method !== "HEAD",
    );
    for (const flag of FLAG_OFF_VALUES) {
      vi.unstubAllEnvs();
      if (flag !== undefined) vi.stubEnv("JFK_LOGIN_GATE_ENABLED", flag);
      for (const path of UI_PATHS) {
        for (const method of mutating) {
          const res = await middleware(
            mockRequest(`https://jfk.local${path}`, {
              method,
              headers: { "user-agent": BROWSER_UA },
            }),
          );
          expect(res.status, `${flag} ${method} ${path}`).toBe(404);
          expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
          expect(res.headers.get("set-cookie")).toBeNull();
          await expect(res.json()).resolves.toEqual(LOGIN_DISABLED_BODY);
        }
      }
    }
  });
});

describe("flag-off response parity", () => {
  const matrix: Array<{ url: string; headers?: Record<string, string>; method?: string }> = [
    { url: "https://jfk.local/" },
    { url: "https://jfk.local/about" },
    { url: "https://jfk.local/search?q=oswald", headers: { "user-agent": BROWSER_UA } },
    { url: "https://jfk.local/api/search?q=oswald", headers: { "user-agent": BROWSER_UA } },
    {
      url: "https://jfk.local/document/wc-report-1964",
      headers: { "user-agent": BROWSER_UA },
    },
    {
      url: "https://jfk.local/api/document/wc-report-1964",
      headers: { "user-agent": BROWSER_UA },
    },
    { url: "https://jfk.local/compare", headers: { "user-agent": BROWSER_UA } },
    { url: "https://jfk.local/graph", headers: { "user-agent": BROWSER_UA } },
    { url: "https://jfk.local/api/graph", headers: { "user-agent": BROWSER_UA } },
    { url: "https://jfk.local/entity/oswald", headers: { "user-agent": BROWSER_UA } },
    { url: "https://jfk.local/api/v1/openapi.json" },
    {
      url: "https://jfk.local/api/v1/documents",
      headers: { "user-agent": BROWSER_UA },
    },
    { url: "https://jfk.local/robots.txt" },
    { url: "https://jfk.local/login" },
    { url: "https://jfk.local/admin/login" },
    {
      url: "https://jfk.local/api/search?q=warren",
      headers: { "user-agent": GPTBOT_UA },
    },
    {
      url: "https://jfk.local/about",
      method: "OPTIONS",
    },
    {
      url: "https://jfk.local/document/wc-report-1964",
      headers: { "user-agent": BROWSER_UA, accept: "text/html" },
      method: "GET",
    },
  ];

  it("is byte-identical across off-flag values for representative paths", async () => {
    const runs: Snapshot[][] = [];
    for (const flag of FLAG_OFF_VALUES) {
      vi.unstubAllEnvs();
      if (flag !== undefined) vi.stubEnv("JFK_LOGIN_GATE_ENABLED", flag);
      vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
      const row: Snapshot[] = [];
      for (const item of matrix) {
        row.push(
          await snapshot(item.url, {
            headers: item.headers,
            method: item.method,
          }),
        );
      }
      runs.push(row);
    }
    const baseline = JSON.stringify(runs[0]);
    for (let i = 1; i < runs.length; i += 1) {
      expect(JSON.stringify(runs[i]), `flag=${String(FLAG_OFF_VALUES[i])}`).toBe(
        baseline,
      );
    }
    expect(runs[0][0].status).toBe(200);
    expect(runs[0][0].cacheControl).toBeNull();
    const crawler = runs[0][matrix.findIndex((item) => item.headers?.["user-agent"] === GPTBOT_UA)];
    expect(crawler.status).toBe(403);
    expect(crawler.cacheControl).toBe("no-store");
  });

  it("does not change pass-through cache headers on home, entity, or document HTML", async () => {
    const home = await snapshot("https://jfk.local/", {
      headers: { "user-agent": BROWSER_UA },
    });
    const entity = await snapshot("https://jfk.local/entity/oswald", {
      headers: { "user-agent": BROWSER_UA },
    });
    const document = await snapshot(
      "https://jfk.local/document/wc-report-1964",
      { headers: { "user-agent": BROWSER_UA } },
    );
    expect(home.cacheControl).toBeNull();
    // JFK archival HTML already defaults to private, no-store in middleware
    // (the page later publishes a public header on a complete 200).
    expect(entity.cacheControl).toBe("private, no-store");
    expect(document.cacheControl).toBe("private, no-store");
    expect(document.vary).toBeNull();
  });
});

describe("flag-on login gate", () => {
  beforeEach(() => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  });

  it("redirects logged-out HTML on search/compare/graph with no-store", async () => {
    for (const path of ["/search?q=oswald", "/compare", "/graph"]) {
      const res = await snapshot(`https://jfk.local${path}`, {
        headers: { "user-agent": BROWSER_UA },
      });
      expect(res.status).toBe(302);
      expect(res.cacheControl).toBe("no-store");
      expect(res.location?.startsWith("https://researchjfk.ai/login?next=")).toBe(
        true,
      );
      expect(res.location).not.toMatch(/[\r\n]/);
      expect(res.setCookie).toBeNull();
    }
  });

  it("returns 401 JSON no-store for gated APIs", async () => {
    for (const path of [
      "/api/search?q=oswald",
      "/api/compare",
      "/api/graph",
    ]) {
      const res = await middleware(
        mockRequest(`https://jfk.local${path}`, {
          headers: { "user-agent": BROWSER_UA },
        }),
      );
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      await expect(res.json()).resolves.toMatchObject({
        error: "authentication required",
        status: "unauthenticated",
      });
    }
  });

  it("lets logged-out users keep the document HTML/JSON preview path", async () => {
    const html = await snapshot("https://jfk.local/document/wc-report-1964", {
      headers: { "user-agent": BROWSER_UA },
    });
    const json = await snapshot(
      "https://jfk.local/api/document/wc-report-1964",
      { headers: { "user-agent": BROWSER_UA } },
    );
    expect(html.status).toBe(200);
    expect(html.location).toBeNull();
    expect(html.cacheControl).toBe("private, no-store");
    expect(html.vary).toMatch(/Cookie/i);
    expect(json.status).toBe(200);
    expect(json.cacheControl).toBe("private, no-store");
    expect(json.vary).toMatch(/Cookie/i);
  });

  it("does not login-gate public, v1, or auth paths", async () => {
    const home = await snapshot("https://jfk.local/", {
      headers: { "user-agent": BROWSER_UA },
    });
    const entity = await snapshot("https://jfk.local/entity/oswald", {
      headers: { "user-agent": BROWSER_UA },
    });
    const v1 = await snapshot("https://jfk.local/api/v1/openapi.json");
    const login = await snapshot("https://jfk.local/login/ui", {
      headers: { "user-agent": BROWSER_UA },
    });
    const me = await snapshot("https://jfk.local/api/auth/me");
    expect(home.status).toBe(200);
    expect(home.cacheControl).toBeNull();
    expect(entity.status).toBe(200);
    expect(v1.status).toBe(200);
    expect(login.status).toBe(200);
    expect(me.status).toBe(200);
  });

  it("gives Googlebot the same logged-out preview and redirects", async () => {
    searchBotVerify.verifyDeclaredSearchBot.mockResolvedValue(true);
    const botSearch = await snapshot("https://jfk.local/search?q=oswald", {
      headers: { "user-agent": GOOGLEBOT_UA },
    });
    const humanSearch = await snapshot("https://jfk.local/search?q=oswald", {
      headers: { "user-agent": BROWSER_UA },
    });
    expect(botSearch).toEqual(humanSearch);
    expect(botSearch.status).toBe(302);

    const botDoc = await snapshot("https://jfk.local/document/wc-report-1964", {
      headers: { "user-agent": GOOGLEBOT_UA },
    });
    const humanDoc = await snapshot("https://jfk.local/document/wc-report-1964", {
      headers: { "user-agent": BROWSER_UA },
    });
    expect(botDoc.status).toBe(humanDoc.status);
    expect(botDoc.cacheControl).toBe(humanDoc.cacheControl);
    expect(botDoc.location).toBe(humanDoc.location);
    expect(botDoc.status).toBe(200);
  });

  it("keeps crawler 403s and throttles ahead of the login redirect", async () => {
    const blocked = await snapshot("https://jfk.local/search?q=oswald", {
      headers: { "user-agent": GPTBOT_UA },
    });
    expect(blocked.status).toBe(403);
    expect(blocked.costControl).toBe("known-crawler");
    expect(blocked.cacheControl).toBe("no-store");

    vi.stubEnv("JFK_COST_RATE_LIMIT_MAX_REQUESTS", "1");
    vi.stubEnv("JFK_COST_RATE_LIMIT_WINDOW_SECONDS", "60");
    const first = await snapshot("https://jfk.local/api/search?q=one", {
      headers: { "user-agent": BROWSER_UA, "x-forwarded-for": "203.0.113.9" },
    });
    const second = await snapshot("https://jfk.local/api/search?q=two", {
      headers: { "user-agent": BROWSER_UA, "x-forwarded-for": "203.0.113.9" },
    });
    expect(first.status).toBe(401);
    expect(second.status).toBe(429);
    expect(second.cacheControl).toBe("no-store");
  });

  it("lets a valid session through gated HTML and APIs", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const cookies = { [USER_SESSION_COOKIE_NAME]: "good-session" };
    const search = await snapshot("https://jfk.local/search?q=oswald", {
      headers: { "user-agent": BROWSER_UA },
      cookies,
    });
    const api = await snapshot("https://jfk.local/api/search?q=oswald", {
      headers: { "user-agent": BROWSER_UA },
      cookies,
    });
    expect(search.status).toBe(200);
    expect(search.location).toBeNull();
    expect(search.cacheControl).toBe("private, no-store");
    expect(search.vary).toMatch(/Cookie/i);
    expect(api.status).toBe(200);
    expect(api.cacheControl).toBe("private, no-store");
    expect(api.vary).toMatch(/Cookie/i);
    const compare = await snapshot("https://jfk.local/api/compare", {
      headers: { "user-agent": BROWSER_UA },
      cookies,
    });
    expect(compare.status).toBe(200);
    expect(compare.cacheControl).toBe("private, no-store");
    expect(compare.vary).toMatch(/Cookie/i);
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good-session", true);
  });

  it("does not verify the session on document HTML, JSON, or OCR", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const cookies = { [USER_SESSION_COOKIE_NAME]: "good-session" };
    const html = await snapshot("https://jfk.local/document/wc-report-1964", {
      headers: { "user-agent": BROWSER_UA },
      cookies,
    });
    const json = await snapshot(
      "https://jfk.local/api/document/wc-report-1964",
      { headers: { "user-agent": BROWSER_UA }, cookies },
    );
    const ocr = await snapshot(
      "https://jfk.local/api/document/wc-report-1964/ocr",
      { headers: { "user-agent": BROWSER_UA }, cookies },
    );
    expect(html.status).toBe(200);
    expect(json.status).toBe(200);
    expect(ocr.status).toBe(200);
    expect(ocr.cacheControl).toBe("private, no-store");
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();
  });

  it("fails closed when session verification throws", async () => {
    auth.verifySessionCookie.mockRejectedValue(new Error("revoked"));
    const res = await snapshot("https://jfk.local/search", {
      headers: { "user-agent": BROWSER_UA },
      cookies: { [USER_SESSION_COOKIE_NAME]: "bad" },
    });
    expect(res.status).toBe(302);
    expect(res.location?.startsWith("https://researchjfk.ai/login?next=")).toBe(
      true,
    );
  });

  it("does not verify a session cookie on public pages", async () => {
    await snapshot("https://jfk.local/", {
      headers: { "user-agent": BROWSER_UA },
      cookies: { [USER_SESSION_COOKIE_NAME]: "good-session" },
    });
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();
  });
});
