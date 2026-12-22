import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cleanSqlDateExpr, normalizeArchivalDate } from "../archival-date";
import {
  buildCorpusYearFacetSql,
  buildDocumentSearchSql,
  buildEntityDocumentsSql,
  buildIdentifierSearchSql,
  buildTitleSearchSql,
} from "../warehouse-search-sql";

const tables = {
  project: "jfk-vault",
  curatedDataset: "jfk_curated",
  mvpDataset: "jfk_mvp",
};

describe("archival date normalization", () => {
  it("nulls out known placeholder sentinel dates and pre-1900 dates", () => {
    expect(normalizeArchivalDate(null)).toBeNull();
    expect(normalizeArchivalDate(undefined)).toBeNull();
    expect(normalizeArchivalDate("")).toBeNull();
    expect(normalizeArchivalDate("   ")).toBeNull();
    expect(normalizeArchivalDate("1900-01-01")).toBeNull();
    expect(normalizeArchivalDate("1900-01-01T00:00:00Z")).toBeNull();
    expect(normalizeArchivalDate("2000-01-01")).toBeNull();
    expect(normalizeArchivalDate("2000-01-01 00:00:00")).toBeNull();
    expect(normalizeArchivalDate("1899-12-31")).toBeNull();
    expect(normalizeArchivalDate("0001-01-01")).toBeNull();
  });

  it("preserves legitimate historical and modern dates", () => {
    expect(normalizeArchivalDate("1963-11-22")).toBe("1963-11-22");
    expect(normalizeArchivalDate("1999-12-31")).toBe("1999-12-31");
    expect(normalizeArchivalDate("2000-04-01")).toBe("2000-04-01");
    expect(normalizeArchivalDate("2025-03-18")).toBe("2025-03-18");
    expect(normalizeArchivalDate(" 1964-09-24 ")).toBe("1964-09-24");
  });

  it("uses cleanSqlDateExpr in document search ordering and corpus year facets", () => {
    const clean = cleanSqlDateExpr("start_date");
    const searchSql = buildDocumentSearchSql(tables, "WHERE TRUE", 50, 0);
    expect(searchSql).toContain(`${clean} DESC NULLS LAST`);

    const oldestSql = buildDocumentSearchSql(tables, "WHERE TRUE", 50, 0, {
      field: "title",
      sort: "oldest",
    });
    expect(oldestSql).toContain(`${clean} ASC NULLS LAST`);

    const facetSql = buildCorpusYearFacetSql(tables);
    expect(facetSql).toContain(`EXTRACT(YEAR FROM ${clean})`);
    expect(facetSql).toContain(`WHERE ${clean} IS NOT NULL`);
  });

  it("uses cleanSqlDateExpr in title search, entity documents, and identifier search SQL", () => {
    const cleanR = cleanSqlDateExpr("r.start_date");

    const titleSql = buildTitleSearchSql(tables, "", 20, 0, {
      yearFrom: true,
      yearTo: true,
    });
    expect(titleSql).toContain(`EXTRACT(YEAR FROM ${cleanR}) >= @yearFrom`);
    expect(titleSql).toContain(`EXTRACT(YEAR FROM ${cleanR}) <= @yearTo`);
    expect(titleSql).toContain(`EXTRACT(YEAR FROM ${cleanR}) AS start_year`);
    expect(titleSql).toContain(`${cleanR} DESC NULLS LAST, r.document_id ASC`);
    expect(titleSql).not.toContain("EXTRACT(YEAR FROM r.start_date)");
    expect(titleSql).not.toMatch(/ORDER BY[^,\n]*,\s*r\.start_date/);

    const entitySql = buildEntityDocumentsSql(tables);
    expect(entitySql).toContain(`m.score DESC, ${cleanR} DESC NULLS LAST`);
    expect(entitySql).not.toContain("ORDER BY m.score DESC, r.start_date DESC");

    const idSql = buildIdentifierSearchSql(tables, "TRUE", 10, 0);
    expect(idSql).toContain(`ORDER BY ${cleanR} DESC NULLS LAST`);
    expect(idSql).not.toContain("ORDER BY r.start_date DESC");
  });

  it("projects r.pages_released in loadWarehouseTopicsBrowsePreviews UNION ALL fallback", () => {
    const warehouseSrc = readFileSync(
      path.join(process.cwd(), "lib/warehouse.ts"),
      "utf8",
    );
    const start = warehouseSrc.indexOf("async function loadWarehouseTopicsBrowsePreviews(");
    const end = warehouseSrc.indexOf("function releaseLabelFor(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = warehouseSrc.slice(start, end);
    expect(body).toMatch(
      /SELECT '\$\{slug\}' AS topic_slug, \$\{selectCols\}, r\.pages_released/,
    );
    expect(body).toContain("pages_released DESC NULLS LAST, document_id ASC");
  });
});
