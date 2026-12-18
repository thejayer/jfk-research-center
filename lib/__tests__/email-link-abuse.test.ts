import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AuthConfigError } from "../auth-config";
import { IdentityToolkitError } from "../identity-toolkit";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";
import { EMAIL_LINK_IP_LIMIT } from "../auth-rate-limit";
import {
  createEmailLinkPrefill,
  EMAIL_LINK_BINDING_COOKIE_NAME,
  serializeEmailLinkPrefill,
} from "../email-link-binding";

const toolkit = vi.hoisted(() => ({
  sendEmailSignInLink: vi.fn(),
  signInWithEmailLinkCode: vi.fn(),
}));

const pad = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => ({
    verifyIdToken: vi.fn(),
    createSessionCookie: vi.fn(),
    verifySessionCookie: vi.fn(),
    revokeRefreshTokens: vi.fn(),
    deleteUser: vi.fn(),
  }),
}));

vi.mock("@/lib/identity-toolkit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/identity-toolkit")>();
  return { ...actual, ...toolkit };
});

vi.mock("@/lib/auth-rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-rate-limit")>();
  return {
    ...actual,
    padEmailLinkResponse: pad,
  };
});

import { POST as postEmailLink } from "@/app/api/auth/email-link/route";
import { POST as postEmailComplete } from "@/app/api/auth/email-link/complete/route";
import { resetAuthRateLimitForTests } from "../auth-rate-limit";

function jsonRequest(
  url: string,
  init: {
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {},
) {
  const headers = new Headers({
    host: "jfk.local",
    origin: "https://jfk.local",
    "sec-fetch-site": "same-origin",
    "content-type": "application/json",
    ...init.headers,
  });
  const req = new NextRequest(url, {
    method: "POST",
    headers,
    body: JSON.stringify(init.body ?? {}),
  });
  if (init.cookies) {
    for (const [name, value] of Object.entries(init.cookies)) {
      req.cookies.set(name, value);
    }
  }
  return req;
}

async function emailLinkSnapshot(email: string, ip = "10.0.0.1") {
  const res = await postEmailLink(
    jsonRequest("https://jfk.local/api/auth/email-link", {
      body: { email },
      headers: { "x-forwarded-for": `${ip}, 203.0.113.1` },
    }),
  );
  return {
    status: res.status,
    cache: res.headers.get("cache-control"),
    body: await res.json(),
    hasBindingCookie: (res.headers.get("set-cookie") ?? "").includes(
      `${EMAIL_LINK_BINDING_COOKIE_NAME}=`,
    ),
  };
}

beforeEach(() => {
  vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
  vi.stubEnv("JFK_TRUSTED_PROXY_HOPS", "1");
  resetAuthRateLimitForTests();
  toolkit.sendEmailSignInLink.mockReset();
  toolkit.signInWithEmailLinkCode.mockReset();
  pad.mockClear();
  toolkit.sendEmailSignInLink.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetAuthRateLimitForTests();
});

describe("email-link abuse controls", () => {
  it("returns the same 200 for sent, denylisted, and per-email throttled addresses", async () => {
    const sent = await emailLinkSnapshot("person@example.com");
    expect(toolkit.sendEmailSignInLink).toHaveBeenCalledTimes(1);

    const denylisted = await emailLinkSnapshot("throwaway@mailinator.com");
    expect(toolkit.sendEmailSignInLink).toHaveBeenCalledTimes(1);

    await emailLinkSnapshot("same@example.com", "10.0.0.2");
    await emailLinkSnapshot("same@example.com", "10.0.0.3");
    await emailLinkSnapshot("same@example.com", "10.0.0.4");
    toolkit.sendEmailSignInLink.mockClear();
    const throttled = await emailLinkSnapshot("same@example.com", "10.0.0.5");
    expect(toolkit.sendEmailSignInLink).not.toHaveBeenCalled();

    expect(sent).toEqual({
      status: 200,
      cache: NO_STORE_CACHE_CONTROL,
      body: { ok: true },
      hasBindingCookie: true,
    });
    expect(denylisted).toEqual(sent);
    expect(throttled).toEqual(sent);
    expect(pad).toHaveBeenCalled();
  });

  it("returns 429 for the per-IP limit only", async () => {
    for (let i = 0; i < EMAIL_LINK_IP_LIMIT; i += 1) {
      const res = await emailLinkSnapshot(`user${i}@example.com`, "8.8.8.8");
      expect(res.status).toBe(200);
    }
    const limited = await postEmailLink(
      jsonRequest("https://jfk.local/api/auth/email-link", {
        body: { email: "another@example.com" },
        headers: { "x-forwarded-for": "8.8.8.8, 203.0.113.1" },
      }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    expect(limited.headers.get("retry-after")).toMatch(/^\d+$/);
    await expect(limited.json()).resolves.toEqual({
      error: "too many requests",
    });
    expect(limited.headers.get("set-cookie")).toBeNull();
  });

  it("treats a stale prefill cookie as a hint, not a 401", async () => {
    toolkit.signInWithEmailLinkCode.mockRejectedValue(
      new IdentityToolkitError("INVALID_OOB_CODE"),
    );
    const other = serializeEmailLinkPrefill(
      createEmailLinkPrefill("attacker@example.com"),
    );
    const mismatch = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "victim@example.com", oobCode: "code" },
        cookies: { [EMAIL_LINK_BINDING_COOKIE_NAME]: other },
      }),
    );
    expect(mismatch.status).toBe(401);
    expect(toolkit.signInWithEmailLinkCode).toHaveBeenCalledWith(
      "victim@example.com",
      "code",
    );

    toolkit.signInWithEmailLinkCode.mockClear();
    toolkit.signInWithEmailLinkCode.mockRejectedValue(
      new IdentityToolkitError("INVALID_OOB_CODE"),
    );
    const missing = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "victim@example.com", oobCode: "code" },
      }),
    );
    expect(missing.status).toBe(401);
    expect(toolkit.signInWithEmailLinkCode).toHaveBeenCalled();
  });

  it("does not put the email on continueUrl and logs send failures at ERROR", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    toolkit.sendEmailSignInLink.mockRejectedValue(new Error("provider down"));
    const res = await emailLinkSnapshot("person@example.com", "10.0.0.9");
    expect(res.status).toBe(200);
    expect(toolkit.sendEmailSignInLink).toHaveBeenCalledWith(
      "person@example.com",
      expect.not.stringContaining("email="),
    );
    const continueUrl = toolkit.sendEmailSignInLink.mock.calls[0]?.[1] as string;
    expect(continueUrl).toContain("/login/complete");
    expect(continueUrl).not.toMatch(/[?&]email=/);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("auth_email_link_send_failed"),
    );
    const logged = String(errorSpy.mock.calls[0]?.[0]);
    expect(logged).toContain('"severity":"ERROR"');
    expect(logged).toContain('"reason":"provider"');
    expect(logged).not.toContain("person@example.com");
    expect(logged).not.toContain("provider down");
    errorSpy.mockRestore();
  });

  it("logs config as the send-failed reason when auth is not configured", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    toolkit.sendEmailSignInLink.mockRejectedValue(
      new AuthConfigError("JFK_FIREBASE_WEB_API_KEY is not set"),
    );
    const res = await emailLinkSnapshot("person@example.com", "10.0.0.8");
    expect(res.status).toBe(200);
    const logged = String(errorSpy.mock.calls[0]?.[0]);
    expect(logged).toContain('"event":"auth_email_link_send_failed"');
    expect(logged).toContain('"reason":"config"');
    expect(logged).not.toContain("person@example.com");
    expect(logged).not.toContain("JFK_FIREBASE_WEB_API_KEY");
    errorSpy.mockRestore();
  });
});

