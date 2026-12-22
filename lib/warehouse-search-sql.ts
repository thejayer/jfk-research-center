/**
 * BigQuery SQL builders for warehouse-backed search.
 *
 * Search jobs must stay under JFK_BQ_MAX_BYTES_BILLED (256 MiB in production).
 * Document search must not scan jfk_text_chunks or search_ocr_chunks bodies.
 * OCR document IDs come from the token table (sql/33). Card snippets and
 * mention candidates come from search_ocr_card_excerpts (sql/34). Verified
 * hits use a single shard-pruned page lookup per results page. Document
 * reader pages come from search_ocr_page_meta + search_ocr_pages (sql/35).
 * Document topic chips come from document_topic_map (sql/36), not EXISTS
 * over jfk_mvp.*_docs. Entity pages read jfk_document_entity_map (sql/13)
 * plus search_ocr_card_excerpts (sql/34) and entity_topic_counts (sql/52);
 * they must not REGEXP_CONTAINS jfk_text_chunks or COUNT(*) the MVP
 * collection copies. The document-page bundle reads jfk_records only;
 * entity/topic/page-meta are hydrated from thin full-table caches.
 * Record jobs select only the card columns — never r.* / release_history.
 */

import type { SearchSort } from "./api-types";
import { cleanSqlDateExpr } from "./archival-date";
import { RELATED_DOCUMENT_LIMIT } from "./document-read-hydrate";
import { normalizedDocumentTypeSql } from "./search-document-types";
import { SEARCH_FACET_YEAR_BOUNDS } from "./search-facets";

export type WarehouseTableRef = {
  project: string;
  curatedDataset: string;
  mvpDataset: string;
};

export type TopicTableRef = {
  slug: string;
  table: string;
};

/** Columns needed to render a search result card. Not r.* / release_history. */
export const SEARCH_DOCUMENT_COLUMNS = [
  "document_id",
  "naid",
  "title",
  "description",
  "record_group",
  "agency",
  "start_date",
  "document_type",
  "has_ocr",
  "release_set",
] as const;

/**
 * Columns needed to render /api/document detail (including the release
 * strip). Related-document cards stay on SEARCH_DOCUMENT_COLUMNS.
 */
export const DOCUMENT_DETAIL_COLUMNS = [
  ...SEARCH_DOCUMENT_COLUMNS,
  "collection_name",
  "end_date",
  "release_date",
  "source_url",
  "thumbnail_url",
  "digital_object_url",
  "has_digital_object",
  "num_pages",
  "pages_released",
  "withholding_status",
  "release_history",
] as const;

export function recordsTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.jfk_records\``;
}

export function chunksTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.jfk_text_chunks\``;
}

export function ocrTokenTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.search_ocr_document_tokens\``;
}

export function ocrChunksTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.search_ocr_chunks\``;
}

export function ocrCardExcerptsTable({
  project,
  curatedDataset,
}: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.search_ocr_card_excerpts\``;
}

export function ocrPageMetaTable({
  project,
  curatedDataset,
}: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.search_ocr_page_meta\``;
}

export function ocrPagesTable({
  project,
  curatedDataset,
}: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.search_ocr_pages\``;
}

export function documentTopicMapTable({
  project,
  curatedDataset,
}: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.document_topic_map\``;
}

export function entityMapTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.jfk_document_entity_map\``;
}

export function entityTopicCountsTable({
  project,
  curatedDataset,
}: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.entity_topic_counts\``;
}

export function entitiesTable({ project, curatedDataset }: WarehouseTableRef): string {
  return `\`${project}.${curatedDataset}.jfk_entities\``;
}

/** Graph links mean shared records with the same confidence rule as the edge. */
export function entityDocumentFilterSql(
  tables: WarehouseTableRef,
  graphMatch = false,
): string {
  return `SELECT document_id FROM ${entityMapTable(tables)}
      WHERE entity_id IN UNNEST(@entities)${graphMatch ? `
        AND confidence IN ('high', 'medium')
      GROUP BY document_id
      HAVING COUNT(DISTINCT entity_id) = ARRAY_LENGTH(@entities)` : ""}`;
}

export function searchDocumentSelectSql(alias = "r"): string {
  return SEARCH_DOCUMENT_COLUMNS.map((column) => `${alias}.${column}`).join(",\n              ");
}

export function documentDetailSelectSql(alias = "t"): string {
  return DOCUMENT_DETAIL_COLUMNS.map((column) => `${alias}.${column}`).join(",\n              ");
}

