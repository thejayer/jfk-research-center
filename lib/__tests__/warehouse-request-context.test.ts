import { describe, expect, it } from "vitest";
import {
  warehouseJobLabels,
  warehouseRequestContextForDirectRoute,
  warehouseRequestContextFromHeaders,
  withWarehouseRequestContext,
} from "../warehouse-request-context";

describe("warehouse request context", () => {
  it("propagates bounded request attribution into BigQuery labels", async () => {
    const headers = new Headers({
      "x-jfk-request-id": "request_123",
      "x-jfk-request-fingerprint": "abcdef0123456789",
      "x-jfk-traffic-class": "legacy_mobile_automation",
    });
    const context = warehouseRequestContextFromHeaders(
      headers,
      "api/search",
      "mention",
    );

    await withWarehouseRequestContext(context, async () => {
      expect(warehouseJobLabels()).toEqual({
        app: "jfk_research_center",
        request_id: "request_123",
        request_fingerprint: "abcdef0123456789",
        traffic_class: "legacy_mobile_automation",
        route: "api_search",
        search_mode: "mention",
      });
    });
  });

  it("drops malformed identifiers and unknown traffic classes", () => {
    const context = warehouseRequestContextFromHeaders(
      new Headers({
        "x-jfk-request-id": "bad id",
        "x-jfk-request-fingerprint": "raw query text",
        "x-jfk-traffic-class": "made_up",
      }),
      "api/search",
    );

    expect(context).toMatchObject({
      requestId: "",
      requestFingerprint: "",
      trafficClass: "unknown",
      route: "api_search",
    });
  });

  it("ignores caller-supplied x-jfk-* headers on direct routes", () => {
    const context = warehouseRequestContextForDirectRoute(
      new Headers({
        "x-jfk-request-id": "spoofed_id_1234",
        "x-jfk-request-fingerprint": "0123456789abcdef",
        "x-jfk-traffic-class": "known_crawler",
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0",
      }),
      "api/bibliography",
    );

    expect(context.route).toBe("api_bibliography");
    expect(context.requestFingerprint).toBe("");
    expect(context.trafficClass).toBe("browser");
    expect(context.requestId).toMatch(/^[a-f0-9]{32}$/);
    expect(context.requestId).not.toBe("spoofed_id_1234");
  });

  it("wraps cost-sensitive and direct warehouse API routes with the matching context helper", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const costSensitiveRoutes = [
      "app/api/open-questions/route.ts",
      "app/api/open-questions/[slug]/route.ts",
      "app/api/topic/[slug]/route.ts",
      "app/api/topics/route.ts",
      "app/api/v1/documents/[naid]/route.ts",
    ];
    const directRoutes = [
      "app/api/bibliography/route.ts",
      "app/api/dealey-plaza/route.ts",
      "app/api/entities/route.ts",
      "app/api/established-facts/route.ts",
      "app/api/evidence/route.ts",
      "app/api/evidence/[id]/route.ts",
      "app/api/home/route.ts",
      "app/api/timeline/route.ts",
      "app/api/v1/entities/route.ts",
      "app/api/v1/entities/[id]/route.ts",
      "app/api/v1/timeline/route.ts",
      "app/api/v1/topics/route.ts",
      "app/api/v1/topics/[slug]/route.ts",
    ];
    for (const rel of costSensitiveRoutes) {
      const source = readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(source, rel).toContain("withWarehouseRequestContext(");
      expect(source, rel).toContain("warehouseRequestContextFromHeaders(");
    }
    for (const rel of directRoutes) {
      const source = readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(source, rel).toContain("withWarehouseRequestContext(");
      expect(source, rel).toContain("warehouseRequestContextForDirectRoute(");
      expect(source, rel).not.toContain("warehouseRequestContextFromHeaders(");
    }
  });
});
