import { describe, expect, it } from "vitest";
import {
  MOCK_DEGRADED_ENTITY_SLUG,
  buildCompareResponse,
  buildDocumentResponse,
  buildEntityCooccurrence,
  buildEntityResponse,
  buildSearchResponse,
} from "../mock-data";

describe("buildSearchResponse", () => {
  it("applies document filters in mock mode", () => {
    const response = buildSearchResponse({
      query: "Oswald",
      mode: "document",
      filters: { agencies: ["CIA"], entities: ["oswald"] },
    });

    expect(response.total).toBeGreaterThan(0);
    expect(
      response.results.every(
        (r) => r.kind === "document" && r.document.agency === "CIA",
      ),
    ).toBe(true);
  });

  it("paginates document results without changing the total", () => {
    const all = buildSearchResponse({ query: "a", mode: "document", limit: 100 });
    const page = buildSearchResponse({
      query: "a",
      mode: "document",
      limit: 2,
      offset: 1,
    });

    expect(page.total).toBe(all.total);
    expect(page.results).toHaveLength(2);
    expect(page.results[0]).toEqual(all.results[1]);
  });

  it("returns corpus-scoped counts, but no result enumeration, for an empty search", () => {
    const response = buildSearchResponse({ query: "", mode: "document" });

    expect(response.total).toBe(0);
    expect(response.results).toEqual([]);
    expect(response.filters.countScope).toBe("corpus");
    expect(response.filters.years).toHaveLength(92);
    expect(
      Object.values(response.filters.agencyCounts).some((count) => count > 0),
    ).toBe(true);
    expect(response.filters.releaseSets).toContain("2025");
    expect(response.filters.documentTypes).toContain("memorandum");
    expect(response.filters.confidence).toEqual([]);
  });

  it("returns query-scoped document counts for a text search", () => {
    const response = buildSearchResponse({ query: "Oswald", mode: "document" });

    expect(response.total).toBeGreaterThan(0);
    expect(response.filters.countScope).toBe("query");
    expect(
      Object.values(response.filters.confidenceCounts).reduce(
        (sum, count) => sum + (count ?? 0),
        0,
      ),
    ).toBe(response.total);
    expect(
      response.filters.agencies.every(
        (agency) => (response.filters.agencyCounts[agency] ?? 0) > 0,
      ),
    ).toBe(true);
  });

  it("self-excludes each facet group when filters are combined", () => {
    const filters = {
      agencies: ["CIA"],
      entities: ["oswald"],
      topics: ["cia"],
      confidence: ["high" as const],
      yearFrom: 1959,
      yearTo: 1963,
    };
    const request = {
      query: "Oswald",
      mode: "document" as const,
    };
    const response = buildSearchResponse({ ...request, filters });
    const withoutAgency = buildSearchResponse({
      ...request,
      filters: { ...filters, agencies: [] },
    });
    const withoutEntity = buildSearchResponse({
      ...request,
      filters: { ...filters, entities: [] },
    });
    const withoutTopic = buildSearchResponse({
      ...request,
      filters: { ...filters, topics: [] },
    });
    const withoutConfidence = buildSearchResponse({
      ...request,
      filters: { ...filters, confidence: [] },
    });
    const withoutYear = buildSearchResponse({
      ...request,
      filters: { ...filters, yearFrom: null, yearTo: null },
    });

    expect(response.total).toBeGreaterThan(0);
    expect(response.filters.countScope).toBe("query");
    expect(response.filters.agencyCounts).toEqual(
      withoutAgency.filters.agencyCounts,
    );
    expect(response.filters.entityCounts).toEqual(
      withoutEntity.filters.entityCounts,
    );
    expect(response.filters.topicCounts).toEqual(
      withoutTopic.filters.topicCounts,
    );
    expect(response.filters.confidenceCounts).toEqual(
      withoutConfidence.filters.confidenceCounts,
    );
    expect(response.filters.yearCounts).toEqual(withoutYear.filters.yearCounts);
  });

  it("retains an invalid selected value so it can be cleared", () => {
    const response = buildSearchResponse({
      query: "Oswald",
      mode: "document",
      filters: { agencies: ["Not an agency"] },
    });

    expect(response.total).toBe(0);
    expect(response.filters.agencies).toContain("Not an agency");
    expect(response.filters.agencyCounts["Not an agency"]).toBeUndefined();
  });

  it("ignores confidence outside document mode", () => {
    for (const mode of ["mention", "semantic"] as const) {
      const baseline = buildSearchResponse({ query: "Oswald", mode });
      const filtered = buildSearchResponse({
        query: "Oswald",
        mode,
        filters: { confidence: ["high"] },
      });

      expect(filtered.total).toBe(baseline.total);
      expect(filtered.results).toEqual(baseline.results);
      expect(filtered.filters).toEqual(baseline.filters);
    }
  });

  it("continues to apply confidence in document mode", () => {
    const response = buildSearchResponse({
      query: "Oswald",
      mode: "document",
      filters: { confidence: ["high"] },
    });

    expect(response.total).toBeGreaterThan(0);
    expect(
      response.results.every(
        (result) => result.kind === "document" && result.confidence === "high",
      ),
    ).toBe(true);
    expect(response.filters.countScope).toBe("query");
  });

  it("returns no mention results for an empty query", () => {
    const response = buildSearchResponse({ query: "", mode: "mention" });

    expect(response.total).toBe(0);
    expect(response.results).toEqual([]);
  });
});