/**
 * Caps OCR-hit document IDs passed as `@ocrHitIds` on later jobs.
 * Corpus OCR coverage is ~2,165 unique RIFs; 10k is well above that
 * so ranking is unchanged for real queries while staying far under
 * BigQuery's 10 MB request-body limit.
 */
export const OCR_HIT_DOCUMENT_ID_LIMIT = 10_000;

/**
 * NAID / RIF-shaped ids we are willing to interpolate as BigQuery
 * string literals. `IN UNNEST(@documentIds)` does not cluster-prune
 * `search_ocr_chunks`; a literal `IN ('104-…', …)` does.
 */
export const DOCUMENT_ID_LITERAL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function literalDocumentIds(documentIds: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of documentIds) {
    const id = raw.trim();
    if (!DOCUMENT_ID_LITERAL_PATTERN.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= OCR_HIT_DOCUMENT_ID_LIMIT) break;
  }
  return out;
}

export function sqlDocumentIdInList(
  column: string,
  documentIds: readonly string[],
): string {
  const ids = literalDocumentIds(documentIds);
  if (ids.length === 0) return "FALSE";
  return `${column} IN (${ids.map((id) => `'${id}'`).join(", ")})`;
}

function ocrTokenDocumentIdSubquery(
  tables: WarehouseTableRef,
  tokenCount: number,
): string {
  if (tokenCount <= 0) {
    return `SELECT document_id FROM UNNEST(CAST([] AS ARRAY<STRING>)) AS document_id`;
  }
  if (tokenCount === 1) {
    return `SELECT document_id
          FROM ${ocrTokenTable(tables)}
         WHERE token = @ocrTok0
         GROUP BY document_id
         LIMIT ${OCR_HIT_DOCUMENT_ID_LIMIT}`;
  }
  const branches = Array.from({ length: tokenCount }, (_, index) => {
    return `SELECT document_id
          FROM ${ocrTokenTable(tables)}
         WHERE token = @ocrTok${index}
         GROUP BY document_id`;
  });
  return `SELECT document_id FROM (
        ${branches.join("\n        INTERSECT DISTINCT\n        ")}
        )
        LIMIT ${OCR_HIT_DOCUMENT_ID_LIMIT}`;
}

/**
 * OCR-hit document IDs from the clustered token table.
 * `tokenCount` must match the number of @ocrTokN params.
 */
export function buildOcrHitDocumentIdSql(
  tables: WarehouseTableRef,
  tokenCount = 1,
): string {
  return `SELECT document_id
     FROM (${ocrTokenDocumentIdSubquery(tables, tokenCount)})`;
}

/**
 * Top documents for an entity page from the precomputed document map.
 * Card columns only — never r.* / release_history / jfk_text_chunks.
 */
export function buildEntityDocumentsSql(tables: WarehouseTableRef): string {
  return `SELECT ${searchDocumentSelectSql("r")},
              m.confidence, m.match_source, m.score
         FROM ${recordsTable(tables)} r
         JOIN ${entityMapTable(tables)} m
           USING (document_id)
        WHERE m.entity_id = @slug
        ORDER BY m.score DESC, ${cleanSqlDateExpr("r.start_date")} DESC NULLS LAST
        LIMIT 12`;
}

/** Document membership count from the entity map, not OCR. */
export function buildEntityDocumentCountSql(tables: WarehouseTableRef): string {
  return `SELECT COUNT(*) AS n
         FROM ${entityMapTable(tables)}
        WHERE entity_id = @slug`;
}

/**
 * Per-collection counts for one entity. sql/52 is a manual apply; the
 * read path must degrade when this table is missing rather than COUNT(*)
 * the full-width jfk_mvp.*_docs copies.
 */
export function buildEntityTopicCountsSql(tables: WarehouseTableRef): string {
  return `SELECT topic_slug AS slug, document_count AS n
         FROM ${entityTopicCountsTable(tables)}
        WHERE entity_id = @slug`;
}

/**
 * Precomputed OCR windows for entity mention excerpts. Must not scan
 * jfk_text_chunks / search_ocr_chunks and must not REGEXP_CONTAINS.
 */
export function buildEntityMentionSnippetSql(
  tables: WarehouseTableRef,
  documentIds: readonly string[] = [],
): string {
  const idFilter = sqlDocumentIdInList("document_id", documentIds);
  if (idFilter === "FALSE") {
    return `SELECT CAST(NULL AS STRING) AS document_id,
              CAST(NULL AS STRING) AS excerpt,
              CAST(NULL AS INT64) AS chunk_order,
              CAST(NULL AS STRING) AS page_label
     WHERE FALSE`;
  }
  return `SELECT document_id, excerpt, chunk_order, page_label
     FROM ${ocrCardExcerptsTable(tables)}
    WHERE ${idFilter}`;
}

