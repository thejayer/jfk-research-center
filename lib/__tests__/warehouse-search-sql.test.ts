import { describe, expect, it } from "vitest";
import {
  buildCorpusAgencyFacetSql,
  buildCorpusTopicFacetSql,
  buildDocumentEntityFallbackSql,
  buildDocumentEntityMapSql,
  buildDocumentOcrPageMetaIndexSql,
  buildDocumentOnePageSql,
  buildDocumentPageMetaSql,
  buildDocumentPagesSql,
  buildDocumentReadBundleSql,
  buildDocumentRecordIndexSql,
  DOCUMENT_DETAIL_COLUMNS,
  buildDocumentReadCoreSql,
  buildDocumentRelatedCardsSql,
  buildDocumentTopicMapAllSql,
  buildDocumentSearchSql,
  buildFilterOnlyDocumentsSql,
  buildIdentifierSearchSql,
  buildMentionSearchSql,
  buildOcrHitDocumentIdSql,
  buildOcrSnippetSql,
  buildQueryMatchedDocumentsSql,
  buildTitleSearchSql,
  buildDocumentTopicCountSql,
  buildDocumentTopicSlugsSql,
  buildEntityDocumentCountSql,
  buildEntityDocumentsSql,
  buildEntityMentionSnippetSql,
  buildEntityTopicCountsSql,
  sortTopicSlugsByDisplayOrder,
  buildTopicMembershipSql,
  literalDocumentIds,
  OCR_HIT_DOCUMENT_ID_LIMIT,
  SEARCH_DOCUMENT_COLUMNS,
  TITLE_SEARCH_MAX_ROWS,
  sqlDocumentIdInList,
  sqlHasSelectiveDocumentIdFilter,
  sqlLikeScansOcrWithoutDocumentIdFilter,
  sqlMentionsOcrChunks,
  sqlScansLegacyTextChunks,
  sqlUsesCardExcerpts,
  sqlSelectsReleaseHistory,
  sqlSelectsStarFromRecords,
  sqlUsesOcrTokenTable,
  sqlUsesDocumentTopicMap,
  sqlUsesEntityTopicCounts,
  sqlRegexScansTextChunks,
  sqlExistsScansMvpTopicDocs,
  sqlUsesPagedOcrTables,
  sqlHasOcrPagePartitionFilter,
  sqlReferencedTableNames,
} from "../warehouse-search-sql";
import { cleanSqlDateExpr } from "../archival-date";
import {
  DOCUMENT_ENTITY_MAP_MAX_ROWS,
  DOCUMENT_OCR_META_MAX_ROWS,
  DOCUMENT_TOPIC_MAP_MAX_ROWS,
  RELATED_DOCUMENT_LIMIT,
  documentReadIndexScanLimit,
} from "../document-read-hydrate";

const tables = {
  project: "jfk-vault",
  curatedDataset: "jfk_curated",
  mvpDataset: "jfk_mvp",
};

const topics = [
  { slug: "cia", table: "cia_docs" },
  { slug: "fbi", table: "fbi_docs" },
];

