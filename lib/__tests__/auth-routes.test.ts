import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import {
  LOGIN_PRIVATE_CACHE_CONTROL,
  LOGIN_VARY_COOKIE,
} from "../login-gate";
import { USER_SESSION_COOKIE_NAME, USER_SESSION_MAX_AGE_SEC } from "../user-session";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  deleteUser: vi.fn(),
}));

const toolkit = vi.hoisted(() => ({
  sendEmailSignInLink: vi.fn(),
  signInWithEmailLinkCode: vi.fn(),
  googleAuthorizationUrl: vi.fn(),
  exchangeGoogleAuthorizationCode: vi.fn(),
  signInWithGoogleIdToken: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

vi.mock("@/lib/identity-toolkit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/identity-toolkit")>();
  return { ...actual, ...toolkit };
});

vi.mock("@/lib/auth-rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-rate-limit")>();
  return {
    ...actual,
    padEmailLinkResponse: vi.fn().mockResolvedValue(undefined),
  };
});

import { POST as postSession } from "@/app/api/auth/session/route";
import { POST as postLogout } from "@/app/api/auth/logout/route";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as postEmailLink } from "@/app/api/auth/email-link/route";
import { POST as postEmailComplete } from "@/app/api/auth/email-link/complete/route";
import { GET as getGoogle } from "@/app/api/auth/google/route";
import { GET as getGoogleCallback } from "@/app/api/auth/google/callback/route";
import { GET as getStatus } from "@/app/api/auth/status/route";
import { POST as postAccount } from "@/app/api/auth/account/route";
import { GET as getAccountPage } from "@/app/account/route";
import { resetAuthRateLimitForTests } from "../auth-rate-limit";
import {
  OAUTH_NEXT_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
} from "../auth-request";
import { EMAIL_LINK_BINDING_COOKIE_NAME } from "../email-link-binding";
import { AuthConfigError } from "../auth-config";
import { IdentityToolkitError } from "../identity-toolkit";
import { resetFirebaseAuthForTests } from "../user-session";

function jsonRequest(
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
    method: init.method ?? "POST",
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

function sameOrigin(headers: Record<string, string> = {}) {
  return {
    origin: "https://jfk.local",
    "sec-fetch-site": "same-origin",
    ...headers,
  };
}

function setCookieHeader(res: Response): string {
  return res.headers.get("set-cookie") ?? "";
}

beforeEach(() => {
  resetFirebaseAuthForTests();
  auth.verifyIdToken.mockReset();
  auth.createSessionCookie.mockReset();
  auth.verifySessionCookie.mockReset();
  auth.revokeRefreshTokens.mockReset();
  auth.deleteUser.mockReset();
  resetAuthRateLimitForTests();
  for (const fn of Object.values(toolkit)) fn.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetFirebaseAuthForTests();
});

describe("auth routes with the login gate off", () => {
  const cases: Array<{
    name: string;
    call: () => Promise<Response>;
  }> = [
    {
      name: "POST /api/auth/session",
      call: () =>
        postSession(
          jsonRequest("https://jfk.local/api/auth/session", {
            body: { idToken: "tok" },
            headers: sameOrigin(),
          }),
        ),
    },
    {
      name: "POST /api/auth/logout",
      call: () =>
        postLogout(
          jsonRequest("https://jfk.local/api/auth/logout", {
            headers: sameOrigin(),
          }),
        ),
    },
    {
      name: "GET /api/auth/me",
      call: () =>
        getMe(jsonRequest("https://jfk.local/api/auth/me", { method: "GET" })),
    },
    {
      name: "POST /api/auth/email-link",
      call: () =>
        postEmailLink(
          jsonRequest("https://jfk.local/api/auth/email-link", {
            body: { email: "a@example.com" },
            headers: sameOrigin(),
          }),
        ),
    },
    {
      name: "POST /api/auth/email-link/complete",
      call: () =>
        postEmailComplete(
          jsonRequest("https://jfk.local/api/auth/email-link/complete", {
            body: { email: "a@example.com", oobCode: "code" },
            headers: sameOrigin(),
          }),
        ),
    },
    {
      name: "GET /api/auth/google",
      call: () =>
        getGoogle(
          jsonRequest("https://jfk.local/api/auth/google", { method: "GET" }),
        ),
    },
    {
      name: "GET /api/auth/google/callback",
      call: () =>
        getGoogleCallback(
          jsonRequest("https://jfk.local/api/auth/google/callback?code=x&state=y", {
            method: "GET",
          }),
        ),
    },
    {
      name: "GET /api/auth/status",
      call: () =>
        getStatus(
          jsonRequest("https://jfk.local/api/auth/status", { method: "GET" }),
        ),
    },
    {
      name: "POST /api/auth/account",
      call: () =>
        postAccount(
          jsonRequest("https://jfk.local/api/auth/account", {
            body: { confirm: "delete" },
            headers: sameOrigin(),
          }),
        ),
    },
    {
      name: "GET /account",
      call: () =>
        getAccountPage(
          jsonRequest("https://jfk.local/account", { method: "GET" }),
        ),
    },
  ];

  for (const row of cases) {
    it(`${row.name} returns 404 no-store`, async () => {
      vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "false");
      const res = await row.call();
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      await expect(res.json()).resolves.toMatchObject({
        feature: "login",
        status: "disabled",
      });
      expect(auth.createSessionCookie).not.toHaveBeenCalled();
      expect(toolkit.sendEmailSignInLink).not.toHaveBeenCalled();
    });
  }
});