/** OCR snippets for a page of already-selected documents. */
export function buildOcrSnippetSql(
  tables: WarehouseTableRef,
  documentIds: readonly string[] = [],
): string {
  const idFilter = sqlDocumentIdInList("document_id", documentIds);
  if (idFilter === "FALSE") {
    return `SELECT CAST(NULL AS STRING) AS document_id, CAST(NULL AS STRING) AS hit_text
     WHERE FALSE`;
  }
  return `SELECT document_id, excerpt AS hit_text
     FROM ${ocrCardExcerptsTable(tables)}
    WHERE ${idFilter}`;
}

type PhraseSearch = import("./api-types").PhraseSearch;

export function buildDocumentMatchConfidenceSql(phrase?: PhraseSearch): string {
  if (phrase) {
    // Literal substring search, including punctuation and SQL wildcard characters.
    return `CASE
          WHEN @qNorm = '' THEN CAST(NULL AS STRING)
          ${phrase.field === "description" ? "" : "WHEN STRPOS(LOWER(r.title), LOWER(@qNorm)) > 0 THEN 'high'"}
          ${phrase.field === "title" ? "" : "WHEN STRPOS(LOWER(r.description), LOWER(@qNorm)) > 0 THEN 'medium'"}
        END`;
  }
  return `CASE
          WHEN @qNorm = '' THEN CAST(NULL AS STRING)
          WHEN STRPOS(LOWER(r.title), LOWER(@qNorm)) > 0 THEN 'high'
          WHEN STRPOS(LOWER(r.description), LOWER(@qNorm)) > 0 THEN 'medium'
          WHEN r.document_id IN UNNEST(@ocrHitIds) THEN 'low'
        END`;
}

/**
 * Score and page document matches from jfk_records only.
 * OCR hits arrive as @ocrHitIds so this job does not scan jfk_text_chunks.
 */
export function buildDocumentSearchSql(
  tables: WarehouseTableRef,
  whereSql: string,
  limit: number,
  offset: number,
  phrase?: PhraseSearch,
  sort?: SearchSort,
): string {
  const effectiveSort = sort ?? phrase?.sort ?? "relevance";
  return `WITH scored AS (
         SELECT ${searchDocumentSelectSql("r")},
                ${buildDocumentMatchConfidenceSql(phrase)} AS match_confidence
           FROM ${recordsTable(tables)} r
       )
       SELECT scored.*, COUNT(*) OVER() AS total_count
         FROM scored
        ${whereSql}
        ORDER BY ${effectiveSort !== "relevance"
          ? `${cleanSqlDateExpr("start_date")} ${effectiveSort === "oldest" ? "ASC" : "DESC"} NULLS LAST, document_id ASC`
          : `
          CASE match_confidence
            WHEN 'high' THEN 0
            WHEN 'medium' THEN 1
            WHEN 'low' THEN 2
            ELSE 3
          END,
          ${cleanSqlDateExpr("start_date")} DESC NULLS LAST, document_id ASC`}
        LIMIT ${Number(limit)} OFFSET ${Number(offset)}`;
}

export function buildDocumentSearchCountSql(
  tables: WarehouseTableRef,
  whereSql: string,
  phrase?: PhraseSearch,
): string {
  return `WITH scored AS (
         SELECT ${searchDocumentSelectSql("r")},
                ${buildDocumentMatchConfidenceSql(phrase)} AS match_confidence
           FROM ${recordsTable(tables)} r
       )
       SELECT COUNT(*) AS n
         FROM scored
        ${whereSql}`;
}

export function buildQueryMatchedDocumentsSql(tables: WarehouseTableRef, phrase?: PhraseSearch): string {
  return `SELECT r.document_id,
              r.agency,
              r.start_date,
              r.release_set,
              r.document_type,
              ${buildDocumentMatchConfidenceSql(phrase)} AS match_confidence
         FROM ${recordsTable(tables)} r
        WHERE ${buildDocumentMatchConfidenceSql(phrase)} IS NOT NULL`;
}

/** Filter-only searches have no text query; score every record's metadata. */
export function buildFilterOnlyDocumentsSql(tables: WarehouseTableRef): string {
  return `SELECT r.document_id,
              r.agency,
              r.start_date,
              r.release_set,
              r.document_type,
              CAST(NULL AS STRING) AS match_confidence
         FROM ${recordsTable(tables)} r`;
}

