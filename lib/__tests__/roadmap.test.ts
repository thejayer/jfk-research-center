import { describe, expect, it } from "vitest";
import { ROADMAP, resolveRoadmapHref } from "@/lib/roadmap";

describe("ROADMAP", () => {
  it("contains unique surfaces with complete metadata", () => {
    const surfaces = ROADMAP.map((item) => item.surface);
    expect(new Set(surfaces).size).toBe(surfaces.length);

    for (const item of ROADMAP) {
      expect(["shipped", "in_progress", "planned"]).toContain(item.status);
      expect(item.label.trim().length).toBeGreaterThan(0);
      expect(item.phase.trim().length).toBeGreaterThan(0);
      expect(item.description.trim().length).toBeGreaterThan(0);
    }
  });

  it("resolves safe public hrefs and blocks wildcards, dynamic templates, and admin routes", () => {
    for (const item of ROADMAP) {
      const href = resolveRoadmapHref(item);
      if (href === null) continue;
      expect(href.startsWith("/")).toBe(true);
      expect(href).not.toContain("*");
      expect(href).not.toContain("[");
      expect(href.startsWith("/admin")).toBe(false);
    }

    const bySurface = (surface: string) => {
      const found = ROADMAP.find((item) => item.surface === surface);
      expect(found, `Missing roadmap surface: ${surface}`).toBeDefined();
      return found!;
    };

    expect(resolveRoadmapHref(bySurface("/api/v1/*"))).toBe("/docs/api");
    expect(resolveRoadmapHref(bySurface("/compare"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/admin/corrections"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/document/[id]"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/entity/[slug]"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/topic/[slug]"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/ask"))).toBeNull();
    expect(resolveRoadmapHref(bySurface("/docs"))).toBe("/docs");
    expect(
      resolveRoadmapHref(bySurface("BigQuery public dataset mirror")),
    ).toBeNull();
    expect(resolveRoadmapHref(bySurface("API keys + rate limits"))).toBeNull();
  });

  it("reflects current shipped status for /about, /docs, and /timeline", () => {
    const about = ROADMAP.find((item) => item.surface === "/about");
    expect(about?.status).toBe("shipped");

    const docs = ROADMAP.find((item) => item.surface === "/docs");
    expect(docs?.status).toBe("shipped");

    const timeline = ROADMAP.find((item) => item.surface === "/timeline");
    expect(timeline?.status).toBe("shipped");
    expect(timeline?.description.toLowerCase()).not.toContain("d3 view planned");
  });
});
