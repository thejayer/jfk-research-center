import { describe, expect, it } from "vitest";
import { mentionForDocument } from "../mention-passage";
import { mentionsOnPage } from "../reader-mentions";
import { buildSearchUrl, parseSearchParams } from "../search";
import { searchCacheKey } from "../search-cache";
import { documentMatchesFilters } from "../search-facet-aggregates";
import { buildDocumentSearchSql, buildMentionPassagesSql, entityDocumentFilterSql } from "../warehouse-search-sql";

const tables = { project: "test", curatedDataset: "example", mvpDataset: "mvp" };
const id = "104-10002-10008";
const page = {
  document_id: id, chunk_id: "page-2", chunk_order: 1,
  page_label: "p. 2", chunk_text: "Cover ".repeat(100) + "Oswald in Dallas.",
};

describe("passage provenance", () => {
  it("links the actual hit even beyond the first 500 characters", () => {
    const result = mentionForDocument(id, "Test", ["oswald", "dallas"], page);
    expect(result).toMatchObject({
      documentHref: "/document/104-10002-10008?chunk=1#chunk-1",
      pageLabel: "p. 2", matchedTerms: ["oswald", "dallas"],
    });
    expect(result.excerpt).toContain("Oswald in Dallas");
  });

  it("never quotes an unrelated page, substring, or separate-chunk match", () => {
    for (const passage of [undefined, { ...page, document_id: "other" },
      { ...page, chunk_text: "Oswald" }, { ...page, chunk_text: "Oswaldson Dallas" }]) {
      expect(mentionForDocument(id, "Test", ["oswald", "dallas"], passage))
        .toMatchObject({ documentOnly: true, excerpt: "", matchedTerms: [],
          pageLabel: null, chunkOrder: null, documentHref: "/document/" + id });
    }
  });

  it("uses the nearest complete window and preserves chunk zero", () => {
    const result = mentionForDocument(id, "Test", ["ruby", "dallas"], {
      ...page, chunk_order: 0, chunk_text: "Ruby " + "word ".repeat(150) + "Dallas Ruby",
    });
    expect(result.excerpt).toContain("Dallas Ruby");
    expect(result.documentHref).toContain("?chunk=0#chunk-0");
  });

  it("requires page bounds, partition pruning and exact tokens", () => {
    const sql = buildMentionPassagesSql(tables, [id]);
    expect(sql).toContain("doc_shard IN UNNEST(@shards)");
    expect(sql).toContain("document_id IN ('" + id + "')");
    expect(sql).toContain("UNNEST(@tokens)");
    expect(sql).toContain("PARTITION BY document_id ORDER BY chunk_order");
    expect(sql).not.toMatch(/jfk_text_chunks|search_ocr_chunks/);
    expect(() => buildMentionPassagesSql(tables, Array(201).fill(id))).toThrow();
  });

  it("changes entity anchors when a reader moves between pages", () => {
    const entities = [{ slug: "oswald", name: "Oswald", type: "person" as const,
      aliases: ["Oswald", "Lee Harvey"], summary: "", href: "/entity/oswald" }];
    const doc = { id, title: "Test" };
    const current = { text: "OSWALD", chunkOrder: 1, pageLabel: "p. 2" };
    expect(mentionsOnPage(doc, entities, current)[0]).toMatchObject({
      chunkOrder: 1, matchedTerms: ["Oswald"], pageLabel: "p. 2",
    });
    expect(mentionsOnPage(doc, entities, { ...current, text: "Ruby", chunkOrder: 2 })).toEqual([]);
  });
});

describe("shared graph records", () => {
  it("preserves intersection, date bounds and page without a query", () => {
    const { filters } = parseSearchParams({
      entity: ["cia", "oswald"], match: "graph", yearFrom: "1960", yearTo: "1965",
    });
    expect(buildSearchUrl("", "document", filters, 2))
      .toBe("/search?entity=cia&entity=oswald&match=graph&yearFrom=1960&yearTo=1965&page=2");
    expect(buildDocumentSearchSql(tables, "", 50, 50))
      .toContain(
        "CASE WHEN start_date IS NULL OR start_date <= DATE '1900-01-01' OR start_date = DATE '2000-01-01' THEN CAST(NULL AS DATE) ELSE start_date END DESC NULLS LAST, document_id ASC",
      );
    const sql = entityDocumentFilterSql(tables, true);
    expect(sql).toContain("confidence IN ('high', 'medium')");
    expect(sql).toContain("HAVING COUNT(DISTINCT entity_id) = ARRAY_LENGTH(@entities)");
    expect(entityDocumentFilterSql(tables)).not.toContain("HAVING");
  });

  it("separates regular union and shared-record filters in facets and cache", () => {
    const filters = { entities: ["cia", "oswald"], yearFrom: 1960, yearTo: 1965 };
    const shared = { ...filters, graphMatch: true };
    const row = { documentId: id, year: 1963, agency: "CIA", matchConfidence: null,
      entityIds: ["cia"], topicSlugs: [] };
    expect(documentMatchesFilters(row, filters)).toBe(true);
    expect(documentMatchesFilters(row, shared)).toBe(false);
    const both = { ...row, entityIds: ["cia", "oswald"] };
    expect(documentMatchesFilters(both, shared)).toBe(true);
    expect(documentMatchesFilters({ ...both, year: 1966 }, shared)).toBe(false);
    const input = { query: "", mode: "document" as const, filters };
    expect(searchCacheKey(input)).not.toEqual(searchCacheKey({ ...input, filters: shared }));
  });
});