export function buildMentionSearchSql(
  tables: WarehouseTableRef,
  whereSql: string,
  documentIds: readonly string[],
  limit: number,
  offset: number,
): string {
  const idFilter = sqlDocumentIdInList("e.document_id", documentIds);
  if (idFilter === "FALSE") {
    return `SELECT CAST(NULL AS STRING) AS document_id,
              CAST(NULL AS STRING) AS naid,
              CAST(NULL AS STRING) AS title,
              CAST(NULL AS STRING) AS agency,
              CAST(NULL AS STRING) AS description,
              CAST(NULL AS STRING) AS document_type,
              CAST(NULL AS INT64) AS doc_shard,
              CAST(0 AS INT64) AS total_count
         WHERE FALSE`;
  }
  const extraWhere = whereSql.trim() ? `AND ${whereSql}` : "";
  return `SELECT r.document_id, r.naid, r.title,
              r.agency, r.description, r.document_type,
              MOD(ABS(FARM_FINGERPRINT(e.document_id)), 256) AS doc_shard,
              COUNT(*) OVER() AS total_count
         FROM ${ocrCardExcerptsTable(tables)} e
         JOIN ${recordsTable(tables)} r
           USING (document_id)
        WHERE ${idFilter}
          ${extraWhere}
        ORDER BY e.document_id, e.chunk_order
        LIMIT ${Number(limit)} OFFSET ${Number(offset)}`;
}

/** One exact-token passage per displayed document. Keep document pagination
 * independent of how many hits occur in a file. Never scan the legacy corpus. */
export function buildMentionPassagesSql(
  tables: WarehouseTableRef,
  documentIds: readonly string[],
): string {
  if (!documentIds.length || documentIds.length > 200) {
    throw new RangeError("Expected a single mention result page");
  }
  return `SELECT document_id, chunk_id, chunk_order, chunk_text, page_label
          FROM ${ocrPagesTable(tables)}
         WHERE doc_shard IN UNNEST(@shards)
           AND ${sqlDocumentIdInList("document_id", documentIds)}
           AND NOT EXISTS (
             SELECT 1 FROM UNNEST(@tokens) AS wanted
             WHERE wanted NOT IN UNNEST(ARRAY_CONCAT(
               REGEXP_EXTRACT_ALL(LOWER(chunk_text), r'[a-z0-9]{3,}'),
               ARRAY(
                 SELECT REGEXP_REPLACE(m, r'[\\s\\v\\x{00a0}.-]+', '')
                 FROM UNNEST(REGEXP_EXTRACT_ALL(LOWER(chunk_text), r'\\b(?:ce|cd|wc|dp)[\\s\\v\\x{00a0}.-]+[0-9]{1,5}\\b')) AS m
               )
             ))
           )
       QUALIFY ROW_NUMBER() OVER (
         PARTITION BY document_id ORDER BY chunk_order, chunk_id
       ) = 1`;
}

export function buildMentionSearchCountSql(
  tables: WarehouseTableRef,
  whereSql: string,
  documentIds: readonly string[],
): string {
  const idFilter = sqlDocumentIdInList("e.document_id", documentIds);
  if (idFilter === "FALSE") {
    return `SELECT CAST(0 AS INT64) AS n WHERE FALSE`;
  }
  const extraWhere = whereSql.trim() ? `AND ${whereSql}` : "";
  return `SELECT COUNT(*) AS n
         FROM ${ocrCardExcerptsTable(tables)} e
         JOIN ${recordsTable(tables)} r
           USING (document_id)
        WHERE ${idFilter}
          ${extraWhere}`;
}

/**
 * Thin per-document OCR bounds. No chunk_text — this job must stay at
 * the on-demand 10 MiB floor even if the table is fully scanned.
 */
export function buildDocumentPageMetaSql(tables: WarehouseTableRef): string {
  return `SELECT document_id, chunk_count, first_chunk_order, last_chunk_order, doc_shard
         FROM ${ocrPageMetaTable(tables)}
        WHERE document_id = @id
        LIMIT 1`;
}

/**
 * One OCR page. `doc_shard = @shard` is required so BigQuery can prune
 * the RANGE-partitioned table. Do not compute the shard only from
 * FARM_FINGERPRINT(@id) in this WHERE — that does not reliably prune.
 */
export function buildDocumentOnePageSql(tables: WarehouseTableRef): string {
  return `SELECT chunk_id, chunk_order, chunk_text, page_label,
              prev_chunk_order, next_chunk_order
         FROM ${ocrPagesTable(tables)}
        WHERE doc_shard = @shard
          AND document_id = @id
          AND chunk_order = @chunkOrder
        LIMIT 1`;
}

