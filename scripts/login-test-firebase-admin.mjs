/**
 * Test-only firebase-admin stand-in for `next start` integration tests.
 *
 * Loaded exclusively via `scripts/login-test-hooks.mjs` (`node --import`).
 * Production `next start` / Cloud Run never pass that flag, so this module
 * cannot activate there. It is not imported by application source.
 */
export const LOGIN_PR2_TEST_SESSION_COOKIE = "login-pr2-test-session";

const testAuth = {
  async verifySessionCookie(cookie) {
    if (cookie === LOGIN_PR2_TEST_SESSION_COOKIE) {
      return {
        uid: "login-pr2-test-user",
        email: "login-pr2-test@example.com",
        email_verified: true,
      };
    }
    throw new Error("invalid session cookie");
  },
  async verifyIdToken() {
    throw new Error("login-test firebase-admin mock: verifyIdToken unused");
  },
  async createSessionCookie() {
    throw new Error("login-test firebase-admin mock: createSessionCookie unused");
  },
  async revokeRefreshTokens() {},
};

const defaultApp = { name: "[DEFAULT]" };

export function getApps() {
  return [defaultApp];
}

export function initializeApp() {
  return defaultApp;
}

export function applicationDefault() {
  return {};
}

export function getAuth() {
  return testAuth;
}

export default {
  getApps,
  initializeApp,
  applicationDefault,
  getAuth,
};
