import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { middleware } from "../../middleware";

const middlewareSource = readFileSync(
  new URL("../../middleware.ts", import.meta.url),
  "utf8",
);

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.JFK_TRUSTED_PROXY_HOPS;
});

describe("middleware cost gates", () => {
  it("matches document and entity warehouse routes for fingerprint labeling", () => {
    expect(middlewareSource).toContain('"/document/:path*"');
    expect(middlewareSource).toContain('"/api/document/:path*"');
    expect(middlewareSource).toContain('"/entity/:path*"');
    expect(middlewareSource).toContain('"/api/entity/:path*"');
    expect(middlewareSource).toContain("readAutomatedTrafficBlockReason");
    expect(middlewareSource).toContain("pathname");
    expect(middlewareSource).toContain("buildCostRequestFingerprint");
    expect(middlewareSource).toContain("JFK_TRAFFIC_CLASS_HEADER");
  });

  it("passes the request path and search-bot verification into the block", () => {
    expect(middlewareSource).toContain("verifyDeclaredSearchBot");
    expect(middlewareSource).toContain("readTrustedClientIp");
    expect(middlewareSource).toContain("searchBotVerified");
    expect(middlewareSource).toMatch(
      /readAutomatedTrafficBlockReason\(\s*userAgent,\s*undefined,\s*pathname,\s*\{\s*searchBotVerified,/,
    );
  });

  it("blocks Applebot on /document/* with 403 known-crawler without running DoH fetch", async () => {
    process.env.JFK_TRUSTED_PROXY_HOPS = "1";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const req = new NextRequest("https://researchjfk.ai/document/104-10004-10143", {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) Applebot/0.1",
        "x-forwarded-for": "198.51.100.42, 203.0.113.1",
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(403);
    expect(res.headers.get("x-jfk-cost-control")).toBe("known-crawler");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("strips caller-supplied x-jfk-* attribution headers on non-cost-sensitive routes", async () => {
    const req = new NextRequest("https://researchjfk.ai/api/v1/entities", {
      headers: {
        "x-jfk-request-id": "spoofed_id_1234",
        "x-jfk-request-fingerprint": "0123456789abcdef",
        "x-jfk-traffic-class": "known_crawler",
        "x-jfk-internal-request-marker": "a".repeat(64),
      },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-request-x-jfk-request-id")).toBeNull();
    expect(
      res.headers.get("x-middleware-request-x-jfk-request-fingerprint"),
    ).toBeNull();
    expect(res.headers.get("x-middleware-request-x-jfk-traffic-class")).toBeNull();
    expect(
      res.headers.get("x-middleware-request-x-jfk-internal-request-marker"),
    ).toBeNull();
  });
});