/**
 * One or two OCR pages in a single partitioned job (requested page plus
 * the last page when the reader needs `ocrLastPageLabel`). Same prune
 * rules as {@link buildDocumentOnePageSql}.
 */
export function buildDocumentPagesSql(tables: WarehouseTableRef): string {
  return `SELECT chunk_id, chunk_order, chunk_text, page_label,
              prev_chunk_order, next_chunk_order
         FROM ${ocrPagesTable(tables)}
        WHERE doc_shard = @shard
          AND document_id = @id
          AND chunk_order IN UNNEST(@chunkOrders)`;
}

/** Thin records index for document reads; excludes OCR and chunk tables. */
export function buildDocumentRecordIndexSql(
  tables: WarehouseTableRef,
  limit: number,
): string {
  return `SELECT ${documentDetailSelectSql("r")}
         FROM ${recordsTable(tables)} AS r
        LIMIT ${Number(limit)}`;
}

/**
 * One warehouse job for the public document payload except OCR body.
 *
 * Reads `jfk_records` only. Each extra table in the same job is another
 * on-demand 10 MiB floor, so entity rows, related cards, topic slugs,
 * and page-meta are hydrated in-process from thin full-table caches
 * (see {@link buildDocumentEntityMapSql}).
 *
 * Optional `relatedIds` are already-ranked neighbors included in this
 * same records scan so a warm instance does not pay a second 10 MiB
 * floor for related cards. Does not read search_ocr_chunks,
 * jfk_text_chunks, or embeddings.
 */
export function buildDocumentReadBundleSql(
  tables: WarehouseTableRef,
  relatedIds: readonly string[] = [],
): string {
  const relatedFilter = sqlDocumentIdInList("r.document_id", relatedIds);
  return `SELECT ${documentDetailSelectSql("r")},
              IF(r.document_id = @id OR CAST(r.naid AS STRING) = @id, TRUE, FALSE) AS is_target
         FROM ${recordsTable(tables)} r
        WHERE r.document_id = @id
           OR CAST(r.naid AS STRING) = @id
           OR ${relatedFilter}
        ORDER BY IF(r.document_id = @id OR CAST(r.naid AS STRING) = @id, 0, 1),
                 r.document_id`;
}

/**
 * Same records-only job as {@link buildDocumentReadBundleSql} without
 * related ids. Kept as a named alias for the older optional-table
 * fallback path.
 */
export function buildDocumentReadCoreSql(tables: WarehouseTableRef): string {
  return buildDocumentReadBundleSql(tables);
}

/**
 * Slim related-document cards from jfk_records. Used only when the
 * first records job could not include neighbors (NAID lookup).
 */
export function buildDocumentRelatedCardsSql(
  tables: WarehouseTableRef,
  documentIds: readonly string[],
): string {
  const idFilter = sqlDocumentIdInList("r.document_id", documentIds);
  if (idFilter === "FALSE") {
    return `SELECT ${searchDocumentSelectSql("r")}
         FROM ${recordsTable(tables)} r
        WHERE FALSE`;
  }
  return `SELECT ${searchDocumentSelectSql("r")}
         FROM ${recordsTable(tables)} r
        WHERE ${idFilter}`;
}

/** Full entity-map scan — one 10 MiB floor, then in-process lookups. */
export function buildDocumentEntityMapSql(
  tables: WarehouseTableRef,
  limit: number,
): string {
  return `SELECT document_id, entity_id, confidence, match_source
         FROM ${entityMapTable(tables)}
        LIMIT ${Number(limit)}`;
}

/** Full topic-map scan — one 10 MiB floor, then in-process lookups. */
export function buildDocumentTopicMapAllSql(
  tables: WarehouseTableRef,
  limit: number,
): string {
  return `SELECT document_id, topic_slug
         FROM ${documentTopicMapTable(tables)}
        LIMIT ${Number(limit)}`;
}

/** Full page-meta scan — one 10 MiB floor, then in-process lookups. */
export function buildDocumentOcrPageMetaIndexSql(
  tables: WarehouseTableRef,
  limit: number,
): string {
  return `SELECT document_id, chunk_count, first_chunk_order, last_chunk_order, doc_shard
         FROM ${ocrPageMetaTable(tables)}
        LIMIT ${Number(limit)}`;
}

/**
 * One-document entity rows + related ids from the entity map only.
 * Used when the full-table index is over its memory cap.
 */
