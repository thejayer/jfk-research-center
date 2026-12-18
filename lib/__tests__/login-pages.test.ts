import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { htmlNotFoundStatus } from "../html-not-found";
import { requireLoginGatePage } from "../login-gate";

afterEach(() => {
  vi.unstubAllEnvs();
});

const UI_PAGE_FILES = [
  "app/login/ui/page.tsx",
  "app/signup/ui/page.tsx",
  "app/login/complete/ui/page.tsx",
  "app/account/ui/page.tsx",
  "app/privacy/ui/page.tsx",
  "app/terms/ui/page.tsx",
] as const;

const PAGE_ROUTE_FILES = [
  "app/login/route.ts",
  "app/signup/route.ts",
  "app/login/complete/route.ts",
  "app/account/route.ts",
  "app/privacy/route.ts",
  "app/terms/route.ts",
] as const;

describe("login and signup pages with the gate off", () => {
  it("GET /ui pages call notFound() for the dynamic-page HTML 404, not the unknown-path page", () => {
    const notFoundPage = readFileSync(
      path.join(process.cwd(), "app/not-found.tsx"),
      "utf8",
    );
    expect(notFoundPage).toContain("ArchiveNotFound");
    for (const file of UI_PAGE_FILES) {
      const src = readFileSync(path.join(process.cwd(), file), "utf8");
      expect(src).toContain("requireLoginGatePage()");
    }
  });

  it("requireLoginGatePage throws Next notFound when the flag is off", () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "false");
    try {
      requireLoginGatePage();
    } catch (error) {
      expect(htmlNotFoundStatus(error)).toBe(404);
      return;
    }
    throw new Error("expected notFound() 404");
  });

  it("every auth UI page reads the flag at request time", () => {
    for (const file of UI_PAGE_FILES) {
      const src = readFileSync(path.join(process.cwd(), file), "utf8");
      expect(src).toContain("requireLoginGatePage()");
      expect(src).toContain('export const dynamic = "force-dynamic"');
      expect(src).toContain("await connection()");
      expect(src).toMatch(/loginPageMetadata|legalPageMetadata/);
    }
  });

  it("public login URLs are gated route handlers, not pages", () => {
    for (const file of PAGE_ROUTE_FILES) {
      const src = readFileSync(path.join(process.cwd(), file), "utf8");
      expect(src).toMatch(/gatedAuth(Route|Page)\(/);
      expect(src).toContain('export const dynamic = "force-dynamic"');
    }
  });
});

describe("login pages with the gate on", () => {
  it("requireLoginGatePage is a no-op when the flag is true", () => {
    vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
    expect(() => requireLoginGatePage()).not.toThrow();
  });
});

describe("login-auth docs", () => {
  it("covers malformed, expired, reused, and mismatched email-link cases as a bad link", () => {
    const src = readFileSync(
      path.join(process.cwd(), "docs/login-auth.md"),
      "utf8",
    );
    expect(src).toContain("malformed");
    expect(src).toContain("EXPIRED_OOB_CODE");
    expect(src).toContain("already-used");
    expect(src).toContain("mismatched");
    expect(src).toContain("bad link");
    expect(src).toContain("invalid/expired link");
    expect(src).not.toMatch(/bad password/i);
  });
});
