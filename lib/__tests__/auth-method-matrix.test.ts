import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  AUTH_HTTP_METHODS,
  LOGIN_DISABLED_BODY,
  type AuthHttpMethod,
} from "../login-gate";
import { NO_STORE_CACHE_CONTROL } from "../html-cache-control";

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
  return {
    ...actual,
    sendEmailSignInLink: vi.fn(),
    signInWithEmailLinkCode: vi.fn(),
    googleAuthorizationUrl: vi.fn(),
    exchangeGoogleAuthorizationCode: vi.fn(),
    signInWithGoogleIdToken: vi.fn(),
  };
});

import * as sessionRoute from "@/app/api/auth/session/route";
import * as logoutRoute from "@/app/api/auth/logout/route";
import * as meRoute from "@/app/api/auth/me/route";
import * as emailLinkRoute from "@/app/api/auth/email-link/route";
import * as emailCompleteRoute from "@/app/api/auth/email-link/complete/route";
import * as googleRoute from "@/app/api/auth/google/route";
import * as googleCallbackRoute from "@/app/api/auth/google/callback/route";
import * as loginPageRoute from "@/app/login/route";
import * as signupPageRoute from "@/app/signup/route";
import * as loginCompletePageRoute from "@/app/login/complete/route";
import * as accountPageRoute from "@/app/account/route";
import * as privacyPageRoute from "@/app/privacy/route";
import * as termsPageRoute from "@/app/terms/route";
import * as statusRoute from "@/app/api/auth/status/route";
import * as accountApiRoute from "@/app/api/auth/account/route";

type RouteModule = Record<AuthHttpMethod, (req: NextRequest) => Promise<Response> | Response>;

const ROUTES: Array<{
  name: string;
  url: string;
  supported: ReadonlyArray<"GET" | "POST">;
  mod: RouteModule;
}> = [
  {
    name: "POST /api/auth/session",
    url: "https://jfk.local/api/auth/session",
    supported: ["POST"],
    mod: sessionRoute,
  },
  {
    name: "POST /api/auth/logout",
    url: "https://jfk.local/api/auth/logout",
    supported: ["POST"],
    mod: logoutRoute,
  },
  {
    name: "GET /api/auth/me",
    url: "https://jfk.local/api/auth/me",
    supported: ["GET"],
    mod: meRoute,
  },
  {
    name: "POST /api/auth/email-link",
    url: "https://jfk.local/api/auth/email-link",
    supported: ["POST"],
    mod: emailLinkRoute,
  },
  {
    name: "POST /api/auth/email-link/complete",
    url: "https://jfk.local/api/auth/email-link/complete",
    supported: ["POST"],
    mod: emailCompleteRoute,
  },
  {
    name: "GET /api/auth/google",
    url: "https://jfk.local/api/auth/google",
    supported: ["GET"],
    mod: googleRoute,
  },
  {
    name: "GET /api/auth/google/callback",
    url: "https://jfk.local/api/auth/google/callback",
    supported: ["GET"],
    mod: googleCallbackRoute,
  },
  {
    name: "GET /login",
    url: "https://jfk.local/login",
    supported: ["GET"],
    mod: loginPageRoute,
  },
  {
    name: "GET /signup",
    url: "https://jfk.local/signup",
    supported: ["GET"],
    mod: signupPageRoute,
  },
  {
    name: "GET /login/complete",
    url: "https://jfk.local/login/complete",
    supported: ["GET"],
    mod: loginCompletePageRoute,
  },
  {
    name: "GET /account",
    url: "https://jfk.local/account",
    supported: ["GET"],
    mod: accountPageRoute,
  },
  {
    name: "GET /privacy",
    url: "https://jfk.local/privacy",
    supported: ["GET"],
    mod: privacyPageRoute,
  },
  {
    name: "GET /terms",
    url: "https://jfk.local/terms",
    supported: ["GET"],
    mod: termsPageRoute,
  },
  {
    name: "GET /api/auth/status",
    url: "https://jfk.local/api/auth/status",
    supported: ["GET"],
    mod: statusRoute,
  },
  {
    name: "POST /api/auth/account",
    url: "https://jfk.local/api/auth/account",
    supported: ["POST"],
    mod: accountApiRoute,
  },
];