export function buildDocumentEntityFallbackSql(
  tables: WarehouseTableRef,
): string {
  return `WITH map_rows AS (
         SELECT entity_id, confidence, match_source
           FROM ${entityMapTable(tables)}
          WHERE document_id = @id
       )
       SELECT ARRAY(SELECT AS STRUCT entity_id, confidence, match_source
                      FROM map_rows) AS map_rows,
              ARRAY(SELECT AS STRUCT m.document_id, COUNT(*) AS shared
                      FROM ${entityMapTable(tables)} m
                      JOIN map_rows USING (entity_id)
                     WHERE m.document_id != @id
                     GROUP BY m.document_id
                     ORDER BY shared DESC, m.document_id
                     LIMIT ${Number(RELATED_DOCUMENT_LIMIT)}) AS related_ids`;
}

export function buildIdentifierSearchSql(
  tables: WarehouseTableRef,
  whereSql: string,
  limit: number,
  offset: number,
): string {
  return `SELECT ${searchDocumentSelectSql("r")},
              'high' AS match_confidence,
              COUNT(*) OVER() AS total_count
         FROM ${recordsTable(tables)} r
        WHERE ${whereSql}
        ORDER BY ${cleanSqlDateExpr("r.start_date")} DESC NULLS LAST
        LIMIT ${Number(limit)} OFFSET ${Number(offset)}`;
}

export const TITLE_SEARCH_MAX_ROWS = 1_000;

export type TitleSearchSelection = {
  /** Agency filter present: @agencies. */
  agencies?: boolean;
  /** Year filters present: @yearFrom / @yearTo. */
  yearFrom?: boolean;
  yearTo?: boolean;
};

/**
 * Title-shaped search in one jfk_records scan. Matches when the
 * normalized (see normalizeTitleQuery) lowercase title contains @titleNorm, ranked exact (0),
 * prefix (1), then elsewhere in the title (2).
 *
 * Rows are grouped by agency and start year. The agency and year selections
 * are not in WHERE; they only gate the counts and page rows, so the caller
 * can build self-excluding agency and year facets from the same result.
 * Each group returns at most offset+limit selected rows (capped at
 * TITLE_SEARCH_MAX_ROWS) for the caller to merge, sort and slice.
 */
export function buildTitleSearchSql(
  tables: WarehouseTableRef,
  whereSql: string,
  limit: number,
  offset: number,
  selection: TitleSearchSelection = {},
  sort: SearchSort = "relevance",
): string {
  // Same key as normalizeTitleQuery: no whitespace before a colon, other
  // whitespace runs collapsed, lowercase.
  const normalizedTitle = String.raw`LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(r.title), r'\s*:', ':'), r'\s+', ' '))`;
  const cleanStartDate = cleanSqlDateExpr("r.start_date");
  const titleRank = `CASE
                  WHEN ${normalizedTitle} = @titleNorm THEN 0
                  WHEN STARTS_WITH(${normalizedTitle}, @titleNorm) THEN 1
                  ELSE 2
                END`;
  const orderBy =
    sort === "oldest"
      ? `${cleanStartDate} ASC NULLS LAST, ${titleRank} ASC, r.document_id ASC`
      : sort === "newest"
        ? `${cleanStartDate} DESC NULLS LAST, ${titleRank} ASC, r.document_id ASC`
        : `${titleRank} ASC, ${cleanStartDate} DESC NULLS LAST, r.document_id ASC`;
  const agencySelected = selection.agencies ? "r.agency IN UNNEST(@agencies)" : "TRUE";
  const yearParts = [
    selection.yearFrom ? `EXTRACT(YEAR FROM ${cleanStartDate}) >= @yearFrom` : "",
    selection.yearTo ? `EXTRACT(YEAR FROM ${cleanStartDate}) <= @yearTo` : "",
  ].filter(Boolean);
  const yearSelected = yearParts.length ? `(${yearParts.join(" AND ")})` : "TRUE";
  const bothSelected = `(${agencySelected}) AND ${yearSelected}`;
  const rowCap = Math.max(
    0,
    Math.min(Number(offset) + Number(limit), TITLE_SEARCH_MAX_ROWS),
  );
  const fields = SEARCH_DOCUMENT_COLUMNS.map((column) => `r.${column} AS ${column}`);
  const extraWhere = whereSql.trim() ? `AND ${whereSql}` : "";
  return `SELECT r.agency AS agency,
              EXTRACT(YEAR FROM ${cleanStartDate}) AS start_year,
              COUNT(*) AS match_count,
              COUNTIF(${agencySelected}) AS agency_selected_count,
              COUNTIF(${yearSelected}) AS year_selected_count,
              COUNTIF(${bothSelected}) AS selected_count,
              ARRAY_AGG(
                IF(${bothSelected}, STRUCT(${fields.join(", ")}, ${titleRank} AS title_rank), NULL)
                IGNORE NULLS
                ORDER BY ${orderBy}
                LIMIT ${rowCap}
              ) AS page_rows
         FROM ${recordsTable(tables)} r
        WHERE STRPOS(${normalizedTitle}, @titleNorm) > 0
          ${extraWhere}
        GROUP BY agency, start_year`;
}

