import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

import {
  deleteFirebaseUser,
  mintSessionCookie,
  readUserSession,
  resetFirebaseAuthForTests,
  USER_SESSION_COOKIE_NAME,
  USER_SESSION_MAX_AGE_SEC,
} from "../user-session";

beforeEach(() => {
  vi.stubEnv("JFK_FIREBASE_PROJECT_ID", "jfk-vault");
  resetFirebaseAuthForTests();
  auth.verifyIdToken.mockReset();
  auth.createSessionCookie.mockReset();
  auth.verifySessionCookie.mockReset();
  auth.revokeRefreshTokens.mockReset();
  auth.deleteUser.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetFirebaseAuthForTests();
});

describe("user session cookies", () => {
  it("mints a 14-day __Host-jfk_session cookie after verifying the ID token", async () => {
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    auth.createSessionCookie.mockResolvedValue("session-cookie-value");

    const cookie = await mintSessionCookie("id-token");

    expect(cookie).toEqual({
      name: USER_SESSION_COOKIE_NAME,
      value: "session-cookie-value",
      maxAge: USER_SESSION_MAX_AGE_SEC,
      uid: "user-1",
    });
    expect(USER_SESSION_COOKIE_NAME).toBe("__Host-jfk_session");
    expect(USER_SESSION_MAX_AGE_SEC).toBe(14 * 24 * 60 * 60);
    expect(auth.verifyIdToken).toHaveBeenCalledWith("id-token", true);
    expect(auth.createSessionCookie).toHaveBeenCalledWith("id-token", {
      expiresIn: USER_SESSION_MAX_AGE_SEC * 1000,
    });
  });

  it("refuses to mint a cookie when the email is not verified", async () => {
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: false,
      auth_time: Math.floor(Date.now() / 1000),
    });
    await expect(mintSessionCookie("id-token")).rejects.toThrow(
      "email is not verified",
    );
    expect(auth.createSessionCookie).not.toHaveBeenCalled();
  });

  it("verifies cookies with a revocation check and fails closed", async () => {
    auth.verifySessionCookie.mockResolvedValue({
      uid: "user-1",
      email: "a@example.com",
      email_verified: true,
      auth_time: 1_700_000_000,
    });
    await expect(readUserSession("good")).resolves.toEqual({
      uid: "user-1",
      email: "a@example.com",
      emailVerified: true,
      authTime: 1_700_000_000,
    });
    expect(auth.verifySessionCookie).toHaveBeenCalledWith("good", true);

    auth.verifySessionCookie.mockRejectedValue(new Error("bad signature"));
    await expect(readUserSession("tampered")).resolves.toBeNull();
    await expect(readUserSession(undefined)).resolves.toBeNull();
  });

  it("treats deleting an already-deleted user as success", async () => {
    auth.deleteUser.mockRejectedValue(
      Object.assign(new Error("gone"), { code: "auth/user-not-found" }),
    );
    await expect(deleteFirebaseUser("uid-1")).resolves.toBeUndefined();
    auth.deleteUser.mockRejectedValue(
      Object.assign(new Error("gone"), {
        errorInfo: { code: "auth/user-not-found" },
      }),
    );
    await expect(deleteFirebaseUser("uid-1")).resolves.toBeUndefined();
    auth.deleteUser.mockRejectedValue(new Error("quota"));
    await expect(deleteFirebaseUser("uid-1")).rejects.toThrow("quota");
  });

  it("refuses to mint a cookie when auth_time is older than 5 minutes", async () => {
    auth.verifyIdToken.mockResolvedValue({
      uid: "user-1",
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000) - 6 * 60,
    });
    await expect(mintSessionCookie("id-token")).rejects.toThrow(
      "auth_time is too old",
    );
    expect(auth.createSessionCookie).not.toHaveBeenCalled();
  });
});