function isSupported(route: (typeof ROUTES)[number], method: AuthHttpMethod): boolean {
  if (method === "HEAD") return route.supported.includes("GET");
  return (route.supported as readonly string[]).includes(method);
}

function request(url: string, method: string): NextRequest {
  return new NextRequest(url, { method });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("auth method matrix", () => {
  it("exports GET, HEAD, POST, PUT, PATCH, DELETE, and OPTIONS on every new route and page", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const files = [
      "app/api/auth/session/route.ts",
      "app/api/auth/logout/route.ts",
      "app/api/auth/me/route.ts",
      "app/api/auth/email-link/route.ts",
      "app/api/auth/email-link/complete/route.ts",
      "app/api/auth/google/route.ts",
      "app/api/auth/google/callback/route.ts",
      "app/login/route.ts",
      "app/signup/route.ts",
      "app/login/complete/route.ts",
      "app/account/route.ts",
      "app/privacy/route.ts",
      "app/terms/route.ts",
      "app/api/auth/status/route.ts",
      "app/api/auth/account/route.ts",
    ];
    for (const file of files) {
      const src = readFileSync(join(process.cwd(), file), "utf8");
      expect(src, file).toMatch(/gatedAuth(Route|Page)\(/);
      for (const method of AUTH_HTTP_METHODS) {
        expect(src, `${file} ${method}`).toContain(
          `export async function ${method}(req: NextRequest)`,
        );
      }
    }
    for (const route of ROUTES) {
      for (const method of AUTH_HTTP_METHODS) {
        expect(typeof route.mod[method], `${route.name} ${method}`).toBe(
          "function",
        );
      }
    }
  });

  it("returns 404 no-store JSON for every method while the flag is off", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "false");
    for (const route of ROUTES) {
      for (const method of AUTH_HTTP_METHODS) {
        const res = await route.mod[method](request(route.url, method));
        expect(res.status, `${route.name} ${method} off`).toBe(404);
        expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
        await expect(res.json()).resolves.toEqual(LOGIN_DISABLED_BODY);
      }
    }
  });

  it("307s GET on public login pages to the UI segment while the flag is on", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    const cases = [
      { mod: loginPageRoute, from: "https://jfk.local/login?next=/search", to: "/login/ui" },
      { mod: signupPageRoute, from: "https://jfk.local/signup", to: "/signup/ui" },
      {
        mod: loginCompletePageRoute,
        from: "https://jfk.local/login/complete?oobCode=x",
        to: "/login/complete/ui",
      },
      { mod: privacyPageRoute, from: "https://jfk.local/privacy", to: "/privacy/ui" },
      { mod: termsPageRoute, from: "https://jfk.local/terms", to: "/terms/ui" },
    ];
    for (const row of cases) {
      const res = await row.mod.GET(request(row.from, "GET"));
      expect(res.status, row.to).toBe(307);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
      const location = res.headers.get("location") ?? "";
      expect(location).toContain(row.to);
      expect(location.startsWith("https://researchjfk.ai")).toBe(true);
    }
  });

  it("returns 405 no-store for unsupported methods while the flag is on", async () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    for (const route of ROUTES) {
      for (const method of AUTH_HTTP_METHODS) {
        if (isSupported(route, method)) continue;
        const res = await route.mod[method](request(route.url, method));
        expect(res.status, `${route.name} ${method} on`).toBe(405);
        expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
        expect(res.headers.get("allow")).toBe(
          route.supported.includes("GET") ? "GET, HEAD" : "POST",
        );
        await expect(res.json()).resolves.toEqual({
          error: "method not allowed",
        });
      }
    }
  });
});