describe("warehouse search SQL cost envelope", () => {
  it("loads only detail columns from the bounded records index", () => {
    const sql = buildDocumentRecordIndexSql(tables, 60_001);
    const selected = sql.slice(sql.indexOf("SELECT ") + 7, sql.indexOf("FROM"))
      .split(",").map((column) => column.trim());
    expect(selected).toEqual(DOCUMENT_DETAIL_COLUMNS.map((column) => `r.${column}`));
    expect(sql).not.toContain("r.*");
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sql).toContain("FROM `jfk-vault.jfk_curated.jfk_records` AS r");
    expect(sql).toMatch(/LIMIT 60001$/);
  });

  it("keeps document search off OCR chunk tables and off SELECT r.*", () => {
    const sql = buildDocumentSearchSql(tables, "WHERE match_confidence IS NOT NULL", 50, 0);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
    expect(sqlSelectsReleaseHistory(sql)).toBe(false);
    expect(sql).toContain("UNNEST(@ocrHitIds)");
    expect(sql).toContain("STRPOS(LOWER(r.title), LOWER(@qNorm)) > 0");
    expect(sql).toContain("STRPOS(LOWER(r.description), LOWER(@qNorm)) > 0");
    expect(sql).not.toMatch(/@qLike|\bLIKE\b/i);
    for (const column of SEARCH_DOCUMENT_COLUMNS) {
      expect(sql).toContain(`r.${column}`);
    }
    const matchedSql = buildQueryMatchedDocumentsSql(tables);
    expect(matchedSql).toContain("STRPOS(LOWER(r.title), LOWER(@qNorm)) > 0");
    expect(matchedSql).toContain("STRPOS(LOWER(r.description), LOWER(@qNorm)) > 0");
    expect(matchedSql).not.toMatch(/@qLike|\bLIKE\b/i);
  });

  it("loads OCR document ids with one exact token predicate", () => {
    const sql = buildOcrHitDocumentIdSql(tables, 1);
    expect(sqlUsesOcrTokenTable(sql)).toBe(true);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sql).toContain("token = @ocrTok0");
    expect(sql).not.toMatch(/LIKE|INTERSECT|[<>]|@ocrTok\d+End/i);
    expect(sql).toContain(`LIMIT ${OCR_HIT_DOCUMENT_ID_LIMIT}`);
  });

  it("intersects two exact token branches", () => {
    const sql = buildOcrHitDocumentIdSql(tables, 2);
    expect(sql).toMatch(/token = @ocrTok0\b[\s\S]*INTERSECT DISTINCT[\s\S]*token = @ocrTok1\b/);
    expect(sql).not.toMatch(/[<>]|@ocrTok\d+End/);
    expect(sql).toContain(`LIMIT ${OCR_HIT_DOCUMENT_ID_LIMIT}`);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
  });

  it("selects from an empty array when no OCR tokens are supplied", () => {
    const sql = buildOcrHitDocumentIdSql(tables, 0);
    expect(sql).toContain("UNNEST(CAST([] AS ARRAY<STRING>)) AS document_id");
    expect(sqlUsesOcrTokenTable(sql)).toBe(false);
    expect(sql).not.toContain("@ocrTok");
  });

  it("bounds OCR hit document ids well above current corpus coverage", () => {
    expect(OCR_HIT_DOCUMENT_ID_LIMIT).toBeGreaterThan(2165);
  });

  it("loads mention excerpts from the thin card table, never fat OCR bodies", () => {
    const sql = buildMentionSearchSql(
      tables,
      "r.agency IN UNNEST(@agencies)",
      ["104-10004-10143", "124-10158-10023"],
      50,
      0,
    );
    expect(sqlUsesCardExcerpts(sql)).toBe(true);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sql).not.toMatch(/\bLIKE\b/i);
    expect(sql).toContain("'104-10004-10143'");
    expect(sqlHasSelectiveDocumentIdFilter(sql)).toBe(true);
  });

  it("does not touch fat OCR tables when mention has no document ids", () => {
    const sql = buildMentionSearchSql(tables, "", [], 50, 0);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlUsesCardExcerpts(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
  });

  it("loads result-page snippets from the thin card table, never fat OCR bodies", () => {
    const sql = buildOcrSnippetSql(tables, ["104-10004-10143", "124-10158-10023"]);
    expect(sqlUsesCardExcerpts(sql)).toBe(true);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sql).not.toMatch(/\bLIKE\b/i);
    expect(sql).toContain("'104-10004-10143'");
  });

  it("does not read the thin or fat OCR tables when the snippet page is empty", () => {
    const sql = buildOcrSnippetSql(tables, []);
    expect(sqlUsesCardExcerpts(sql)).toBe(false);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
  });

  it("treats UNNEST and subquery document_id filters as non-selective for OCR LIKE", () => {
    expect(
      sqlLikeScansOcrWithoutDocumentIdFilter(
        "SELECT chunk_text FROM search_ocr_chunks WHERE document_id IN UNNEST(@documentIds) AND LOWER(chunk_text) LIKE @qLike",
      ),
    ).toBe(true);
    expect(
      sqlLikeScansOcrWithoutDocumentIdFilter(
        "SELECT chunk_text FROM search_ocr_chunks WHERE document_id IN (SELECT document_id FROM tokens) AND LOWER(chunk_text) LIKE @qLike",
      ),
    ).toBe(true);
    expect(
      sqlLikeScansOcrWithoutDocumentIdFilter(
        "SELECT chunk_text FROM search_ocr_chunks WHERE document_id IN ('104-10004-10143') AND LOWER(chunk_text) LIKE @qLike",
      ),
    ).toBe(false);
  });

  it("quotes only safe document id literals", () => {
    expect(literalDocumentIds(["104-10004-10143", "'; DROP TABLE x; --"])).toEqual([
      "104-10004-10143",
    ]);
    expect(sqlDocumentIdInList("document_id", [])).toBe("FALSE");
  });

  it("reads document OCR meta without touching fat chunk bodies", () => {
    const sql = buildDocumentPageMetaSql(tables);
    expect(sqlUsesPagedOcrTables(sql)).toBe(true);
    expect(sql).toContain("search_ocr_page_meta");
    expect(sql).not.toMatch(/chunk_text/i);
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
  });

  it("reads the first-page plus last-label pages in one partitioned job", () => {
    const sql = buildDocumentPagesSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["search_ocr_pages"]);
    expect(sqlUsesPagedOcrTables(sql)).toBe(true);
    expect(sqlHasOcrPagePartitionFilter(sql)).toBe(true);
    expect(sqlHasSelectiveDocumentIdFilter(sql)).toBe(true);
    expect(sql).toContain("chunk_order IN UNNEST(@chunkOrders)");
    expect(sql).not.toMatch(/source_type/);
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sql).not.toMatch(/FARM_FINGERPRINT/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
  });

  it("reads document metadata from jfk_records only — no 10 MiB join tax", () => {
    const sql = buildDocumentReadBundleSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sqlReferencedTableNames(sql).length).toBeLessThanOrEqual(2);
    expect(sql).toContain("jfk_records");
    expect(sql).not.toContain("jfk_document_entity_map");
    expect(sqlUsesDocumentTopicMap(sql)).toBe(false);
    expect(sql).not.toContain("search_ocr_page_meta");
    expect(sql).not.toContain("search_ocr_pages");
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sql).not.toMatch(/chunk_embeddings/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlExistsScansMvpTopicDocs(sql)).toBe(false);
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
    expect(sql).toMatch(/document_id = @id/);
    expect(sql).not.toContain("AS related_rows");
    expect(sql).not.toMatch(/SELECT\s+r\.\*/);
    expect(sql).toContain("release_history");
    expect(sql).toContain("AS is_target");
  });

  it("keeps related ids on the same records table when they are already known", () => {
    const sql = buildDocumentReadBundleSql(tables, [
      "104-10004-10143",
      "124-10158-10023",
    ]);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sql).toContain("'104-10004-10143'");
    expect(sqlHasSelectiveDocumentIdFilter(sql)).toBe(true);
    expect(sql).not.toContain("jfk_document_entity_map");
    expect(sqlUsesDocumentTopicMap(sql)).toBe(false);
  });

  it("loads related cards from jfk_records only", () => {
    const sql = buildDocumentRelatedCardsSql(tables, ["104-10004-10143"]);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sqlSelectsReleaseHistory(sql)).toBe(false);
    expect(sql).toContain("'104-10004-10143'");
  });

  it("scans thin entity/topic/page-meta tables as full-index jobs, not per-page joins", () => {
    const entityLimit = documentReadIndexScanLimit(DOCUMENT_ENTITY_MAP_MAX_ROWS);
    const topicLimit = documentReadIndexScanLimit(DOCUMENT_TOPIC_MAP_MAX_ROWS);
    const ocrLimit = documentReadIndexScanLimit(DOCUMENT_OCR_META_MAX_ROWS);
    expect(sqlReferencedTableNames(buildDocumentEntityMapSql(tables, entityLimit))).toEqual([
      "jfk_document_entity_map",
    ]);
    expect(sqlReferencedTableNames(buildDocumentTopicMapAllSql(tables, topicLimit))).toEqual([
      "document_topic_map",
    ]);
    expect(
      sqlReferencedTableNames(buildDocumentOcrPageMetaIndexSql(tables, ocrLimit)),
    ).toEqual(["search_ocr_page_meta"]);
    expect(buildDocumentEntityMapSql(tables, entityLimit)).toContain("confidence");
    expect(buildDocumentEntityMapSql(tables, entityLimit)).not.toContain("match_text");
    expect(buildDocumentEntityMapSql(tables, entityLimit)).toContain(`LIMIT ${entityLimit}`);
    expect(buildDocumentTopicMapAllSql(tables, topicLimit)).toContain(`LIMIT ${topicLimit}`);
    expect(buildDocumentOcrPageMetaIndexSql(tables, ocrLimit)).toContain(`LIMIT ${ocrLimit}`);
    expect(buildDocumentOcrPageMetaIndexSql(tables, ocrLimit)).not.toMatch(/chunk_text/i);
  });

  it("falls back to a one-document entity-map job when the full index is over cap", () => {
    const sql = buildDocumentEntityFallbackSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_document_entity_map"]);
    expect(sql).toContain("WHERE document_id = @id");
    expect(sql).toContain("AS map_rows");
    expect(sql).toContain("AS related_ids");
    expect(sql).toContain(`LIMIT ${RELATED_DOCUMENT_LIMIT}`);
    expect(sql).not.toContain("jfk_records");
    expect(sql).not.toMatch(/search_ocr_chunks/i);
  });

  it("uses a records-only core alias when no related ids are known", () => {
    const sql = buildDocumentReadCoreSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sql).not.toContain("jfk_document_entity_map");
    expect(sqlUsesDocumentTopicMap(sql)).toBe(false);
    expect(sql).not.toContain("search_ocr_page_meta");
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
  });

  it("reads one document OCR page from the partitioned table, never fat bodies", () => {
    const sql = buildDocumentOnePageSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["search_ocr_pages"]);
    expect(sqlUsesPagedOcrTables(sql)).toBe(true);
    expect(sqlHasOcrPagePartitionFilter(sql)).toBe(true);
    expect(sqlHasSelectiveDocumentIdFilter(sql)).toBe(true);
    expect(sql).toContain("search_ocr_pages");
    expect(sql).toContain("doc_shard = @shard");
    expect(sql).toContain("chunk_order = @chunkOrder");
    expect(sql).toContain("chunk_id, chunk_order, chunk_text, page_label");
    expect(sql).not.toMatch(/source_type/);
    expect(sql).not.toMatch(/search_ocr_chunks/i);
    expect(sql).not.toMatch(/jfk_text_chunks/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sql).not.toMatch(/FARM_FINGERPRINT/i);
  });

  it("keeps identifier search on slim record columns", () => {
    const sql = buildIdentifierSearchSql(
      tables,
      "r.document_id = @qNorm",
      50,
      0,
    );
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
    expect(sqlSelectsReleaseHistory(sql)).toBe(false);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
  });

  it("matches normalized titles anywhere in one bounded records scan, grouped by agency and year", () => {
    const sql = buildTitleSearchSql(
      tables,
      "r.document_id IN (SELECT document_id FROM x)",
      25,
      50,
      { agencies: true, yearFrom: true, yearTo: true },
    ).replace(/\s+/g, " ");
    const t = String.raw`LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(r.title), r'\s*:', ':'), r'\s+', ' '))`;
    const agencySel = "r.agency IN UNNEST(@agencies)";
    const cleanDate = cleanSqlDateExpr("r.start_date");
    const yearSel =
      `(EXTRACT(YEAR FROM ${cleanDate}) >= @yearFrom AND EXTRACT(YEAR FROM ${cleanDate}) <= @yearTo)`;
    const fields = SEARCH_DOCUMENT_COLUMNS.map((column) => `r.${column} AS ${column}`);
    const rank = `CASE WHEN ${t} = @titleNorm THEN 0 WHEN STARTS_WITH(${t}, @titleNorm) THEN 1 ELSE 2 END`;

    expect(sql).toContain(
      `WHERE STRPOS(${t}, @titleNorm) > 0 AND r.document_id IN (SELECT document_id FROM x) GROUP BY agency, start_year`,
    );
    expect(sql).toContain(`EXTRACT(YEAR FROM ${cleanDate}) AS start_year`);
    expect(sql).toContain(`COUNTIF(${agencySel}) AS agency_selected_count`);
    expect(sql).toContain(`COUNTIF(${yearSel}) AS year_selected_count`);
    expect(sql).toContain(`COUNTIF((${agencySel}) AND ${yearSel}) AS selected_count`);
    expect(sql).toContain(
      `IF((${agencySel}) AND ${yearSel}, STRUCT(${fields.join(", ")}, ${rank} AS title_rank), NULL) IGNORE NULLS`,
    );
    expect(sql).toContain(
      `ORDER BY ${rank} ASC, ${cleanDate} DESC NULLS LAST, r.document_id ASC LIMIT 75 ) AS page_rows`,
    );
    // Agency and year selections gate counts only; they are not in WHERE.
    const where = sql.slice(sql.indexOf(" WHERE "));
    expect(where).not.toContain("@agencies");
    expect(where).not.toContain("@yearFrom");
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_records"]);
    expect(sql.match(/\bjfk_records\b/g)).toHaveLength(1);
    expect(sql).not.toMatch(/\bLIKE\b/i);
    expect(sqlUsesOcrTokenTable(sql)).toBe(false);
  });

  it("caps candidate rows per group and selects everything by default", () => {
    const sql = buildTitleSearchSql(tables, "", 25, TITLE_SEARCH_MAX_ROWS);
    expect(sql).toContain("COUNTIF(TRUE) AS agency_selected_count");
    expect(sql).toContain("COUNTIF((TRUE) AND TRUE) AS selected_count");
    expect(sql).toMatch(new RegExp(`\\bLIMIT ${TITLE_SEARCH_MAX_ROWS}\\b`));
    expect(sql).not.toContain("@agencies");
    expect(sql).not.toContain("@yearFrom");
  });

  it("scores query-scoped facet documents without scanning OCR text", () => {
    const sql = buildQueryMatchedDocumentsSql(tables);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sql).toContain("UNNEST(@ocrHitIds)");
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
    expect(sql).toMatch(/SELECT r\.document_id/);
  });

  it("loads filter-only facet documents from record metadata without OCR", () => {
    const sql = buildFilterOnlyDocumentsSql(tables);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sql).not.toMatch(/LIKE/i);
    expect(sql).toContain("CAST(NULL AS STRING) AS match_confidence");
  });

  it("loads document-page topic slugs from the thin map, never EXISTS on MVP docs", () => {
    const sql = buildDocumentTopicSlugsSql(tables);
    expect(sqlUsesDocumentTopicMap(sql)).toBe(true);
    expect(sqlExistsScansMvpTopicDocs(sql)).toBe(false);
    expect(sql).not.toMatch(/jfk_mvp/i);
    expect(sql).not.toMatch(/\bEXISTS\b/i);
    expect(sql).toContain("document_id = @id");
  });

  it("counts topic chips from the thin map, never fat MVP tables", () => {
    const sql = buildDocumentTopicCountSql(tables);
    expect(sqlUsesDocumentTopicMap(sql)).toBe(true);
    expect(sql).toMatch(/GROUP BY topic_slug/);
    expect(sqlExistsScansMvpTopicDocs(sql)).toBe(false);
    expect(sql).not.toMatch(/jfk_mvp/i);
    expect(sql).not.toMatch(/\bEXISTS\b/i);
  });

  it("restores topic display order after an unordered map fetch", () => {
    expect(
      sortTopicSlugsByDisplayOrder(
        ["fbi", "warren-commission", "cia"],
        ["warren-commission", "hsca", "cia", "fbi"],
      ),
    ).toEqual(["warren-commission", "cia", "fbi"]);
  });

  it("treats the retired document topic EXISTS union as a fat scan", () => {
    expect(
      sqlExistsScansMvpTopicDocs(
        `SELECT 'cia' AS slug FROM (SELECT 1) WHERE EXISTS (
           SELECT 1 FROM \`jfk-vault.jfk_mvp.cia_docs\` WHERE document_id = @id)`,
      ),
    ).toBe(true);
    expect(sqlExistsScansMvpTopicDocs(buildDocumentTopicSlugsSql(tables))).toBe(
      false,
    );
  });

  it("loads topic membership as document_id + slug, not SELECT * from MVP copies", () => {
    const sql = buildTopicMembershipSql(tables, topics);
    expect(sql).toContain("SELECT document_id, 'cia' AS topic_slug");
    expect(sql).not.toMatch(/SELECT\s+\*/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
  });

  it("loads entity-page mentions from card excerpts, never a regex chunk scan", () => {
    const sql = buildEntityMentionSnippetSql(tables, ["104-10004-10143"]);
    expect(sqlUsesCardExcerpts(sql)).toBe(true);
    expect(sqlRegexScansTextChunks(sql)).toBe(false);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
  });

  it("reads entity topic counts from the precomputed table", () => {
    const sql = buildEntityTopicCountsSql(tables);
    expect(sqlUsesEntityTopicCounts(sql)).toBe(true);
    expect(sqlReferencedTableNames(sql)).toEqual(["entity_topic_counts"]);
    expect(sqlReferencedTableNames(buildEntityDocumentsSql(tables))).toEqual([
      "jfk_document_entity_map",
      "jfk_records",
    ]);
    expect(sqlReferencedTableNames(buildEntityDocumentCountSql(tables))).toEqual(
      ["jfk_document_entity_map"],
    );
  });

  it("uses cheap COUNT(*) corpus topic aggregates instead of exploding MVP rows", () => {
    const sql = buildCorpusTopicFacetSql(tables, topics);
    expect(sql).toMatch(/COUNT\(\*\)/);
    expect(sql).not.toMatch(/LOWER\(.*LIKE/i);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
  });

  it("aggregates corpus agencies from records metadata only", () => {
    const sql = buildCorpusAgencyFacetSql(tables);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sql).toContain("GROUP BY agency");
  });

  it("scans jfk_records once for all corpus record facets with widened year bounds", async () => {
    const { buildCorpusRecordFacetsSql, buildCorpusYearFacetSql, buildMentionPassagesSql } = await import("../warehouse-search-sql");
    const facetsSql = buildCorpusRecordFacetsSql(tables);
    expect(sqlReferencedTableNames(facetsSql)).toEqual(["jfk_records"]);
    expect(sqlMentionsOcrChunks(facetsSql)).toBe(false);
    expect(facetsSql).toContain("BETWEEN 1935 AND 2026");
    expect(facetsSql).toContain("'release_set'");
    expect(facetsSql).toContain("'document_type'");
    expect(buildCorpusYearFacetSql(tables)).toContain("BETWEEN 1935 AND 2026");
    const passagesSql = buildMentionPassagesSql(tables, ["104-10004-10143"]);
    expect(passagesSql).toContain("ARRAY_CONCAT(");
    expect(passagesSql).toContain("REGEXP_REPLACE(m, r'[\\s\\v\\x{00a0}.-]+', '')");
    expect(passagesSql).toContain("r'\\b(?:ce|cd|wc|dp)[\\s\\v\\x{00a0}.-]+[0-9]{1,5}\\b'");
    expect(buildTitleSearchSql(tables, "", 20, 0, {}, "oldest")).toMatch(
      /ORDER BY CASE[\s\S]*END ASC NULLS LAST,/,
    );
    expect(buildTitleSearchSql(tables, "", 20, 0, {}, "newest")).toMatch(
      /ORDER BY CASE[\s\S]*END DESC NULLS LAST,/,
    );
  });
});
