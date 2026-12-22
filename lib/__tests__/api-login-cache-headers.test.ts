import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PUBLIC_ROUTE_CACHE_CONTROL } from "../constants";

const warehouse = vi.hoisted(() => ({
  fetchSearch: vi.fn(),
  fetchCompare: vi.fn(),
  fetchEntityCooccurrence: vi.fn(),
  fetchDocument: vi.fn(),
  fetchTopic: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

import { GET as getSearch } from "@/app/api/search/route";
import { GET as getCompare } from "@/app/api/compare/route";
import { GET as getGraph } from "@/app/api/graph/route";
import { GET as getDocument } from "@/app/api/document/[id]/route";
import { GET as getTopic } from "@/app/api/topic/[slug]/route";

describe("login gate cache-control on search, compare, and graph APIs", () => {
  beforeEach(() => {
    warehouse.fetchSearch.mockResolvedValue({
      query: "oswald",
      mode: "document",
      total: 1,
      filters: {},
      results: [],
    });
    warehouse.fetchCompare.mockResolvedValue({ recordId: "oswald-201-file-vol1" });
    warehouse.fetchEntityCooccurrence.mockResolvedValue({ nodes: [], edges: [] });
    warehouse.fetchDocument.mockResolvedValue({
      document: { id: "doc-1", ocrBodyUnavailable: false },
      mentions: [],
      relatedTopics: [],
      relatedEntities: [],
      relatedDocuments: [],
    });
    warehouse.fetchTopic.mockResolvedValue({
      topic: { slug: "cia" },
      relatedEntities: [],
      topDocuments: [],
      mentionExcerpts: [],
      releaseAddenda: [],
    });
  });

  afterEach(() => {
    delete process.env.JFK_LOGIN_GATE_ENABLED;
    vi.clearAllMocks();
  });

  it("keeps public caching when login gate is disabled", async () => {
    const searchRes = await getSearch(
      new NextRequest("https://researchjfk.ai/api/search?q=oswald"),
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=300",
    );

    const compareRes = await getCompare(
      new NextRequest("https://researchjfk.ai/api/compare?record=oswald-201-file-vol1"),
    );
    expect(compareRes.status).toBe(200);
    expect(compareRes.headers.get("cache-control")).toBe(PUBLIC_ROUTE_CACHE_CONTROL);

    const graphRes = await getGraph(
      new NextRequest("https://researchjfk.ai/api/graph?minCount=0&yearFrom=1800"),
    );
    expect(graphRes.status).toBe(200);
    expect(graphRes.headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=300",
    );
    expect(warehouse.fetchEntityCooccurrence).toHaveBeenCalledWith({
      yearFrom: 1900,
      yearTo: undefined,
      minCount: 1,
    });
  });

  it("returns private, no-store and Vary: Cookie when login gate is enabled", async () => {
    process.env.JFK_LOGIN_GATE_ENABLED = "true";

    const searchRes = await getSearch(
      new NextRequest("https://researchjfk.ai/api/search?q=oswald"),
    );
    expect(searchRes.headers.get("cache-control")).toBe("private, no-store");
    expect(searchRes.headers.get("vary")).toMatch(/Cookie/i);

    const compareRes = await getCompare(
      new NextRequest("https://researchjfk.ai/api/compare?record=oswald-201-file-vol1"),
    );
    expect(compareRes.headers.get("cache-control")).toBe("private, no-store");
    expect(compareRes.headers.get("vary")).toMatch(/Cookie/i);

    const graphRes = await getGraph(
      new NextRequest("https://researchjfk.ai/api/graph"),
    );
    expect(graphRes.headers.get("cache-control")).toBe("private, no-store");
    expect(graphRes.headers.get("vary")).toMatch(/Cookie/i);
  });

  it("returns no-store on /api/compare error responses", async () => {
    const missing = await getCompare(
      new NextRequest("https://researchjfk.ai/api/compare"),
    );
    expect(missing.status).toBe(400);
    expect(missing.headers.get("cache-control")).toBe("no-store");

    warehouse.fetchCompare.mockResolvedValue(null);
    const notFound = await getCompare(
      new NextRequest("https://researchjfk.ai/api/compare?record=missing-record"),
    );
    expect(notFound.status).toBe(404);
    expect(notFound.headers.get("cache-control")).toBe("no-store");
  });

  it("returns private, no-store for degraded document and topic API responses", async () => {
    warehouse.fetchDocument.mockResolvedValueOnce({
      document: { id: "doc-1", ocrBodyUnavailable: true },
      mentions: [],
      relatedTopics: [],
      relatedEntities: [],
      relatedDocuments: [],
    });
    const degradedDoc = await getDocument(
      new NextRequest("https://researchjfk.ai/api/document/doc-1"),
      { params: Promise.resolve({ id: "doc-1" }) },
    );
    expect(degradedDoc.status).toBe(200);
    expect(degradedDoc.headers.get("cache-control")).toBe("private, no-store");

    warehouse.fetchTopic.mockResolvedValueOnce({
      topic: { slug: "cia" },
      relatedEntities: [],
      topDocuments: [],
      mentionExcerpts: [],
      releaseAddenda: [],
      editorialDegraded: true,
    });
    const degradedTopic = await getTopic(
      new NextRequest("https://researchjfk.ai/api/topic/cia"),
      { params: Promise.resolve({ slug: "cia" }) },
    );
    expect(degradedTopic.status).toBe(200);
    expect(degradedTopic.headers.get("cache-control")).toBe("private, no-store");
  });
});