export function buildCorpusYearFacetSql(tables: WarehouseTableRef): string {
  const cleanDate = cleanSqlDateExpr("start_date");
  return `SELECT CAST(EXTRACT(YEAR FROM ${cleanDate}) AS STRING) AS y,
              COUNT(*) AS n
         FROM ${recordsTable(tables)}
        WHERE ${cleanDate} IS NOT NULL
          AND EXTRACT(YEAR FROM ${cleanDate}) BETWEEN ${SEARCH_FACET_YEAR_BOUNDS.min} AND ${SEARCH_FACET_YEAR_BOUNDS.max}
        GROUP BY y`;
}

export function buildCorpusAgencyFacetSql(tables: WarehouseTableRef): string {
  return `SELECT agency, COUNT(*) AS n
         FROM ${recordsTable(tables)}
        WHERE agency IS NOT NULL AND TRIM(agency) != ''
        GROUP BY agency`;
}

/** Single-scan corpus facets from jfk_records (year, agency, release_set, normalized document_type). */
export function buildCorpusRecordFacetsSql(tables: WarehouseTableRef): string {
  return `WITH base AS (
         SELECT agency,
                release_set,
                ${normalizedDocumentTypeSql("document_type")} AS doc_type,
                ${cleanSqlDateExpr("start_date")} AS clean_date
           FROM ${recordsTable(tables)}
       )
       SELECT 'year' AS kind,
              CAST(EXTRACT(YEAR FROM clean_date) AS STRING) AS val,
              COUNT(*) AS n
         FROM base
        WHERE clean_date IS NOT NULL
          AND EXTRACT(YEAR FROM clean_date) BETWEEN ${SEARCH_FACET_YEAR_BOUNDS.min} AND ${SEARCH_FACET_YEAR_BOUNDS.max}
        GROUP BY val
       UNION ALL
       SELECT 'agency' AS kind, agency AS val, COUNT(*) AS n
         FROM base
        WHERE agency IS NOT NULL AND TRIM(agency) != ''
        GROUP BY val
       UNION ALL
       SELECT 'release_set' AS kind, release_set AS val, COUNT(*) AS n
         FROM base
        WHERE release_set IS NOT NULL AND TRIM(release_set) != ''
        GROUP BY val
       UNION ALL
       SELECT 'document_type' AS kind, doc_type AS val, COUNT(*) AS n
         FROM base
        WHERE doc_type IS NOT NULL
        GROUP BY val`;
}

export function buildCorpusEntityFacetSql(tables: WarehouseTableRef): string {
  return `SELECT entity_id, COUNT(DISTINCT document_id) AS n
         FROM ${entityMapTable(tables)}
        GROUP BY entity_id`;
}

export function buildCorpusTopicFacetSql(
  tables: WarehouseTableRef,
  topics: readonly TopicTableRef[],
): string {
  return topics
    .map(
      (topic) =>
        `SELECT '${topic.slug}' AS slug, COUNT(*) AS n
         FROM \`${tables.project}.${tables.mvpDataset}.${topic.table}\``,
    )
    .join("\n UNION ALL ");
}

/**
 * Topic slugs for one document. Must not EXISTS-scan jfk_mvp.*_docs.
 */
export function buildDocumentTopicSlugsSql(tables: WarehouseTableRef): string {
  return `SELECT topic_slug AS slug
         FROM ${documentTopicMapTable(tables)}
        WHERE document_id = @id`;
}

/**
 * Per-slug document counts from the thin map. A full scan of ~47k
 * (document_id, slug) rows is the on-demand 10 MiB floor — not the
 * 110 MiB EXISTS/COUNT over full-width jfk_mvp.*_docs copies.
 */
export function buildDocumentTopicCountSql(tables: WarehouseTableRef): string {
  return `SELECT topic_slug AS slug, COUNT(*) AS n
         FROM ${documentTopicMapTable(tables)}
        GROUP BY topic_slug`;
}

