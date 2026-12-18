import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ACCOUNT_DELETE_CONFIRM } from "../account-delete";
import { LEGAL_DRAFT_NOTICE } from "../legal-pages";
import { LOGIN_DISABLED_BODY } from "../login-gate";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import { EMAIL_LINK_BINDING_COOKIE_NAME } from "../email-link-binding";
import { USER_SESSION_COOKIE_NAME } from "../user-session";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

import { POST as postAccount } from "@/app/api/auth/account/route";
import { GET as getStatus } from "@/app/api/auth/status/route";
import { GET as getAccount } from "@/app/account/route";
import { GET as getPrivacy } from "@/app/privacy/route";
import { GET as getTerms } from "@/app/terms/route";
import { resetFirebaseAuthForTests } from "../user-session";

function request(
  url: string,
  init: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {},
) {
  const headers = new Headers({
    host: "jfk.local",
    ...init.headers,
  });
  if (init.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  const req = new NextRequest(url, {
    method: init.method ?? "GET",
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (init.cookies) {
    for (const [name, value] of Object.entries(init.cookies)) {
      req.cookies.set(name, value);
    }
  }
  return req;
}

function sameOrigin() {
  return {
    origin: "https://jfk.local",
    "sec-fetch-site": "same-origin",
  };
}

beforeEach(() => {
  resetFirebaseAuthForTests();
  auth.verifySessionCookie.mockReset();
  auth.deleteUser.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetFirebaseAuthForTests();
});

describe("account and legal routes with the gate off", () => {
  it("404s GET /account /privacy /terms and /api/auth/status", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "false");
    for (const [name, call] of [
      [
        "/account",
        () => getAccount(request("https://jfk.local/account")),
      ],
      [
        "/privacy",
        () => getPrivacy(request("https://jfk.local/privacy")),
      ],
      ["/terms", () => getTerms(request("https://jfk.local/terms"))],
      [
        "/api/auth/status",
        () => getStatus(request("https://jfk.local/api/auth/status")),
      ],
    ] as const) {
      const res = await call();
      expect(res.status, name).toBe(404);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      await expect(res.json()).resolves.toEqual(LOGIN_DISABLED_BODY);
    }
  });
});

describe("account and legal routes with the gate on", () => {
  beforeEach(() => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  });

  it("redirects unauthenticated /account to login", async () => {
    auth.verifySessionCookie.mockRejectedValue(new Error("missing"));
    const res = await getAccount(
      request("http://localhost:4401/account", {
        headers: {
          host: "evil.example",
          "x-forwarded-host": "evil.example",
          "x-forwarded-proto": "http",
        },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?next=%2Faccount",
    );
  });

  it("redirects authenticated /account to the UI", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    const res = await getAccount(
      request("https://jfk.local/account", {
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/account/ui",
    );
  });

  it("307s /privacy and /terms to their UI pages", async () => {
    const privacy = await getPrivacy(request("https://jfk.local/privacy"));
    const terms = await getTerms(request("https://jfk.local/terms"));
    expect(privacy.status).toBe(307);
    expect(privacy.headers.get("location")).toContain("/privacy/ui");
    expect(terms.status).toBe(307);
    expect(terms.headers.get("location")).toContain("/terms/ui");
  });

  it("returns enabled from /api/auth/status without Firebase", async () => {
    const res = await getStatus(request("https://jfk.local/api/auth/status"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ enabled: true });
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();
  });

  it("rejects account deletion without CSRF", async () => {
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: ACCOUNT_DELETE_CONFIRM },
        headers: { origin: "https://attacker.example" },
      }),
    );
    expect(res.status).toBe(403);
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });

  it("rejects account deletion without confirmation", async () => {
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: "nope" },
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(400);
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });

  it("rejects account deletion when the session is stale", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000) - 10 * 60,
    });
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: ACCOUNT_DELETE_CONFIRM },
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({ error: "reauthenticate" });
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });

  it("rejects account deletion when the session is revoked", async () => {
    auth.verifySessionCookie.mockRejectedValue(new Error("revoked"));
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: ACCOUNT_DELETE_CONFIRM },
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "revoked" },
      }),
    );
    expect(res.status).toBe(401);
    expect(auth.deleteUser).not.toHaveBeenCalled();
  });

  it("deletes the Firebase user and clears the cookie", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    auth.deleteUser.mockResolvedValue(undefined);
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: ACCOUNT_DELETE_CONFIRM },
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(200);
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good", true);
    expect(auth.deleteUser).toHaveBeenCalledWith("user-1");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(new RegExp(`${USER_SESSION_COOKIE_NAME}=;`));
    expect(setCookie).toMatch(new RegExp(`${EMAIL_LINK_BINDING_COOKIE_NAME}=;`));
    expect(setCookie).toMatch(/Max-Age=0/);
  });

  it("treats auth/user-not-found as a successful delete and still clears cookies", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    auth.deleteUser.mockRejectedValue(
      Object.assign(new Error("no user"), { code: "auth/user-not-found" }),
    );
    const res = await postAccount(
      request("https://jfk.local/api/auth/account", {
        method: "POST",
        body: { confirm: ACCOUNT_DELETE_CONFIRM },
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(200);
    expect(auth.deleteUser).toHaveBeenCalledWith("user-1");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(new RegExp(`${USER_SESSION_COOKIE_NAME}=;`));
    expect(setCookie).toMatch(new RegExp(`${EMAIL_LINK_BINDING_COOKIE_NAME}=;`));
  });
});

describe("legal draft copy", () => {
  it("marks privacy and terms as draft pending approval", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    expect(LEGAL_DRAFT_NOTICE).toBe("Draft, pending approval");
    for (const file of ["app/privacy/ui/page.tsx", "app/terms/ui/page.tsx"]) {
      const src = readFileSync(join(process.cwd(), file), "utf8");
      expect(src).toContain("Draft, pending approval");
      expect(src).toContain("LEGAL_DRAFT_NOTICE");
    }
  });
});
