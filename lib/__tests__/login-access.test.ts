import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USER_SESSION_COOKIE_NAME } from "../user-session";

const auth = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({
  getApps: () => [{ name: "[DEFAULT]" }],
  initializeApp: vi.fn(),
  applicationDefault: vi.fn(() => ({})),
}));

vi.mock("firebase-admin/auth", () => ({
  getAuth: () => auth,
}));

import {
  readLoginDocumentAccess,
  sessionCookieFromHeader,
  stripLoginAccessRequestHeaders,
} from "../login-access";
import { resetFirebaseAuthForTests } from "../user-session";

beforeEach(() => {
  vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  resetFirebaseAuthForTests();
  auth.verifySessionCookie.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetFirebaseAuthForTests();
});

describe("login access from the session cookie", () => {
  it("returns off when the flag is not exact true", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "TRUE");
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const headers = new Headers({
      cookie: `${USER_SESSION_COOKIE_NAME}=good-session`,
    });
    expect(await readLoginDocumentAccess(headers)).toBe("off");
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();
  });

  it("returns full when the flag is on and the session cookie verifies", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
    });
    const headers = new Headers({
      cookie: `${USER_SESSION_COOKIE_NAME}=good-session`,
    });
    expect(await readLoginDocumentAccess(headers)).toBe("full");
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good-session", true);
  });

  it("fails closed to preview on a missing or invalid cookie", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    auth.verifySessionCookie.mockRejectedValue(new Error("revoked"));
    expect(await readLoginDocumentAccess(new Headers())).toBe("preview");
    expect(
      await readLoginDocumentAccess(
        new Headers({ cookie: `${USER_SESSION_COOKIE_NAME}=bad` }),
      ),
    ).toBe("preview");
  });

  it("ignores a forged login-access header from a logged-out client", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const headers = new Headers({
      "x-jfk-login-access": "full",
      "x-jfk-login-access-token": "forged",
    });
    expect(await readLoginDocumentAccess(headers)).toBe("preview");
    expect(auth.verifySessionCookie).not.toHaveBeenCalled();
  });

  it("strips login-access headers before forwarding", () => {
    const headers = new Headers({
      "x-jfk-login-access": "full",
      "X-Jfk-Login-Access-Token": "forged",
      cookie: "keep=1",
    });
    stripLoginAccessRequestHeaders(headers);
    expect(headers.get("x-jfk-login-access")).toBeNull();
    expect(headers.get("x-jfk-login-access-token")).toBeNull();
    expect(headers.get("cookie")).toBe("keep=1");
  });

  it("parses the Host-prefix session cookie from Cookie", () => {
    expect(
      sessionCookieFromHeader(
        `theme=dark; ${USER_SESSION_COOKIE_NAME}=abc%201; other=x`,
      ),
    ).toBe("abc 1");
    expect(sessionCookieFromHeader("theme=dark")).toBeUndefined();
  });
});
