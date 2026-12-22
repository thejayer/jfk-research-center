import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

const ROOT = process.cwd();

describe("security headers in next.config.ts", () => {
  it("configures CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const prevEnv = process.env.NODE_ENV;
    const mutableEnv = process.env as Record<string, string | undefined>;
    try {
      mutableEnv.NODE_ENV = "production";
      const prodEntries = await nextConfig.headers!();
      const prodGlobal = prodEntries.find((e) => e.source === "/:path*");
      expect(prodGlobal).toBeDefined();
      const prodMap = new Map(
        (prodGlobal?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
      );
      expect(prodMap.get("content-security-policy")).toContain("default-src 'self'");
      expect(prodMap.get("content-security-policy")).toContain("script-src 'self' 'unsafe-inline';");
      expect(prodMap.get("content-security-policy")).not.toContain("'unsafe-eval'");
      expect(prodMap.get("content-security-policy")).toContain("connect-src 'self'");
      expect(prodMap.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(prodMap.get("strict-transport-security")).toMatch(/max-age=63072000/);
      expect(prodMap.get("x-frame-options")).toBe("DENY");
      expect(prodMap.get("x-content-type-options")).toBe("nosniff");
      expect(prodMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
      expect(prodMap.get("permissions-policy")).toContain("camera=()");

      mutableEnv.NODE_ENV = "development";
      const devEntries = await nextConfig.headers!();
      const devGlobal = devEntries.find((e) => e.source === "/:path*");
      const devMap = new Map(
        (devGlobal?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
      );
      expect(devMap.get("content-security-policy")).toContain(
        "script-src 'self' 'unsafe-inline' 'unsafe-eval';",
      );
    } finally {
      mutableEnv.NODE_ENV = prevEnv;
    }
  });

  it("keeps Identity Toolkit origins out of next.config.ts", () => {
    const src = readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
    expect(src).not.toMatch(/identitytoolkit\.googleapis\.com/);
    expect(src).not.toMatch(/securetoken\.googleapis\.com/);
  });
});
