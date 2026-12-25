import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const warehouse = vi.hoisted(() => ({
  fetchEntity: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

import { GET as getEntity } from "@/app/api/entity/[slug]/route";

describe("first-party entity JSON route", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("marks successful public JSON as CDN-cacheable", async () => {
    warehouse.fetchEntity.mockResolvedValue({
      entity: { slug: "oswald", name: "Lee Harvey Oswald" },
      mentionExcerpts: [],
      relatedTopics: [],
      relatedEntities: [],
      topDocuments: [],
      sources: [],
      facts: [],
      timeline: [],
    });

    const response = await getEntity(
      new NextRequest("https://example.test/api/entity/oswald"),
      { params: Promise.resolve({ slug: "oswald" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=1800",
    );
  });

  it("sets no-store for misses", async () => {
    warehouse.fetchEntity.mockResolvedValue(null);
    const response = await getEntity(
      new NextRequest("https://example.test/api/entity/missing"),
      { params: Promise.resolve({ slug: "missing" }) },
    );
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("sets no-store for degraded entity payloads", async () => {
    for (const flag of [
      { topicCountsUnavailable: true },
      { mentionExcerptsFellBack: true },
      { detailsUnavailable: true },
    ]) {
      warehouse.fetchEntity.mockResolvedValue({
        entity: { slug: "oswald", name: "Lee Harvey Oswald" },
        mentionExcerpts: [],
        relatedTopics: [],
        relatedEntities: [],
        topDocuments: [],
        sources: [],
        facts: [],
        timeline: [],
        ...flag,
      });

      const response = await getEntity(
        new NextRequest("https://example.test/api/entity/oswald"),
        { params: Promise.resolve({ slug: "oswald" }) },
      );

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });
});
