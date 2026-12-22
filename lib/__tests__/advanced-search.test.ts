import { describe, it, expect } from "vitest";
import { parsePhrase, parseSearchParams, refinedSearchUrl, buildSearchUrl } from "../search";
import { searchCacheKey } from "../search-cache";
import { buildDocumentSearchSql, buildDocumentSearchCountSql, buildQueryMatchedDocumentsSql } from "../warehouse-search-sql";
import { buildSearchResponse } from "../mock-data";
import { parseCaseLinkChartUrlState, serializeCaseLinkChartUrlState } from "../case-link-chart-url";

const tables = { project: "test", curatedDataset: "curated", mvpDataset: "mvp" };
const phrase = parsePhrase("document", "description", "oldest")!;

describe("advanced document search", () => {
  it("retains repeated filters and graph confidence, dropping pagination on submit", () => {
    const current = parseSearchParams({ entity: ["cia","oswald"], match: "graph", agency: "FBI", page: "4" });
    const form = new FormData();
    form.set("field", "description");
    form.set("sort", "oldest");
    form.set("yearFrom", "1963");
    const params = new URL(refinedSearchUrl(current, "100%_a", form), "https://example.org").searchParams;
    expect(params.getAll("entity")).toEqual(["cia", "oswald"]);
    expect(params.get("match")).toBe("graph");
    expect(params.get("agency")).toBe("FBI");
    expect(params.get("yearFrom")).toBe("1963");
    expect(params.has("page")).toBe(false);
    const parsed = parseSearchParams(Object.fromEntries(params));
    expect(parsed.filters.phrase).toEqual(phrase);
    expect(parsed.q).toBe("100%_a");
    expect(buildSearchUrl(parsed.q, "mention", parsed.filters)).not.toContain("field=");
  });

  it("uses fixed options and distinct caches", () => {
    expect(parsePhrase("document", "bad", "oldest")).toBeUndefined();
    expect(parsePhrase("mention", "title", "newest")).toBeUndefined();
    expect(parsePhrase("document", "title", "bad")?.sort).toBe("relevance");
    const key = (field: string, sort: string) => searchCacheKey({
      query: "cuba", mode: "document", filters: { phrase: parsePhrase("document", field, sort) },
    });
    expect(new Set([key("", ""), key("title", ""), key("metadata", ""), key("title", "newest")]).size).toBe(4);
  });

  it("scores pages, counts and facets from literal metadata with stable date ordering", () => {
    const page = buildDocumentSearchSql(tables, "", 50, 50, phrase);
    expect(page).toContain(
      "CASE WHEN start_date IS NULL OR start_date <= DATE '1900-01-01' OR start_date = DATE '2000-01-01' THEN CAST(NULL AS DATE) ELSE start_date END ASC NULLS LAST, document_id ASC",
    );
    for (const sql of [page, buildDocumentSearchCountSql(tables, "", phrase), buildQueryMatchedDocumentsSql(tables, phrase)]) {
      expect(sql).toContain("STRPOS(LOWER(r.description), LOWER(@qNorm))");
      expect(sql).not.toMatch(/@qLike|@ocrHitIds|LOWER\(r.title\)|search_ocr/);
    }
  });

  it("distinguishes title and description matches in fixtures", () => {
    const run = (field: "title" | "description") => buildSearchResponse({
      query: "888-page FINAL", mode: "document", filters: { phrase: { ...phrase, field } },
    }).results.find(r => r.kind === "document" && r.document.id === "wc-report-1964");
    expect(run("title")).toBeUndefined();
    expect(run("description")).toMatchObject({
      mentionCount: 0, document: { snippet: expect.stringContaining("888-page final") },
    });
  });

  it("decouples chronological sorting from exact-phrase search", () => {
    const parsed = parseSearchParams({ q: "oswald", sort: "oldest" });
    expect(parsed.filters.phrase).toBeUndefined();
    expect(parsed.filters.sort).toBe("oldest");
    expect(buildSearchUrl(parsed.q, "document", parsed.filters)).toBe("/search?q=oswald&sort=oldest");
    expect(buildSearchUrl(parsed.q, "mention", parsed.filters)).not.toContain("sort=");

    const form = new FormData();
    form.set("field", "");
    form.set("sort", "newest");
    const nextUrl = new URL(refinedSearchUrl(parsed, "oswald", form), "https://example.org");
    expect(nextUrl.searchParams.get("field")).toBeNull();
    expect(nextUrl.searchParams.get("sort")).toBe("newest");

    expect(searchCacheKey({ query: "oswald", mode: "document", filters: { sort: "oldest" } }))
      .not.toBe(searchCacheKey({ query: "oswald", mode: "document" }));

    const sql = buildDocumentSearchSql(tables, "", 50, 0, undefined, "oldest");
    expect(sql).toContain("ELSE start_date END ASC NULLS LAST, document_id ASC");

    const oldest = buildSearchResponse({ query: "oswald", mode: "document", filters: { sort: "oldest" } });
    const newest = buildSearchResponse({ query: "oswald", mode: "document", filters: { sort: "newest" } });
    const firstOldest = oldest.results[0]?.kind === "document" ? oldest.results[0].document.date : null;
    const firstNewest = newest.results[0]?.kind === "document" ? newest.results[0].document.date : null;
    expect(firstOldest && firstNewest && firstOldest < firstNewest).toBe(true);
  });

  it("shares supported thresholds with path endpoints", () => {
    const state = { minRecords: 5, from: "cia", to: "oswald" };
    expect(parseCaseLinkChartUrlState(new URLSearchParams(serializeCaseLinkChartUrlState(state)))).toEqual(state);
    expect(parseCaseLinkChartUrlState({ minRecords: "-10" })).toEqual({});
  });
});
