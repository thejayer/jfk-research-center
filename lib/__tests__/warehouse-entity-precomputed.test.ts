import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildEntityDocumentCountSql,
  buildEntityDocumentsSql,
  buildEntityMentionSnippetSql,
  buildEntityTopicCountsSql,
  sqlHasSelectiveDocumentIdFilter,
  sqlMentionsOcrChunks,
  sqlReferencedTableNames,
  sqlRegexScansTextChunks,
  sqlScansLegacyTextChunks,
  sqlSelectsReleaseHistory,
  sqlSelectsStarFromRecords,
  sqlUsesCardExcerpts,
  sqlUsesEntityTopicCounts,
} from "../warehouse-search-sql";

const tables = {
  project: "jfk-vault",
  curatedDataset: "jfk_curated",
  mvpDataset: "jfk_mvp",
};

const warehouseSource = readFileSync(
  new URL("../warehouse.ts", import.meta.url),
  "utf8",
);

function fetchEntitySource(): string {
  const start = warehouseSource.indexOf("async function fetchEntityMentionSnippets");
  const end = warehouseSource.indexOf("export async function fetchTopic");
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  return warehouseSource.slice(start, end);
}

describe("entity page warehouse path", () => {
  it("reads documents and counts from the entity map, not a regex OCR scan", () => {
    const fetchEntity = fetchEntitySource();
    expect(fetchEntity).toContain("buildEntityDocumentsSql");
    expect(fetchEntity).toContain("buildEntityDocumentCountSql");
    expect(fetchEntity).toContain("buildEntityMentionSnippetSql");
    expect(fetchEntity).toContain("fetchEntityMentionSnippets");
    expect(fetchEntity).toContain("readEntityTopicCounts");
    expect(fetchEntity).toContain("buildEntityTopicCountsSql");
    expect(fetchEntity).not.toMatch(/REGEXP_CONTAINS/);
    expect(fetchEntity).not.toMatch(/jfk_text_chunks/);
    expect(fetchEntity).not.toMatch(/search_ocr_chunks/);
    expect(fetchEntity).not.toMatch(/alias_regex/);
    expect(fetchEntity).not.toMatch(/mvpTable/);
    expect(fetchEntity).not.toMatch(/MVP_QUERYABLE_TOPIC_SLUGS/);
    expect(fetchEntity).not.toMatch(/jfk_mvp/);
  });

  it("degrades missing entity_topic_counts without retrying MVP COUNT joins", () => {
    const fetchEntity = fetchEntitySource();
    expect(fetchEntity).toContain("readEntityTopicCounts");
    expect(fetchEntity).toContain("topicCountsUnavailable: topicCountsRead.unavailable");
    expect(fetchEntity).toContain("mentionExcerptsFellBack: mentionSnippets.unavailable");
    expect(fetchEntity).not.toMatch(/SELECT COUNT\(\*\) AS n\s+FROM `\$\{PROJECT\}\.\$\{DATASET_MVP\}/);
    expect(fetchEntity).toContain("no regex scan");
    expect(readFileSync(new URL("../entity-topic-counts.ts", import.meta.url), "utf8")).toContain(
      "no mvp COUNT fallback",
    );
  });
});

describe("entity page SQL builders", () => {
  it("loads top documents from the entity map without fat OCR or r.*", () => {
    const sql = buildEntityDocumentsSql(tables);
    expect(sqlReferencedTableNames(sql).sort()).toEqual([
      "jfk_document_entity_map",
      "jfk_records",
    ]);
    expect(sqlSelectsStarFromRecords(sql)).toBe(false);
    expect(sqlSelectsReleaseHistory(sql)).toBe(false);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlRegexScansTextChunks(sql)).toBe(false);
    expect(sql).toContain("m.entity_id = @slug");
  });

  it("counts entity documents on the thin map", () => {
    const sql = buildEntityDocumentCountSql(tables);
    expect(sqlReferencedTableNames(sql)).toEqual(["jfk_document_entity_map"]);
    expect(sql).toContain("COUNT(*)");
    expect(sql).toContain("entity_id = @slug");
    expect(sql).not.toMatch(/jfk_mvp/);
  });

  it("reads per-collection counts from the precomputed table only", () => {
    const sql = buildEntityTopicCountsSql(tables);
    expect(sqlUsesEntityTopicCounts(sql)).toBe(true);
    expect(sqlReferencedTableNames(sql)).toEqual(["entity_topic_counts"]);
    expect(sql).toContain("entity_id = @slug");
    expect(sql).not.toMatch(/jfk_mvp/);
    expect(sql).not.toMatch(/COUNT\(\*\)/);
    expect(sqlRegexScansTextChunks(sql)).toBe(false);
  });

  it("loads mention windows from card excerpts for known document ids", () => {
    const sql = buildEntityMentionSnippetSql(tables, [
      "104-10004-10143",
      "124-10158-10023",
    ]);
    expect(sqlUsesCardExcerpts(sql)).toBe(true);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlScansLegacyTextChunks(sql)).toBe(false);
    expect(sqlRegexScansTextChunks(sql)).toBe(false);
    expect(sqlHasSelectiveDocumentIdFilter(sql)).toBe(true);
    expect(sql).not.toMatch(/REGEXP_CONTAINS/);
    expect(sql).toContain("'104-10004-10143'");
  });

  it("does not touch OCR tables when the entity has no documents", () => {
    const sql = buildEntityMentionSnippetSql(tables, []);
    expect(sqlUsesCardExcerpts(sql)).toBe(false);
    expect(sqlMentionsOcrChunks(sql)).toBe(false);
    expect(sqlRegexScansTextChunks(sql)).toBe(false);
  });
});

describe("sql/52 entity topic counts", () => {
  const sql = readFileSync(
    path.join(process.cwd(), "sql/52_entity_topic_counts.sql"),
    "utf8",
  );

  it("is documented as an explicit apply-script GO, not an automatic rebuild", () => {
    expect(sql).toMatch(/apply_entity_topic_counts\.sh/);
    expect(sql).toMatch(/explicit runtime GO/);
    expect(sql).toMatch(/create or replace table `jfk-vault\.jfk_curated\.entity_topic_counts`/i);
    expect(sql).toMatch(/cluster by entity_id,\s*topic_slug/i);
    expect(sql).toMatch(/Merge does not apply SQL/);
  });

  it("is not wired into the automatic warehouse rebuild", () => {
    const rebuild = readFileSync(
      path.join(process.cwd(), "scripts/rebuild_warehouse.sh"),
      "utf8",
    );
    expect(rebuild).toContain("sql/52_entity_topic_counts.sql is NOT in FILES");
    expect(rebuild).toContain("--apply-counts");
    expect(rebuild).toMatch(/APPLY_COUNTS=0/);
    expect(rebuild).not.toMatch(/"52_entity_topic_counts\.sql"/);
  });
});