describe("auth routes with the login gate on", () => {
  beforeEach(() => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  });

  it("rejects CSRF on session mint", async () => {
    const res = await postSession(
      jsonRequest("https://jfk.local/api/auth/session", {
        body: { idToken: "tok" },
        headers: { origin: "https://attacker.example" },
      }),
    );
    expect(res.status).toBe(403);
    expect(auth.createSessionCookie).not.toHaveBeenCalled();
  });

  it("rejects an ID token whose auth_time is older than 5 minutes", async () => {
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000) - 6 * 60,
    });
    const res = await postSession(
      jsonRequest("https://jfk.local/api/auth/session", {
        body: { idToken: "tok" },
        headers: sameOrigin(),
      }),
    );
    expect(res.status).toBe(401);
    expect(auth.createSessionCookie).not.toHaveBeenCalled();
  });

  it("sets a 14-day Host-prefix session cookie", async () => {
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    auth.createSessionCookie.mockResolvedValue("cookie-value");

    const res = await postSession(
      jsonRequest("https://jfk.local/api/auth/session", {
        body: { idToken: "tok" },
        headers: sameOrigin(),
      }),
    );
    expect(res.status).toBe(200);
    const setCookie = setCookieHeader(res);
    expect(setCookie).toContain(`${USER_SESSION_COOKIE_NAME}=cookie-value`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Path=\//);
    expect(setCookie).toContain(`Max-Age=${USER_SESSION_MAX_AGE_SEC}`);
    expect(setCookie).not.toMatch(/Domain=/i);
  });

  it("returns 401 from /me when the cookie is missing or invalid", async () => {
    auth.verifySessionCookie.mockRejectedValue(new Error("nope"));
    const missing = await getMe(
      jsonRequest("https://jfk.local/api/auth/me", { method: "GET" }),
    );
    expect(missing.status).toBe(401);
    expect(missing.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);

    const bad = await getMe(
      jsonRequest("https://jfk.local/api/auth/me", {
        method: "GET",
        cookies: { [USER_SESSION_COOKIE_NAME]: "tampered" },
      }),
    );
    expect(bad.status).toBe(401);
    expect(bad.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("returns the signed-in profile from /me", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const res = await getMe(
      jsonRequest("https://jfk.local/api/auth/me", {
        method: "GET",
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LOGIN_PRIVATE_CACHE_CONTROL);
    expect(res.headers.get("vary")).toBe(LOGIN_VARY_COOKIE);
    await expect(res.json()).resolves.toEqual({
      uid: "user-1",
      email: "a@example.com",
      emailVerified: true,
    });
  });

  it("clears the session cookie on logout", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const res = await postLogout(
      jsonRequest("https://jfk.local/api/auth/logout", {
        headers: sameOrigin(),
        cookies: { [USER_SESSION_COOKIE_NAME]: "good" },
      }),
    );
    expect(res.status).toBe(200);
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith("user-1");
    expect(setCookieHeader(res)).toMatch(new RegExp(`${USER_SESSION_COOKIE_NAME}=;`));
    expect(setCookieHeader(res)).toMatch(new RegExp(`${EMAIL_LINK_BINDING_COOKIE_NAME}=;`));
    expect(setCookieHeader(res)).toMatch(/Max-Age=0/);
  });

  it.each(["A@Example.com", "archive-helper@agentmail.to"])(
    "sends a verification link without enumerating accounts for %s", async (email) => {
    toolkit.sendEmailSignInLink.mockResolvedValue(undefined);
    const res = await postEmailLink(
      jsonRequest("https://jfk.local/api/auth/email-link", {
        body: { email, next: "/account" },
        headers: sameOrigin(),
      }),
    );
    expect(res.status).toBe(200);
    expect(toolkit.sendEmailSignInLink).toHaveBeenCalledWith(
      email.toLowerCase(),
      expect.stringContaining("/login/complete"),
    );
    const continueUrl = toolkit.sendEmailSignInLink.mock.calls[0]?.[1] as string;
    expect(continueUrl).not.toMatch(/[?&]email=/);
    expect(setCookieHeader(res)).toContain(`${EMAIL_LINK_BINDING_COOKIE_NAME}=`);
  });

  it("returns 401 no-store when the email-link is invalid, expired, or used", async () => {
    toolkit.signInWithEmailLinkCode.mockRejectedValue(
      new IdentityToolkitError("INVALID_OOB_CODE"),
    );
    const res = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "a@example.com", oobCode: "used-code" },
        headers: sameOrigin(),
      }),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    await expect(res.json()).resolves.toEqual({ error: "sign-in failed" });
  });

  it("returns 401 no-store for EXPIRED_OOB_CODE and INVALID_EMAIL", async () => {
    for (const code of ["EXPIRED_OOB_CODE", "INVALID_EMAIL"] as const) {
      toolkit.signInWithEmailLinkCode.mockRejectedValue(
        new IdentityToolkitError(code),
      );
      const res = await postEmailComplete(
        jsonRequest("https://jfk.local/api/auth/email-link/complete", {
          body: { email: "a@example.com", oobCode: "code" },
          headers: sameOrigin(),
        }),
      );
      expect(res.status, code).toBe(401);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      await expect(res.json()).resolves.toEqual({ error: "sign-in failed" });
    }
  });

  it("returns 503 no-store when Identity Toolkit is down or unreachable", async () => {
    for (const error of [
      new IdentityToolkitError("network"),
      new IdentityToolkitError("http_5xx"),
      new IdentityToolkitError("INTERNAL"),
      new IdentityToolkitError("provider"),
      new AuthConfigError("JFK_FIREBASE_WEB_API_KEY is not set"),
      new Error("unexpected"),
    ]) {
      toolkit.signInWithEmailLinkCode.mockRejectedValue(error);
      const res = await postEmailComplete(
        jsonRequest("https://jfk.local/api/auth/email-link/complete", {
          body: { email: "a@example.com", oobCode: "code" },
          headers: sameOrigin(),
        }),
      );
      expect(res.status, String(error)).toBe(503);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      await expect(res.json()).resolves.toEqual({
        error: "sign-in is unavailable",
      });
    }
  });

  it("pins Google callback login Location to authPublicOrigin, not Host", async () => {
    const res = await getGoogleCallback(
      jsonRequest(
        "http://localhost:4401/api/auth/google/callback?error=access_denied",
        {
          method: "GET",
          headers: {
            host: "evil.example",
            "x-forwarded-host": "evil.example",
            "x-forwarded-proto": "http",
          },
        },
      ),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/login?error=google",
    );
  });

  it("pins Google callback success Location to authPublicOrigin, not the request origin", async () => {
    const state = "oauth-state-value";
    toolkit.exchangeGoogleAuthorizationCode.mockResolvedValue("google-id-token");
    toolkit.signInWithGoogleIdToken.mockResolvedValue({
      idToken: "firebase-id-token",
      localId: "user-1",
      email: "a@example.com",
      emailVerified: true,
      isNewUser: false,
    });
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    auth.createSessionCookie.mockResolvedValue("cookie-value");

    const res = await getGoogleCallback(
      jsonRequest(
        "http://localhost:4401/api/auth/google/callback?code=ok&state=" + state,
        {
          method: "GET",
          headers: {
            host: "evil.example",
            "x-forwarded-host": "evil.example",
            "x-forwarded-proto": "http",
          },
          cookies: {
            [OAUTH_STATE_COOKIE_NAME]: state,
            [OAUTH_NEXT_COOKIE_NAME]: "/search",
          },
        },
      ),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(res.headers.get("location")).toBe(
      "https://researchjfk.ai/search",
    );
  });
});