describe("buildDocumentResponse", () => {
  it("resolves documents by NAID while preserving canonical links", () => {
    const byId = buildDocumentResponse("wc-report-1964");
    const byNaid = buildDocumentResponse("193887");

    expect(byNaid).not.toBeNull();
    expect(byNaid?.document.id).toBe("wc-report-1964");
    expect(byNaid?.document.href).toBe("/document/wc-report-1964");
    expect(byNaid?.mentions).toEqual(byId?.mentions);
  });

  it("resolves ps-warren-report alias and case-insensitive physical evidence IDs", async () => {
    const { buildPhysicalEvidenceItem } = await import("../mock-data");
    const aliased = buildDocumentResponse("ps-warren-report");
    expect(aliased?.document.id).toBe("wc-report-1964");
    expect(buildPhysicalEvidenceItem("CE-399")?.id).toBe("ce-399");
    expect(buildPhysicalEvidenceItem("ce-399")?.id).toBe("ce-399");
  });
});

describe("buildEntityCooccurrence", () => {
  it("normalizes reversed year inputs and clamps the applied range", () => {
    const response = buildEntityCooccurrence({
      yearFrom: 1979,
      yearTo: 1963,
    });

    expect(response.yearBounds).toEqual({ min: 1950, max: 2005 });
    expect(response.appliedRange).toEqual({ yearFrom: 1963, yearTo: 1979 });
    expect(response.links.length).toBeGreaterThan(0);
  });

  it("filters links below the requested minimum co-occurrence count", () => {
    const loose = buildEntityCooccurrence({ minCount: 2 });
    const strict = buildEntityCooccurrence({ minCount: 6 });
    const looseCooccurrenceLinks = loose.links.filter(
      (link) => (link.kind ?? "cooccurrence") === "cooccurrence",
    );
    const strictCooccurrenceLinks = strict.links.filter(
      (link) => (link.kind ?? "cooccurrence") === "cooccurrence",
    );

    expect(strictCooccurrenceLinks.length).toBeLessThan(looseCooccurrenceLinks.length);
    expect(strictCooccurrenceLinks.every((link) => link.count >= 6)).toBe(true);
    expect(strict.nodes.every((node) => node.degree > 0)).toBe(true);
    expect(
      looseCooccurrenceLinks.every((link) => link.documents.length > 0),
    ).toBe(true);
    expect(
      strictCooccurrenceLinks.every((link) => link.documents.length > 0),
    ).toBe(true);
  });

  it("adds rights-aware media and topic nodes from media metadata", () => {
    const response = buildEntityCooccurrence({ minCount: 2 });
    const mediaNodes = response.nodes.filter((node) => node.type === "media");
    const mediaLinks = response.links.filter((link) =>
      link.kind?.startsWith("media_"),
    );

    expect(mediaNodes.length).toBeGreaterThan(0);
    expect(
      response.nodes.some(
        (node) => node.id.startsWith("topic:") && node.typeLabel === "Topic",
      ),
    ).toBe(true);
    expect(mediaLinks.length).toBeGreaterThan(0);
    expect(mediaLinks.every((link) => link.documents.length === 0)).toBe(true);
    expect(
      mediaNodes.every((node) => node.href?.startsWith("/media/")),
    ).toBe(true);
    expect(
      mediaNodes.every(
        (node) => Boolean(node.rightsLabel) && Boolean(node.storageLabel),
      ),
    ).toBe(true);
    expect(
      mediaLinks.every(
        (link) => Boolean(link.rightsLabel) && Boolean(link.storageLabel),
      ),
    ).toBe(true);
  });

  it("sets node degree from the number of linked peers", () => {
    const response = buildEntityCooccurrence({ minCount: 2 });
    const peersById = new Map<string, Set<string>>();

    for (const link of response.links) {
      if (!peersById.has(link.source)) peersById.set(link.source, new Set());
      if (!peersById.has(link.target)) peersById.set(link.target, new Set());
      peersById.get(link.source)?.add(link.target);
      peersById.get(link.target)?.add(link.source);
    }

    for (const node of response.nodes) {
      expect(node.degree).toBe(peersById.get(node.id)?.size ?? 0);
    }
  });
});

describe("buildEntityResponse", () => {
  it("marks the sql/52-missing fixture as degraded without listing a new catalog entity", () => {
    const degraded = buildEntityResponse(MOCK_DEGRADED_ENTITY_SLUG);
    const oswald = buildEntityResponse("oswald");
    expect(degraded?.topicCountsUnavailable).toBe(true);
    expect(degraded?.relatedTopics).toEqual([]);
    expect(oswald?.topicCountsUnavailable).toBeFalsy();
    expect((oswald?.relatedTopics.length ?? 0) > 0).toBe(true);
    expect(buildEntityResponse("definitely-not-an-entity")).toBeNull();
  });
});

describe("buildCompareResponse", () => {
  it("models a multi-release compare fixture", () => {
    const response = buildCompareResponse("oswald-201-file-vol1");

    expect(response).not.toBeNull();
    expect(response?.canonicalKey.value).toBe("104-10004-10156");
    expect(response?.versions).toHaveLength(3);
    expect(response?.versions.some((version) => version.ocrAvailable)).toBe(true);
    expect(response?.limitations.length).toBeGreaterThan(0);
  });

  it("returns null when no compare fixture exists", () => {
    expect(buildCompareResponse("missing-record")).toBeNull();
  });
});