export function sortTopicSlugsByDisplayOrder(
  slugs: readonly string[],
  displayOrder: readonly string[],
): string[] {
  return [...slugs].sort((a, b) => {
    const ai = displayOrder.indexOf(a);
    const bi = displayOrder.indexOf(b);
    return (ai === -1 ? displayOrder.length : ai) -
      (bi === -1 ? displayOrder.length : bi);
  });
}

/** document_id + slug only — never SELECT * from the full-width MVP copies. */
export function buildTopicMembershipSql(
  tables: WarehouseTableRef,
  topics: readonly TopicTableRef[],
): string {
  return topics
    .map(
      (topic) =>
        `SELECT document_id, '${topic.slug}' AS topic_slug
         FROM \`${tables.project}.${tables.mvpDataset}.${topic.table}\``,
    )
    .join("\n UNION ALL ");
}

export function buildEntityMembershipSql(tables: WarehouseTableRef): string {
  return `SELECT document_id, entity_id
     FROM ${entityMapTable(tables)}`;
}

export function sqlMentionsOcrChunks(sql: string): boolean {
  return /jfk_text_chunks/i.test(sql) || /search_ocr_chunks/i.test(sql);
}

export function sqlUsesCardExcerpts(sql: string): boolean {
  return /search_ocr_card_excerpts/i.test(sql);
}

export function sqlScansLegacyTextChunks(sql: string): boolean {
  return /jfk_text_chunks/i.test(sql);
}

export function sqlUsesOcrTokenTable(sql: string): boolean {
  return /search_ocr_document_tokens/i.test(sql);
}

export function sqlUsesPagedOcrTables(sql: string): boolean {
  return /search_ocr_pages/i.test(sql) || /search_ocr_page_meta/i.test(sql);
}

/** True when a page-body job can prune search_ocr_pages by shard. */
export function sqlHasOcrPagePartitionFilter(sql: string): boolean {
  return /doc_shard\s*=\s*@shard\b/i.test(sql);
}

export function sqlUsesDocumentTopicMap(sql: string): boolean {
  return /document_topic_map/i.test(sql);
}

export function sqlUsesEntityTopicCounts(sql: string): boolean {
  return /entity_topic_counts/i.test(sql);
}

/** True when a job runs a full-table alias regex over OCR bodies. */
export function sqlRegexScansTextChunks(sql: string): boolean {
  return /REGEXP_CONTAINS/i.test(sql) && /jfk_text_chunks/i.test(sql);
}

/**
 * Unique warehouse table names referenced as `project.dataset.table`.
 * Used by tests to keep document-page jobs at one or two table reads.
 */
export function sqlReferencedTableNames(sql: string): string[] {
  const names = new Set<string>();
  for (const match of sql.matchAll(
    /`[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.([A-Za-z0-9_]+)`/g,
  )) {
    names.add(match[1]);
  }
  return [...names].sort();
}

/** True when a job EXISTS-scans full-width jfk_mvp topic copies. */
export function sqlExistsScansMvpTopicDocs(sql: string): boolean {
  return /EXISTS\s*\(/i.test(sql) && /jfk_mvp\.\w+_docs/i.test(sql);
}

export function sqlSelectsStarFromRecords(sql: string): boolean {
  return /SELECT\s+r\.\*/i.test(sql);
}

export function sqlSelectsReleaseHistory(sql: string): boolean {
  return /release_history/i.test(sql);
}

/** True when a clustering-column filter is a literal IN list or equality. */
export function sqlHasSelectiveDocumentIdFilter(sql: string): boolean {
  return (
    /document_id\s+IN\s*\(\s*'[^']+'/i.test(sql) ||
    /document_id\s*=\s*@id\b/i.test(sql) ||
    /document_id\s*=\s*'[^']+'/i.test(sql)
  );
}

/**
 * True when a query LIKEs OCR text without a pruneable document_id
 * predicate. `IN UNNEST(@…)` and `IN (SELECT …)` do not count — those
 * are the live 128 MiB leak on search_ocr_chunks.
 */
export function sqlLikeScansOcrWithoutDocumentIdFilter(sql: string): boolean {
  if (!/chunk_text/i.test(sql) || !/\bLIKE\b/i.test(sql)) return false;
  if (/UNNEST\s*\(\s*@/i.test(sql)) return true;
  if (/document_id\s+IN\s*\(\s*SELECT\b/i.test(sql)) return true;
  return !sqlHasSelectiveDocumentIdFilter(sql);
}