describe("email-link complete: malformed, expired, reused, mismatched", () => {
  it("returns 400 for a malformed complete body and does not call the provider", async () => {
    const missing = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "a@example.com" },
      }),
    );
    expect(missing.status).toBe(400);
    expect(missing.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    await expect(missing.json()).resolves.toEqual({
      error: "invalid sign-in link",
    });

    const garbage = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "not-an-email", oobCode: "   " },
      }),
    );
    expect(garbage.status).toBe(400);
    expect(toolkit.signInWithEmailLinkCode).not.toHaveBeenCalled();
  });

  it("returns 401 for expired, reused, and mismatched links", async () => {
    const cases = [
      ["EXPIRED_OOB_CODE", "expired"],
      ["INVALID_OOB_CODE", "reused"],
      ["INVALID_EMAIL", "mismatched"],
    ] as const;
    for (const [code] of cases) {
      toolkit.signInWithEmailLinkCode.mockRejectedValue(
        new IdentityToolkitError(code),
      );
      const res = await postEmailComplete(
        jsonRequest("https://jfk.local/api/auth/email-link/complete", {
          body: { email: "victim@example.com", oobCode: "code" },
        }),
      );
      expect(res.status, code).toBe(401);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      await expect(res.json()).resolves.toEqual({ error: "sign-in failed" });
    }
  });

  it("logs auth_email_link_complete_failed on 401 and 503 with no PII", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    toolkit.signInWithEmailLinkCode.mockRejectedValue(
      new IdentityToolkitError("INVALID_OOB_CODE"),
    );
    const expired = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "secret.person@example.com", oobCode: "oob-SECRET" },
      }),
    );
    expect(expired.status).toBe(401);
    const logged401 = String(errorSpy.mock.calls.at(-1)?.[0]);
    expect(logged401).toContain('"event":"auth_email_link_complete_failed"');
    expect(logged401).toContain('"status":401');
    expect(logged401).toContain('"reason":"INVALID_OOB_CODE"');
    expect(logged401).not.toContain("secret.person@example.com");
    expect(logged401).not.toContain("oob-SECRET");

    errorSpy.mockClear();
    toolkit.signInWithEmailLinkCode.mockRejectedValue(
      new IdentityToolkitError("network"),
    );
    const down = await postEmailComplete(
      jsonRequest("https://jfk.local/api/auth/email-link/complete", {
        body: { email: "secret.person@example.com", oobCode: "oob-SECRET" },
      }),
    );
    expect(down.status).toBe(503);
    const logged503 = String(errorSpy.mock.calls.at(-1)?.[0]);
    expect(logged503).toContain('"event":"auth_email_link_complete_failed"');
    expect(logged503).toContain('"status":503');
    expect(logged503).toContain('"reason":"network"');
    expect(logged503).not.toContain("secret.person@example.com");
    expect(logged503).not.toContain("oob-SECRET");
    errorSpy.mockRestore();
  });

  it("tells the complete form to retry shortly on 503, not to request a new link", () => {
    const src = readFileSync(
      new URL("../../components/auth/email-link-complete-form.tsx", import.meta.url),
      "utf8",
    );
    expect(src).toContain("res.status === 503");
    expect(src).toContain(
      "Sign-in is temporarily unavailable. Please try again in a moment.",
    );
    expect(src).toContain("Request a new link");
  });
});

