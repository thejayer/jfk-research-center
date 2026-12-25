import { publicationProbe } from "./reviewed-publications";
import { recordIdentifier } from "./record-identifier";
/**
 * BigQuery warehouse adapter.
 *
 * Replaces lib/mock-data.ts behind the API routes. Produces the same
 * response shapes declared in lib/api-types.ts so the UI does not change.
 *
 * Authentication:
 *   - In Cloud Run / GCE / Cloud Build, uses the attached service account
 *     via Application Default Credentials automatically.
 *   - For local development, run `gcloud auth application-default login`
 *     or set GOOGLE_APPLICATION_CREDENTIALS.
 *
 * Project & location:
 *   - Project id is read from JFK_BQ_PROJECT (defaults to "jfk-vault").
 *   - Dataset locations are fixed to "US" (where the tables live).
 */

import { BigQuery } from "@google-cloud/bigquery";
import { isRedirectOnlyTopicSlug } from "./topic-slugs";
import type {
  ConfidenceLevel,
  CorpusManifest,
  RedactionAction,
  RedactionActionType,
  RedactionDetection,
  RedactionDocDetail,
  RedactionQueueItem,
  RedactionQueueResponse,
  OcrProgressResponse,
  OcrReleaseProgress,
  OcrFailureItem,
  RedactionReviewStatus,
  DocumentCard,
  DocumentDetail,
  DocumentOcrPageResponse,
  DocumentResponse,
  OcrPage,
  EditorialFootnote,
  EntityCard,
  EntityDetail,
  EntityFact,
  EntityResponse,
  EntitySource,
  EstablishedFact,
  EstablishedFactCategory,
  EstablishedFactConfidence,
  EstablishedFactsIndex,
  BibliographyIndex,
  CaseTimelineCategory,
  CaseTimelineEvent,
  CaseTimelineIndex,
  CompareResponse,
  TimelineEvent,
  CitationEntry,
  CitationType,
  CooccurrenceGraph,
  CooccurrenceLink,
  CooccurrenceNode,
  CryptonymEntry,
  DealeyPlazaResponse,
  DealeyPlazaWitness,
  PhysicalEvidenceCard,
  PhysicalEvidenceCategory,
  PhysicalEvidenceDetail,
  PhysicalEvidenceIndex,
  ReleaseHistoryEntry,
  HomeResponse,
  MediaIndexResponse,
  MentionExcerpt,
  OpenQuestionThread,
  OpenQuestionsArticle,
  OpenQuestionsIndexResponse,
  OpenQuestionsTopicCard,
  OpenQuestionsTopicResponse,
  SearchResponse,
  SearchResult,
  SearchFilterInput,
  SearchSort,
  SearchFilters as SearchFacetData,
  TopicCard,
  TopicDetail,
  TopicResponse,
} from "./api-types";
import { ocrCoverageSentence } from "./corpus-coverage";
import { computeDealeyPlazaBounds } from "./dealey-plaza-bounds";
import {
  displayDocumentTitle,
  documentDisplayFields,
  documentReaderHref,
  normalizeWithholdingStatus,
} from "./document-reader";
import { formatDate } from "./format";
import { buildMediaIndexResponse } from "./media-assets";
import { addMediaAssetsToCooccurrenceGraph } from "./media-graph";
import {
  buildDocumentResponse,
  buildEntityCooccurrence,
  buildBibliographyIndex,
  buildCaseTimelineIndex,
  buildCompareResponse,
  buildDealeyPlazaResponse,
  buildEntityResponse,
  buildEstablishedFactsIndex,
  buildHomeResponse,
  buildCryptonymGlossary,
  buildOpenQuestionsIndex,
  buildOpenQuestionsTopic,
  buildPhysicalEvidenceIndex,
  buildPhysicalEvidenceItem,
  buildSearchResponse,
  buildTopicResponse,
  listEntities as listMockEntities,
  listTopics as listMockTopics,
  listDocuments as listMockDocuments,
  entityToCard as mockEntityToCard,
  topicToCard as mockTopicToCard,
} from "./mock-data";
import { normalizeSourceUrl } from "./source-urls";
import {
  isBigQueryBytesBilledExceeded,
  isBigQueryNotFound,
} from "./bigquery-errors";
import {
  isSemanticSearchDisabled,
  normalizeArchiveIdentifierQuery,
  readBigQueryMaximumBytesBilled,
} from "./cost-controls";
import {
  documentCacheKey,
  withDocumentCache,
} from "./document-cache";
import { searchCacheKey, withSearchCache } from "./search-cache";
import { normalizeTitleQuery, searchRoute } from "./search-title-query";
import {
  ocrLookupTokens,
  ocrTokenParams,
  passageMatchTokens,
} from "./search-tokens";
import {
  DOCUMENT_TYPE_LABELS,
  formatReleaseSetLabel,
  normalizeDocumentType,
  normalizedDocumentTypeSql,
} from "./search-document-types";
import { warehouseJobLabels } from "./warehouse-request-context";
import {
  denseSearchFacetYears,
  rankedFacetValues,
  searchFacetCountScope,
  searchFiltersForMode,
  semanticCandidateLimit,
  SEARCH_FACET_YEAR_BOUNDS,
} from "./search-facets";
import { aggregateQuerySearchFacets } from "./search-facet-aggregates";
import type { SearchFacetDocument } from "./search-facet-aggregates";
import {
  canonicalizeAgencyLabel,
  expandAgencyFilterValues,
  mergeAgencyCounts,
} from "./agency-aliases";
import {
  isOcrPageMetaTableUnavailable,
  markOcrPageMetaTableUnavailable,
  ocrPageMetaCache,
  type OcrPageMetaRecord,
} from "./ocr-page-meta-cache";
import { resolveOcrCitation } from "./ocr-citation";
import {
  DOCUMENT_ENTITY_MAP_MAX_ROWS,
  DOCUMENT_OCR_META_MAX_ROWS,
  DOCUMENT_READ_INDEX_TTL_MS,
  DOCUMENT_RECORD_INDEX_MAX_ROWS,
  DOCUMENT_TOPIC_MAP_MAX_ROWS,
  buildDocumentEntityGraph,
  buildDocumentRecordIndex,
  documentBundleFromRecordIndex,
  documentReadIndexScanLimit,
  isOverIndexCap,
  mapRowsForDocument,
  parseDocumentEntityFallbackRow,
  readTtlPromiseCache,
  relatedDocumentIdsFor,
  sortRelatedRows,
  type DocumentEntityGraph,
  type DocumentEntityMapRow,
  type DocumentMapRow as HydratedDocumentMapRow,
  type RelatedDocumentId,
  type TtlPromiseCache,
} from "./document-read-hydrate";
import { cleanSqlDateExpr, normalizeArchivalDate } from "./archival-date";
import {
  buildCorpusEntityFacetSql,
  buildCorpusRecordFacetsSql,
  buildCorpusTopicFacetSql,
  buildDocumentEntityFallbackSql,
  buildDocumentEntityMapSql,
  buildDocumentOcrPageMetaIndexSql,
  buildDocumentOnePageSql,
  buildDocumentPageMetaSql,
  buildDocumentPagesSql,
  buildDocumentReadBundleSql,
  buildDocumentRecordIndexSql,
  buildDocumentRelatedCardsSql,
  buildDocumentTopicCountSql,
  buildDocumentTopicMapAllSql,
  buildDocumentTopicSlugsSql,
  sortTopicSlugsByDisplayOrder,
  buildDocumentSearchCountSql,
  buildDocumentSearchSql,
  buildEntityDocumentCountSql,
  buildEntityDocumentsSql,
  buildEntityMentionSnippetSql,
  buildEntityTopicCountsSql,
  buildFilterOnlyDocumentsSql,
  buildIdentifierSearchSql,
  buildMentionSearchCountSql,
  buildMentionSearchSql,
  buildMentionPassagesSql,
  entityDocumentFilterSql,
  buildOcrHitDocumentIdSql,
  buildOcrSnippetSql,
  buildQueryMatchedDocumentsSql,
  buildTitleSearchSql,
  buildTopicMembershipSql,
  recordsTable,
  SEARCH_DOCUMENT_COLUMNS,
  TITLE_SEARCH_MAX_ROWS,
  type TopicTableRef,
  type WarehouseTableRef,
} from "./warehouse-search-sql";
import { mentionForDocument, type MentionPassage } from "./mention-passage";
import { readEntityTopicCounts } from "./entity-topic-counts";
import {
  textContainsAlias,
  windowExcerptAroundAlias,
} from "./excerpt-window";

const PROJECT = process.env.JFK_BQ_PROJECT || "jfk-vault";
const DATASET_CURATED = "jfk_curated";
const DATASET_MVP = "jfk_mvp";
const DATA_SOURCE = process.env.JFK_DATA_SOURCE?.toLowerCase();
const WAREHOUSE_TABLES: WarehouseTableRef = {
  project: PROJECT,
  curatedDataset: DATASET_CURATED,
  mvpDataset: DATASET_MVP,
};

function useMockData(): boolean {
  return DATA_SOURCE === "mock";
}

let _bq: BigQuery | null = null;
function bq(): BigQuery {
  if (!_bq) {
    _bq = new BigQuery({ projectId: PROJECT, location: "US" });
  }
  return _bq;
}

const DEFAULT_BQ_JOB_TIMEOUT_MS = 25_000;

function readBigQueryJobTimeoutMs(): number {
  const raw = process.env.JFK_BQ_JOB_TIMEOUT_MS;
  if (!raw || raw.trim() === "") return DEFAULT_BQ_JOB_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_BQ_JOB_TIMEOUT_MS;
  return Math.max(1_000, Math.min(120_000, Math.floor(parsed)));
}

async function query<T = Record<string, unknown>>(
  sql: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const maximumBytesBilled = readBigQueryMaximumBytesBilled();
  const types = bigQueryParamTypes(params);
  const [rows] = await bq().query({
    query: sql,
    params,
    location: "US",
    jobTimeoutMs: readBigQueryJobTimeoutMs(),
    labels: warehouseJobLabels(),
    ...(types ? { types } : {}),
    ...(maximumBytesBilled ? { maximumBytesBilled } : {}),
  });
  return rows as T[];
}

/** Empty arrays need an explicit BigQuery type or the job is rejected. */
function bigQueryParamTypes(
  params: Record<string, unknown>,
): Record<string, string | string[]> | undefined {
  const types: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(params)) {
    if (key === "notes" && value === null) {
      types[key] = "STRING";
    } else if (Array.isArray(value) && value.length === 0) {
      types[key] = ["STRING"];
    } else if (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every((item) => typeof item === "number")
    ) {
      types[key] = ["INT64"];
    }
  }
  return Object.keys(types).length > 0 ? types : undefined;
}

// ---------------------------------------------------------------------------
// Public corrections form — backed by sql/40.
// ---------------------------------------------------------------------------

export type CorrectionInsert = {
  submissionId: string;
  surface: string;
  targetId: string;
  issue: string;
  suggestedFix: string;
  submitterEmail: string;
  userAgent: string;
};

export async function insertCorrection(input: CorrectionInsert): Promise<void> {
  if (useMockData()) return;
  await query(
    `INSERT INTO \`${PROJECT}.${DATASET_CURATED}.corrections_submissions\`
       (submission_id, submitted_at, surface, target_id, issue,
        suggested_fix, submitter_email, status, user_agent, notes)
     VALUES
       (@submissionId, CURRENT_TIMESTAMP(), @surface, NULLIF(@targetId, ''), @issue,
        NULLIF(@suggestedFix, ''), NULLIF(@submitterEmail, ''), 'new', NULLIF(@userAgent, ''), CAST(NULL AS STRING))`,
    {
      submissionId: input.submissionId,
      surface: input.surface,
      targetId: input.targetId,
      issue: input.issue,
      suggestedFix: input.suggestedFix,
      submitterEmail: input.submitterEmail,
      userAgent: input.userAgent,
    },
  );
}

export type CorrectionStatus = "new" | "reviewing" | "resolved" | "rejected";

export type CorrectionRow = {
  submissionId: string;
  submittedAt: string;
  surface: string;
  targetId: string | null;
  issue: string;
  suggestedFix: string | null;
  submitterEmail: string | null;
  status: CorrectionStatus;
  notes: string | null;
};

export async function fetchCorrections(
  opts: { status?: CorrectionStatus; limit?: number } = {},
): Promise<{
  items: CorrectionRow[];
  counts: Record<CorrectionStatus, number>;
}> {
  const limit = Math.max(1, Math.min(500, opts.limit ?? 200));
  const whereSql = opts.status ? "WHERE status = @status" : "";
  const params: Record<string, unknown> = {};
  if (opts.status) params.status = opts.status;

  const [rowsRaw, countsRaw] = await Promise.all([
    query<{
      submission_id: string;
      submitted_at: { value: string } | string;
      surface: string;
      target_id: string | null;
      issue: string;
      suggested_fix: string | null;
      submitter_email: string | null;
      status: string;
      notes: string | null;
    }>(
      `SELECT submission_id, submitted_at, surface, target_id, issue,
              suggested_fix, submitter_email, status, notes
         FROM \`${PROJECT}.${DATASET_CURATED}.corrections_submissions\`
         ${whereSql}
        ORDER BY submitted_at DESC
        LIMIT ${Number(limit)}`,
      params,
    ),
    query<{ status: string; n: number }>(
      `SELECT status, COUNT(*) AS n
         FROM \`${PROJECT}.${DATASET_CURATED}.corrections_submissions\`
        GROUP BY status`,
    ),
  ]);

  const counts: Record<CorrectionStatus, number> = {
    new: 0,
    reviewing: 0,
    resolved: 0,
    rejected: 0,
  };
  for (const r of countsRaw) {
    if (
      r.status === "new" ||
      r.status === "reviewing" ||
      r.status === "resolved" ||
      r.status === "rejected"
    ) {
      counts[r.status] = Number(r.n ?? 0);
    }
  }

  const items: CorrectionRow[] = rowsRaw.map((r) => ({
    submissionId: r.submission_id,
    submittedAt:
      typeof r.submitted_at === "object"
        ? r.submitted_at.value
        : r.submitted_at,
    surface: r.surface,
    targetId: r.target_id,
    issue: r.issue,
    suggestedFix: r.suggested_fix,
    submitterEmail: r.submitter_email,
    status: (r.status as CorrectionStatus) ?? "new",
    notes: r.notes,
  }));

  return { items, counts };
}

export async function updateCorrectionStatus(
  submissionId: string,
  status: CorrectionStatus,
  notes: string | null,
): Promise<void> {
  await query(
    `UPDATE \`${PROJECT}.${DATASET_CURATED}.corrections_submissions\`
        SET status = @status,
            notes  = COALESCE(@notes, notes)
      WHERE submission_id = @id`,
    { id: submissionId, status, notes },
  );
}

// ---------------------------------------------------------------------------
// Row adapters
// ---------------------------------------------------------------------------

type ReleaseHistoryRow = {
  release_set: string;
  release_date: { value: string } | string | null;
  is_ocr_source: boolean;
};

type RecordRow = {
  document_id: string;
  naid: string;
  title: string;
  description: string | null;
  record_group: string | null;
  agency: string | null;
  collection_name: string | null;
  start_date: { value: string } | string | null;
  end_date: { value: string } | string | null;
  release_date: { value: string } | string | null;
  release_set: string | null;
  source_url: string | null;
  thumbnail_url: string | null;
  digital_object_url: string | null;
  document_type: string | null;
  has_ocr: boolean | null;
  has_digital_object: boolean | null;
  num_pages: number | null;
  pages_released: number | null;
  withholding_status: string | null;
  release_history: ReleaseHistoryRow[] | null;
};

function readReleaseHistory(
  rows: ReleaseHistoryRow[] | null,
): ReleaseHistoryEntry[] {
  if (!rows) return [];
  return rows
    .map((r) => ({
      releaseSet: r.release_set,
      releaseDate:
        typeof r.release_date === "object" && r.release_date
          ? r.release_date.value
          : ((r.release_date as string | null) ?? null),
      isOcrSource: !!r.is_ocr_source,
    }))
    // An undated OCR batch still follows the earlier manifest releases.
    .sort((a, b) => a.releaseSet.localeCompare(b.releaseSet));
}

function readDate(d: RecordRow["start_date"]): string | null {
  if (!d) return null;
  const raw = typeof d === "string" ? d : (d.value ?? null);
  return normalizeArchivalDate(raw);
}

function rowToCard(r: RecordRow, snippet?: string | null): DocumentCard {
  const date = readDate(r.start_date);
  const { title, sourceTitle } = documentDisplayFields({
    title: r.title,
    naid: r.naid,
    agency: r.agency,
    description: r.description,
    documentType: r.document_type,
  });
  return {
    id: r.document_id,
    naid: r.naid,
    title,
    sourceTitle,
    subtitle: r.record_group ?? null,
    snippet: snippet ?? r.description ?? null,
    href: `/document/${encodeURIComponent(r.document_id)}`,
    tags: compactTags(r),
    agency: r.agency,
    date,
    dateLabel: formatDate(date),
    documentType: r.document_type,
    releaseSet: r.release_set,
    hasOcr: !!r.has_ocr,
  };
}

function rowToDetail(
  r: RecordRow,
  ocr?: {
    chunkCount: number;
    firstChunk: string | null;
    hasOcrText: boolean;
    ocrPages?: OcrPage[];
    ocrBodyUnavailable?: boolean;
    ocrFirstChunkOrder?: number | null;
    ocrLastChunkOrder?: number | null;
    ocrPrevChunkOrder?: number | null;
    ocrNextChunkOrder?: number | null;
    ocrLastPageLabel?: string | null;
  },
): DocumentDetail {
  const card = rowToCard(r);
  return {
    ...card,
    description: r.description,
    recordGroup: r.record_group,
    collectionName: r.collection_name,
    startDate: readDate(r.start_date),
    endDate: readDate(r.end_date),
    sourceUrl: normalizeSourceUrl(r.source_url),
    digitalObjectUrl: normalizeSourceUrl(r.digital_object_url),
    thumbnailUrl: r.thumbnail_url,
    pageCount: r.num_pages ?? r.pages_released ?? null,
    pagesReleased:
      typeof r.pages_released === "number" &&
      Number.isFinite(r.pages_released) &&
      r.pages_released >= 0
        ? r.pages_released
        : null,
    withholdingStatus: normalizeWithholdingStatus(r.withholding_status),
    chunkCount: ocr?.chunkCount ?? 0,
    ocrExcerpt: ocr?.firstChunk ?? null,
    ocrPages: ocr?.ocrPages,
    ocrBodyUnavailable: ocr?.ocrBodyUnavailable,
    ocrFirstChunkOrder: ocr?.ocrFirstChunkOrder,
    ocrLastChunkOrder: ocr?.ocrLastChunkOrder,
    ocrPrevChunkOrder: ocr?.ocrPrevChunkOrder,
    ocrNextChunkOrder: ocr?.ocrNextChunkOrder,
    ocrLastPageLabel: ocr?.ocrLastPageLabel,
    hasOcr: ocr?.hasOcrText ?? !!r.has_ocr,
    citation: r.release_set === "primary-source"
      ? [r.agency, r.title, readDate(r.start_date)?.slice(0, 4)].filter(Boolean).join(" · ")
      : `${recordIdentifier(r.naid)} · ${r.record_group || "JFK Assassination Records Collection"}`,
    releaseHistory: readReleaseHistory(r.release_history),
  };
}

function recordDisplayTitle(r: {
  title?: string | null;
  naid?: string | null;
  document_id?: string;
  agency?: string | null;
  description?: string | null;
  document_type?: string | null;
}): string {
  return displayDocumentTitle({
    title: r.title,
    naid: r.naid ?? r.document_id ?? "",
    agency: r.agency,
    description: r.description,
    documentType: r.document_type,
  });
}

function compactTags(r: RecordRow): string[] {
  const tags: string[] = [];
  if (r.agency) tags.push(r.agency);
  if (r.document_type) tags.push(titleCase(r.document_type));
  if (r.release_set && r.release_set !== "unassigned") tags.push(`Release ${r.release_set}`);
  return tags.slice(0, 4);
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

// ---------------------------------------------------------------------------
// Entity / topic static metadata (seeded in BigQuery for consistency)
// ---------------------------------------------------------------------------

type EntityRow = {
  entity_id: string;
  entity_name: string;
  entity_type: "person" | "org" | "place" | "concept";
  aliases: string[];
  summary: string;
  description: string;
  headline: string | null;
  born: string | null;
  died: string | null;
  active_years: string | null;
  sort_order: number;
};

let cachedEntities: { expiresAt: number; rows: EntityRow[] } | null = null;

async function loadEntities(): Promise<EntityRow[]> {
  const now = Date.now();
  if (cachedEntities && cachedEntities.expiresAt > now) {
    return cachedEntities.rows;
  }
  const rows = await query<EntityRow>(
    `SELECT entity_id, entity_name, entity_type, aliases, summary,
            description, headline, born, died, active_years, sort_order
       FROM \`${PROJECT}.${DATASET_CURATED}.jfk_entities\`
      ORDER BY sort_order`,
  );
  cachedEntities = { rows, expiresAt: now + 5 * 60_000 };
  return rows;
}

function entityRowToDetail(
  r: EntityRow,
  counts: { documents: number; mentions: number },
): EntityDetail {
  return {
    slug: r.entity_id,
    name: r.entity_name,
    type: r.entity_type,
    summary: r.summary,
    description: r.description,
    headline: r.headline,
    aliases: r.aliases,
    born: r.born,
    died: r.died,
    activeYears: r.active_years,
    href: `/entity/${r.entity_id}`,
    documentCount: counts.documents,
    mentionCount: counts.mentions,
  };
}

function entityRowToCard(
  r: EntityRow,
  count?: { documents?: number; mentions?: number },
): EntityCard {
  return {
    slug: r.entity_id,
    name: r.entity_name,
    type: r.entity_type,
    summary: r.summary,
    href: `/entity/${r.entity_id}`,
    aliases: r.aliases,
    documentCount: count?.documents,
    mentionCount: count?.mentions,
  };
}

// ---------------------------------------------------------------------------
// Topic catalog (static per MVP; counts come from BigQuery)
// ---------------------------------------------------------------------------

const TOPIC_CATALOG: Record<
  string,
  {
    title: string;
    summary: string;
    description: string;
    eyebrow: string;
    mvpTable: string;
    relatedSlugs?: string[];
  }
> = {
  "warren-commission": {
    title: "Warren Commission",
    eyebrow: "1963 – 1964",
    summary:
      "Presidential commission led by Chief Justice Earl Warren that produced the first federal report on the assassination.",
    description:
      "The President's Commission on the Assassination of President Kennedy published its 888-page report on September 24, 1964, together with 26 volumes of hearings and exhibits. Its working files include staff memoranda, interview summaries, and unpublished exhibits held at the National Archives.",
    mvpTable: "warren_commission_docs",
    relatedSlugs: ["hsca", "fbi"],
  },
  hsca: {
    title: "House Select Committee on Assassinations",
    eyebrow: "1976 – 1979",
    summary:
      "Congressional re-investigation that examined acoustic, medical, and intelligence evidence a decade after the Warren Report.",
    description:
      "The House Select Committee on Assassinations issued a 686-page final report on March 29, 1979, alongside a 12-volume appendix. The Committee's working files, including counsel memoranda and staff interview notes, form one of the largest collections released under the JFK Records Act.",
    mvpTable: "hsca_docs",
    relatedSlugs: ["warren-commission", "cia"],
  },
  "mexico-city": {
    title: "Mexico City",
    eyebrow: "September – October 1963",
    summary:
      "Oswald's documented visit to Mexico City and the CIA station's surveillance of the Cuban and Soviet embassies.",
    description:
      "Oswald traveled to Mexico City between approximately September 27 and October 2, 1963, visiting the Cuban consulate and the Soviet embassy. CIA Mexico City station cables, telephone intercept summaries, and photographic surveillance logs related to this trip are among the most studied materials in the JFK Collection.",
    mvpTable: "mexico_city_docs",
    relatedSlugs: ["cia", "cuba"],
  },
  cia: {
    title: "CIA Records",
    eyebrow: "1959 – 1992",
    summary:
      "Agency records spanning Oswald's 201 file, the Directorate of Plans, and the Mexico City and Miami stations.",
    description:
      "CIA holdings released under the JFK Records Act include the 201 personality file opened on Oswald in December 1960, operational traffic from the Mexico City and Miami stations, and a substantial body of counterintelligence correspondence.",
    mvpTable: "cia_docs",
    relatedSlugs: ["mexico-city", "hsca"],
  },
  fbi: {
    title: "FBI Records",
    eyebrow: "1959 – 1978",
    summary:
      "Bureau files comprising the Oswald HQ and Dallas Field Office investigations and the Ruby case.",
    description:
      "FBI holdings in the JFK Collection include the Headquarters and Dallas Field Office Oswald files (FBIHQ 105-82555 and DL 100-10461), the Ruby file, thousands of FD-302 witness interview reports, and the director's own teletype and memorandum traffic.",
    mvpTable: "fbi_docs",
    relatedSlugs: ["warren-commission", "cia"],
  },
  cuba: {
    title: "Cuba & Cuban Exiles",
    eyebrow: "1961 – 1978",
    summary:
      "Records concerning Cuba, Fidel Castro, anti-Castro exile activity, and related Agency operations.",
    description:
      "Records touching on Cuba span the DRE and JURE exile groups, the Fair Play for Cuba Committee (FPCC), Agency Cuban operations out of JMWAVE in Miami, and subsequent congressional inquiries into U.S.-Cuban relations through the 1970s.",
    mvpTable: "cuba_docs",
    relatedSlugs: ["cia", "mexico-city"],
  },
  "tippit-murder": {
    title: "Tippit Murder",
    eyebrow: "November 22, 1963",
    summary:
      "Records examining the murder of Dallas Police Officer J. D. Tippit approximately 45 minutes after the assassination of President Kennedy.",
    description:
      "Dallas Police Officer J. D. Tippit was shot and killed at East 10th Street and Patton Avenue in Oak Cliff on November 22, 1963. Nine eyewitnesses later identified Lee Harvey Oswald as the gunman in lineups or photo arrays; Oswald was charged the same day with both the Tippit and Kennedy murders. The documentary record of the shooting is primarily examined in the Warren Commission, the HSCA, and the ARRB reports.",
    mvpTable: "tippit_murder_docs",
    relatedSlugs: ["warren-commission", "fbi", "dealey-plaza"],
  },
  "dealey-plaza": {
    title: "Dealey Plaza",
    eyebrow: "The scene",
    summary:
      "Records concerning the motorcade, Dealey Plaza geography, the Texas School Book Depository, the Zapruder film, and eyewitness accounts of the shooting scene.",
    description:
      "Dealey Plaza is the triangular plaza at the west end of downtown Dallas where President Kennedy was fatally shot on November 22, 1963. The principal shooting scene — the Texas School Book Depository, the grassy knoll, the triple underpass, and the surrounding witness positions — is documented across Warren Commission exhibits, HSCA photographic analysis, and the primary visual records (the Zapruder, Nix, Muchmore, and Moorman films and photographs).",
    mvpTable: "dealey_plaza_docs",
    relatedSlugs: ["warren-commission", "hsca", "physical-evidence"],
  },
  "church-committee": {
    title: "Church Committee",
    eyebrow: "1975 – 1976",
    summary:
      "The 1975–76 Senate Select Committee that examined CIA and FBI conduct in the JFK investigation and published Book V on the subject.",
    description:
      "The Senate Select Committee to Study Governmental Operations with Respect to Intelligence Activities, chaired by Senator Frank Church, published six books of its final report (S. Rep. No. 94-755) in April 1976. Book V, subtitled \"The Investigation of the Assassination of President John F. Kennedy: Performance of the Intelligence Agencies,\" is indexed as a primary-source report on this site.",
    mvpTable: "church_committee_docs",
    relatedSlugs: ["cia", "fbi", "hsca"],
  },
  "arrb-releases": {
    title: "ARRB & Declassification",
    eyebrow: "1992 – present",
    summary:
      "The Assassination Records Review Board (1994–98) and the ongoing declassification history of the JFK Assassination Records Collection.",
    description:
      "The JFK Records Act of 1992 established the JFK Assassination Records Collection at the National Archives and created the Assassination Records Review Board (ARRB), a five-member independent panel that oversaw declassification between 1994 and 1998. The collection has continued to open in tranches: 2017–18, 2021, 2022, 2023, the March and April 2025 EO 14176 drops, and the January 2026 release.",
    mvpTable: "arrb_releases_docs",
    relatedSlugs: ["warren-commission", "cia", "fbi"],
  },
  "mob-castro-plots": {
    title: "Organized Crime & Castro Plots",
    eyebrow: "AMLASH · ZRRIFLE · Mongoose",
    summary:
      "CIA operations against Fidel Castro and their organized-crime-intermediary angle — AMLASH, ZRRIFLE, Mongoose, and the mob figures Trafficante, Marcello, Giancana, and Roselli.",
    description:
      "The CIA's anti-Castro operations between 1960 and 1965 included direct assassination planning (AMLASH, ZRRIFLE) and the use of organized-crime intermediaries (Santo Trafficante Jr., Carlos Marcello, Sam Giancana, Johnny Roselli). The Church Committee examined this conduct in 1975–76; the HSCA revisited it in 1978–79. The records span CIA cable traffic, FBI surveillance files, and congressional testimony.",
    mvpTable: "mob_castro_plots_docs",
    relatedSlugs: ["cia", "cuba", "church-committee"],
  },
  "physical-evidence": {
    title: "Physical Evidence",
    eyebrow: "Ballistics · Firearms · Photographic · Medical",
    summary:
      "Hand-curated catalog of the physical evidence in the case — CE-399, the Carcano rifle, backyard photos, Zapruder film, Tippit shell casings, motorcade map, and more.",
    description:
      "The physical evidentiary record — the bullets, the rifle, the photographs, the clothing, and the scene itself — is cataloged in a dedicated surface at /evidence, with references to the Warren Commission exhibits, the HSCA medical and photographic panels, and the ARRB findings that examine each item.",
    mvpTable: "physical_evidence",
    relatedSlugs: ["dealey-plaza", "warren-commission", "hsca"],
  },
};

const TOPIC_DISPLAY_ORDER = [
  "warren-commission",
  "hsca",
  "mexico-city",
  "cia",
  "fbi",
  "cuba",
  "tippit-murder",
  "dealey-plaza",
  "church-committee",
  "arrb-releases",
  "mob-castro-plots",
  "physical-evidence",
];

// physical-evidence is a redirect-only topic — its counts come from
// jfk_curated.physical_evidence, not a jfk_mvp.* table. Any code that
// joins topic docs against the MVP layer MUST iterate this list
// instead of TOPIC_DISPLAY_ORDER to avoid querying a non-existent table.
const MVP_QUERYABLE_TOPIC_SLUGS = TOPIC_DISPLAY_ORDER.filter(
  (s) => !isRedirectOnlyTopicSlug(s),
);

/** True when a topic slug is backed by a real jfk_mvp.* table. */
export function isMvpQueryableTopicSlug(slug: string): boolean {
  return MVP_QUERYABLE_TOPIC_SLUGS.includes(slug);
}

function queryableTopicTables(): TopicTableRef[] {
  return MVP_QUERYABLE_TOPIC_SLUGS.map((slug) => ({
    slug,
    table: TOPIC_CATALOG[slug]!.mvpTable,
  }));
}

// ---------------------------------------------------------------------------
// HOME
// ---------------------------------------------------------------------------

const HOME_TTL_MS = 10 * 60_000;
let homeCache: TtlPromiseCache<HomeResponse> | null = null;

export async function fetchHome(): Promise<HomeResponse> {
  if (useMockData()) return buildHomeResponse();
  const cached = readTtlPromiseCache(homeCache);
  if (cached) return cached;
  const promise = fetchHomeUncached();
  homeCache = {
    expiresAt: Date.now() + HOME_TTL_MS,
    promise,
  };
  promise.catch(() => {
    homeCache = null;
  });
  return promise;
}

const ENTITY_COUNTS_TTL_MS = 10 * 60_000;
let entityCountsCache: TtlPromiseCache<Map<string, number>> | null = null;

async function getEntityCountsCached(): Promise<Map<string, number>> {
  const cached = readTtlPromiseCache(entityCountsCache);
  if (cached) return cached;
  const promise = query<{ entity_id: string; n: number }>(
    `SELECT entity_id, COUNT(*) AS n
       FROM \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\`
      GROUP BY entity_id`,
  ).then((rows) => new Map(rows.map((r) => [r.entity_id, r.n])));
  entityCountsCache = {
    expiresAt: Date.now() + ENTITY_COUNTS_TTL_MS,
    promise,
  };
  promise.catch(() => {
    if (entityCountsCache?.promise === promise) entityCountsCache = null;
  });
  return promise;
}

async function fetchHomeUncached(): Promise<HomeResponse> {
  const cleanDate = cleanSqlDateExpr("r.start_date");
  const [stats, entities, topicCounts, recent, manifest, countByEntity] =
    await Promise.all([
      query<{ records: number; entities: number; mapped: number }>(
        `SELECT
          (SELECT COUNT(*) FROM \`${PROJECT}.${DATASET_CURATED}.jfk_records\`) AS records,
          (SELECT COUNT(*) FROM \`${PROJECT}.${DATASET_CURATED}.jfk_entities\`) AS entities,
          (SELECT COUNT(*) FROM \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\`) AS mapped`,
      ),
      loadEntities(),
      getTopicCountsCached(),
      query<RecordRow>(
        `SELECT ${SEARCH_DOCUMENT_COLUMNS.map((c) => `r.${c}`).join(", ")} FROM \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r
          WHERE ${cleanDate} IS NOT NULL
            AND r.title IS NOT NULL
            AND NOT STARTS_WITH(LOWER(r.title), 'untitled')
            AND LENGTH(r.title) >= 20
            AND r.agency IS NOT NULL
            AND ${cleanDate} BETWEEN DATE '1960-01-01' AND DATE '1980-01-01'
          ORDER BY r.release_date DESC, ${cleanDate} DESC
          LIMIT 8`,
      ),
      fetchCorpusManifest(),
      getEntityCountsCached(),
    ]);

  const FEATURED = ["oswald", "ruby", "cia", "fbi", "warren-commission", "hsca"];

  return {
    stats: {
      documentCount: stats[0]?.records ?? 0,
      mentionCount: stats[0]?.mapped ?? 0,
      entityCount: stats[0]?.entities ?? 0,
      topicCount: TOPIC_DISPLAY_ORDER.length,
    },
    featuredEntities: FEATURED.map((id) => entities.find((e) => e.entity_id === id))
      .filter((e): e is EntityRow => !!e)
      .map((e) =>
        entityRowToCard(e, {
          documents: countByEntity.get(e.entity_id) ?? 0,
          mentions: countByEntity.get(e.entity_id) ?? 0,
        }),
      ),
    featuredTopics: TOPIC_DISPLAY_ORDER.slice(0, 5).map((slug) =>
      topicToCard(slug, topicCounts.get(slug) ?? 0),
    ),
    recentDocuments: recent.map((r) => rowToCard(r)),
    corpusManifest: manifest,
  };
}

type ManifestRow = {
  total_records: number;
  records_with_ocr: number;
  ocr_passages: number;
  latest_indexed_release_date: { value: string } | string | null;
  has_2017_2018_release: boolean;
  has_2021_release: boolean;
  has_2022_release: boolean;
  has_2023_release: boolean;
  has_2025_release: boolean;
  has_2026_release: boolean;
  records_in_2017_2018: number;
  records_in_2021: number;
  records_in_2022: number;
  records_in_2023: number;
  records_in_2025: number;
  records_in_2026: number;
  records_with_2025_ocr: number;
};

const CORPUS_MANIFEST_TTL_MS = 60_000;
let corpusManifestCache: TtlPromiseCache<CorpusManifest> | null = null;

export async function fetchCorpusManifest(): Promise<CorpusManifest> {
  if (useMockData()) return buildHomeResponse().corpusManifest;
  const cached = readTtlPromiseCache(corpusManifestCache);
  if (cached) return cached;
  const promise = loadWarehouseCorpusManifest();
  corpusManifestCache = {
    expiresAt: Date.now() + CORPUS_MANIFEST_TTL_MS,
    promise,
  };
  promise.catch(() => {
    corpusManifestCache = null;
  });
  return promise;
}

async function loadWarehouseCorpusManifest(): Promise<CorpusManifest> {
  const rows = await query<ManifestRow>(
    `SELECT total_records, records_with_ocr, ocr_passages,
            latest_indexed_release_date,
            has_2017_2018_release, has_2021_release, has_2022_release,
            has_2023_release, has_2025_release, has_2026_release,
            records_in_2017_2018, records_in_2021, records_in_2022,
            records_in_2023, records_in_2025, records_in_2026,
            records_with_2025_ocr
       FROM \`${PROJECT}.${DATASET_CURATED}.corpus_manifest\``,
  );
  const r = rows[0];
  if (!r) {
    return {
      totalRecords: 0,
      recordsWithOcr: 0,
      ocrPassages: 0,
      latestIndexedReleaseDate: null,
      releasesIndexed: [],
      releasesPending: [],
      recordsByRelease: {},
      recordsWith2025Ocr: 0,
      coverageNote: ocrCoverageSentence({
        totalRecords: 0,
        recordsWithOcr: 0,
        releasesIndexed: [],
        releasesPending: [],
      }),
    };
  }
  const knownReleases: { set: string; flag: boolean; count: number }[] = [
    { set: "2017-2018", flag: r.has_2017_2018_release, count: Number(r.records_in_2017_2018 ?? 0) },
    { set: "2021", flag: r.has_2021_release, count: Number(r.records_in_2021 ?? 0) },
    { set: "2022", flag: r.has_2022_release, count: Number(r.records_in_2022 ?? 0) },
    { set: "2023", flag: r.has_2023_release, count: Number(r.records_in_2023 ?? 0) },
    { set: "2025", flag: r.has_2025_release, count: Number(r.records_in_2025 ?? 0) },
    { set: "2026", flag: r.has_2026_release, count: Number(r.records_in_2026 ?? 0) },
  ];
  const latest = r.latest_indexed_release_date;
  const latestStr =
    typeof latest === "object" && latest ? latest.value : (latest as string | null);
  const recordsByRelease: Record<string, number> = {};
  for (const k of knownReleases) recordsByRelease[k.set] = k.count;
  const releasesIndexed = knownReleases.filter((k) => k.flag).map((k) => k.set);
  const releasesPending = knownReleases.filter((k) => !k.flag).map((k) => k.set);
  const totalRecords = Number(r.total_records ?? 0);
  const recordsWithOcr = Number(r.records_with_ocr ?? 0);
  return {
    totalRecords,
    recordsWithOcr,
    ocrPassages: Number(r.ocr_passages ?? 0),
    latestIndexedReleaseDate: latestStr ?? null,
    releasesIndexed,
    releasesPending,
    recordsByRelease,
    recordsWith2025Ocr: Number(r.records_with_2025_ocr ?? 0),
    coverageNote: ocrCoverageSentence({
      totalRecords,
      recordsWithOcr,
      releasesIndexed,
      releasesPending,
    }),
  };
}

export async function fetchMediaIndex(): Promise<MediaIndexResponse> {
  return buildMediaIndexResponse();
}

async function topicCountsMap(): Promise<Map<string, number>> {
  // physical-evidence is the only non-MVP-backed topic — count it separately
  // from jfk_curated.physical_evidence (see MVP_QUERYABLE_TOPIC_SLUGS).
  const qs = MVP_QUERYABLE_TOPIC_SLUGS
    .map(
      (slug) =>
        `SELECT '${slug}' AS slug, COUNT(*) AS n FROM \`${PROJECT}.${DATASET_MVP}.${TOPIC_CATALOG[slug]!.mvpTable}\``,
    )
    .join(" UNION ALL ");
  const rows = await query<{ slug: string; n: number }>(qs);
  const out = new Map(rows.map((r) => [r.slug, r.n]));
  if (TOPIC_DISPLAY_ORDER.includes("physical-evidence")) {
    const peRows = await query<{ n: number }>(
      `SELECT COUNT(*) AS n FROM \`${PROJECT}.${DATASET_CURATED}.physical_evidence\``,
    ).catch(() => []);
    out.set("physical-evidence", peRows[0]?.n ?? 0);
  }
  return out;
}

const TOPIC_COUNTS_TTL_MS = 15 * 60_000;
let cachedTopicCounts: TtlPromiseCache<Map<string, number>> | null = null;

async function getTopicCountsCached(): Promise<Map<string, number>> {
  const cached = readTtlPromiseCache(cachedTopicCounts);
  if (cached) return cached;

  const promise = topicCountsMap();
  cachedTopicCounts = {
    promise,
    expiresAt: Date.now() + TOPIC_COUNTS_TTL_MS,
  };
  promise.catch(() => {
    cachedTopicCounts = null;
  });
  return promise;
}

function topicToCard(slug: string, count: number): TopicCard {
  const t = TOPIC_CATALOG[slug]!;
  return {
    slug,
    title: t.title,
    summary: t.summary,
    documentCount: count,
    href: `/topic/${slug}`,
    eyebrow: t.eyebrow,
  };
}

export async function fetchAllTopics(): Promise<TopicCard[]> {
  if (useMockData()) return listMockTopics().map(mockTopicToCard);

  const counts = await getTopicCountsCached();
  return TOPIC_DISPLAY_ORDER.map((slug) =>
    topicToCard(slug, counts.get(slug) ?? 0),
  );
}

const ALL_ENTITIES_TTL_MS = 10 * 60_000;
let allEntitiesCache: TtlPromiseCache<EntityCard[]> | null = null;

export async function fetchAllEntities(): Promise<EntityCard[]> {
  if (useMockData()) return listMockEntities().map(mockEntityToCard);

  const cached = readTtlPromiseCache(allEntitiesCache);
  if (cached) return cached;

  const promise = Promise.all([loadEntities(), getEntityCountsCached()]).then(
    ([entities, countByEntity]) =>
      entities
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((e) =>
          entityRowToCard(e, {
            mentions: countByEntity.get(e.entity_id) ?? 0,
            documents: countByEntity.get(e.entity_id) ?? 0,
          }),
        ),
  );
  allEntitiesCache = {
    expiresAt: Date.now() + ALL_ENTITIES_TTL_MS,
    promise,
  };
  promise.catch(() => {
    if (allEntitiesCache?.promise === promise) allEntitiesCache = null;
  });
  return promise;
}

// ---------------------------------------------------------------------------
// ENTITY
// ---------------------------------------------------------------------------

type EntityMentionSnippet = {
  document_id: string;
  excerpt: string;
  chunk_order: number | null;
  page_label: string | null;
};

async function fetchEntityMentionSnippets(
  documentIds: string[],
): Promise<{
  snippets: Map<string, EntityMentionSnippet>;
  unavailable: boolean;
}> {
  if (documentIds.length === 0) {
    return { snippets: new Map(), unavailable: false };
  }
  try {
    const rows = await query<EntityMentionSnippet>(
      buildEntityMentionSnippetSql(WAREHOUSE_TABLES, documentIds),
    );
    return {
      snippets: new Map(
        rows
          .filter((row) => row.document_id && row.excerpt)
          .map((row) => [row.document_id, row]),
      ),
      unavailable: false,
    };
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] search_ocr_card_excerpts unavailable; entity mentions use title/description (no regex scan)",
      );
      return { snippets: new Map(), unavailable: true };
    }
    throw error;
  }
}

const ENTITY_CACHE_TTL_MS = 5 * 60_000;
const ENTITY_CACHE_MAX_ENTRIES = 200;
const entityResponseCache = new Map<string, TtlPromiseCache<EntityResponse | null>>();

function setBoundedTtlCache<V>(
  cache: Map<string, TtlPromiseCache<V>>,
  key: string,
  promise: Promise<V>,
  ttlMs: number,
  maxEntries: number,
): void {
  const now = Date.now();
  if (cache.size >= maxEntries) {
    for (const [k, entry] of cache) {
      if (entry.expiresAt <= now) cache.delete(k);
    }
    while (cache.size >= maxEntries) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  }
  cache.set(key, { expiresAt: now + ttlMs, promise });
}

export async function fetchEntity(slug: string): Promise<EntityResponse | null> {
  if (useMockData()) return buildEntityResponse(slug);

  const cached = readTtlPromiseCache(entityResponseCache.get(slug) ?? null);
  if (cached) return cached;

  const promise = loadWarehouseEntity(slug).then((result) => {
    if (
      !result ||
      result.topicCountsUnavailable ||
      result.mentionExcerptsFellBack ||
      result.detailsUnavailable
    ) {
      entityResponseCache.delete(slug);
    }
    return result;
  });
  setBoundedTtlCache(
    entityResponseCache,
    slug,
    promise,
    ENTITY_CACHE_TTL_MS,
    ENTITY_CACHE_MAX_ENTRIES,
  );
  promise.catch(() => {
    entityResponseCache.delete(slug);
  });
  return promise;
}

async function loadWarehouseEntity(slug: string): Promise<EntityResponse | null> {
  const entities = await loadEntities();
  const entity = entities.find((e) => e.entity_id === slug);
  if (!entity) return null;

  let detailsUnavailable = false;
  const captureOptionalRows = <T,>(promise: Promise<T[]>): Promise<T[]> =>
    promise.catch((err) => {
      detailsUnavailable = true;
      console.warn("[warehouse] entity detail sub-query failed", err);
      return [];
    });

  const [docRows, entityDocCount, coOccurrence, sourceRows, factRows, timelineRows, topicCountsRead] = await Promise.all([
    query<RecordRow & { confidence: ConfidenceLevel; match_source: string; score: number }>(
      buildEntityDocumentsSql(WAREHOUSE_TABLES),
      { slug },
    ),
    query<{ n: number }>(
      buildEntityDocumentCountSql(WAREHOUSE_TABLES),
      { slug },
    ),
    query<{ entity_id: string; n: number }>(
      `WITH docs AS (
         SELECT document_id
           FROM \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\`
          WHERE entity_id = @slug
       )
       SELECT m.entity_id, COUNT(*) AS n
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\` m
         JOIN docs USING (document_id)
        WHERE m.entity_id != @slug
        GROUP BY m.entity_id
        ORDER BY n DESC
        LIMIT 6`,
      { slug },
    ),
    captureOptionalRows(
      query<{
        label: string;
        url: string | null;
        kind: string;
        note: string | null;
      }>(
        `SELECT label, url, kind, note
           FROM \`${PROJECT}.${DATASET_CURATED}.jfk_entity_sources\`
          WHERE entity_id = @slug
          ORDER BY sort_order`,
        { slug },
      ),
    ),
    captureOptionalRows(
      query<{
        fact_key: string;
        fact_value: string;
        effective_date: { value: string } | string | null;
        source_type: string;
        source_ref: string;
        confidence: string;
      }>(
        `SELECT fact_key, fact_value, effective_date, source_type,
                source_ref, confidence
           FROM \`${PROJECT}.${DATASET_CURATED}.entity_facts\`
          WHERE entity_id = @slug
          ORDER BY sort_order`,
        { slug },
      ),
    ),
    captureOptionalRows(
      query<{
        event_id: string;
        event_date: { value: string } | string;
        event_time_local: string | null;
        title: string;
        description: string;
      }>(
        `SELECT event_id, event_date, event_time_local, title, description
           FROM \`${PROJECT}.${DATASET_CURATED}.timeline_events\`
          WHERE @slug IN UNNEST(related_entity_ids)
          ORDER BY event_date, event_time_local NULLS FIRST`,
        { slug },
      ),
    ),
    readEntityTopicCounts(
      query,
      buildEntityTopicCountsSql(WAREHOUSE_TABLES),
      slug,
    ),
  ]);
  const topicCoOccurrence = topicCountsRead.rows;

  const sources: EntitySource[] = sourceRows.map((s) => ({
    label: s.label,
    url: s.url,
    kind: s.kind,
    note: s.note,
  }));

  const timelineEvents: TimelineEvent[] = timelineRows.map((r) => {
    const dateStr =
      typeof r.event_date === "object" ? r.event_date.value : r.event_date;
    const base = formatDate(dateStr) ?? dateStr;
    const dateLabel = r.event_time_local
      ? `${base} (${r.event_time_local})`
      : base;
    return {
      id: r.event_id,
      date: dateStr,
      dateLabel,
      title: r.title,
      description: r.description,
    };
  });

  const facts: EntityFact[] = factRows.map((f) => ({
    key: f.fact_key,
    value: f.fact_value,
    effectiveDate:
      typeof f.effective_date === "object" && f.effective_date
        ? f.effective_date.value
        : ((f.effective_date as string | null) ?? null),
    sourceType: f.source_type,
    sourceRef: f.source_ref,
    confidence:
      f.confidence === "High" || f.confidence === "Medium" || f.confidence === "Low"
        ? f.confidence
        : "Medium",
  }));

  const docCount = entityDocCount[0]?.n ?? 0;

  // Precomputed OCR windows for the entity-map documents. Never regex-scan
  // the fat chunk table; if sql/34 is missing, fall back to title/description.
  const mentionSnippets = await fetchEntityMentionSnippets(
    docRows.slice(0, 10).map((row) => row.document_id),
  );
  const excerptByDoc = mentionSnippets.snippets;

  const mentionExcerpts: MentionExcerpt[] = docRows.slice(0, 10).map((r) => {
    const ocr = excerptByDoc.get(r.document_id);
    if (ocr && textContainsAlias(ocr.excerpt, entity.aliases)) {
      const excerpt = truncateAround(ocr.excerpt, entity.aliases, 260);
      return {
        id: `m-ocr-${r.document_id}`,
        documentId: r.document_id,
        documentTitle: recordDisplayTitle(r),
        documentHref: documentReaderHref(r.document_id, ocr.chunk_order),
        excerpt,
        matchedTerms: entity.aliases.filter((alias) => textContainsAlias(excerpt, [alias])).slice(0, 3),
        confidence: (r.confidence as ConfidenceLevel) ?? "low",
        source: "ocr",
        pageLabel: ocr.page_label,
        chunkOrder: ocr.chunk_order,
      };
    }
    // A display label can include a generated agency name. Only quote source fields.
    const title = r.title?.trim() ?? "";
    const useTitle = !r.description?.trim() || textContainsAlias(title, entity.aliases);
    const excerpt = useTitle ? title : (r.description ?? "");
    return {
      id: `m-${r.document_id}`,
      documentId: r.document_id,
      documentTitle: recordDisplayTitle(r),
      documentHref: `/document/${encodeURIComponent(r.document_id)}`,
      excerpt,
      ...(!excerpt ? { documentOnly: true } : {}),
      matchedTerms: entity.aliases.filter((alias) => textContainsAlias(excerpt, [alias])).slice(0, 3),
      confidence: (r.confidence as ConfidenceLevel) ?? "medium",
      source: useTitle ? "title" : "description",
      pageLabel: null,
    };
  });

  const relatedEntities: EntityCard[] = coOccurrence
    .map((c) => {
      const e = entities.find((x) => x.entity_id === c.entity_id);
      return e ? entityRowToCard(e, { mentions: c.n }) : null;
    })
    .filter((e): e is EntityCard => !!e);

  const relatedTopics: TopicCard[] = topicCoOccurrence
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((t) => topicToCard(t.slug, t.n));

  return {
    entity: entityRowToDetail(entity, { documents: docCount, mentions: docCount }),
    timeline: timelineEvents,
    relatedTopics,
    relatedEntities,
    topDocuments: docRows.slice(0, 10).map((r) => rowToCard(r)),
    mentionExcerpts,
    sources,
    facts,
    topicCountsUnavailable: topicCountsRead.unavailable,
    mentionExcerptsFellBack: mentionSnippets.unavailable,
    ...(detailsUnavailable ? { detailsUnavailable: true } : {}),
  };
}

// ---------------------------------------------------------------------------
// TOPIC
// ---------------------------------------------------------------------------

const TOPIC_CACHE_TTL_MS = 10 * 60_000;
const TOPIC_CACHE_MAX_ENTRIES = 16;
const topicResponseCache = new Map<string, TtlPromiseCache<TopicResponse | null>>();

export async function fetchTopic(slug: string): Promise<TopicResponse | null> {
  if (useMockData()) return buildTopicResponse(slug);

  const t = TOPIC_CATALOG[slug];
  if (!t) return null;
  // Redirect-only topics (physical-evidence) have no jfk_mvp table; skip
  // BigQuery entirely so the API returns 404 instead of a failed-query 500.
  if (!isMvpQueryableTopicSlug(slug)) return null;

  const cached = readTtlPromiseCache(topicResponseCache.get(slug) ?? null);
  if (cached) return cached;

  const promise = loadWarehouseTopic(slug, t);
  setBoundedTtlCache(
    topicResponseCache,
    slug,
    promise,
    TOPIC_CACHE_TTL_MS,
    TOPIC_CACHE_MAX_ENTRIES,
  );
  promise.then(
    (result) => {
      if (!result || result.editorialDegraded) topicResponseCache.delete(slug);
    },
    () => {
      topicResponseCache.delete(slug);
    },
  );
  return promise;
}

async function loadWarehouseTopic(
  slug: string,
  t: NonNullable<(typeof TOPIC_CATALOG)[string]>,
): Promise<TopicResponse> {
  const cleanDate = cleanSqlDateExpr("r.start_date");
  let editorialDegraded = false;
  const catchOptionalEditorial = (err: unknown): never[] => {
    if (!isBigQueryNotFound(err)) editorialDegraded = true;
    return [];
  };
  const [docs, count, entityCoOcc, aiRows, articleRows, addendaRows] = await Promise.all([
    query<RecordRow>(
      `SELECT ${SEARCH_DOCUMENT_COLUMNS.map((c) => `r.${c}`).join(", ")}, r.pages_released
         FROM \`${PROJECT}.${DATASET_MVP}.${t.mvpTable}\` r
        WHERE r.title IS NOT NULL
        ORDER BY ${cleanDate} DESC NULLS LAST, r.pages_released DESC NULLS LAST
        LIMIT 10`,
    ),
    query<{ n: number }>(
      `SELECT COUNT(*) AS n FROM \`${PROJECT}.${DATASET_MVP}.${t.mvpTable}\``,
    ),
    query<{ entity_id: string; n: number }>(
      `SELECT m.entity_id, COUNT(*) AS n
         FROM \`${PROJECT}.${DATASET_MVP}.${t.mvpTable}\` r
         JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\` m
           USING (document_id)
        GROUP BY m.entity_id
        ORDER BY n DESC
        LIMIT 6`,
    ),
    query<{
      summary: string;
      model: string;
      generated_at: { value: string } | string;
      source_doc_count: number;
    }>(
      `SELECT summary, model, generated_at, source_doc_count
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_summaries\`
        WHERE slug = @slug`,
      { slug },
    ).catch(catchOptionalEditorial),
    query<{
      article: string;
      model: string;
      generated_at: { value: string } | string;
      source_doc_count: number;
    }>(
      `SELECT article, model, generated_at, source_doc_count
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_articles\`
        WHERE slug = @slug`,
      { slug },
    ).catch(catchOptionalEditorial),
    query<{
      release_set: string;
      article: string;
      model: string;
      generated_at: { value: string } | string;
      source_doc_count: number;
    }>(
      `SELECT release_set, article, model, generated_at, source_doc_count
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_release_addenda\`
        WHERE slug = @slug
        ORDER BY release_set DESC`,
      { slug },
    ).catch(catchOptionalEditorial),
  ]);

  const entities = await loadEntities();
  const relatedEntities = entityCoOcc
    .map((c) => {
      const e = entities.find((x) => x.entity_id === c.entity_id);
      return e ? entityRowToCard(e, { mentions: c.n }) : null;
    })
    .filter((e): e is EntityCard => !!e);

  const mentionExcerpts: MentionExcerpt[] = docs.slice(0, 6).map((r) => ({
    id: `m-${r.document_id}`,
    documentId: r.document_id,
    documentTitle: recordDisplayTitle(r),
    documentHref: `/document/${encodeURIComponent(r.document_id)}`,
    excerpt: r.description || r.title || "",
    ...(!r.description && !r.title ? { documentOnly: true } : {}),
    matchedTerms: textContainsAlias(r.description || r.title || "", [t.title]) ? [t.title] : [],
    confidence: "medium",
    source: r.description ? "description" : "title",
    pageLabel: null,
  }));

  const ai = aiRows[0];
  const art = articleRows[0];
  const topic: TopicDetail = {
    slug,
    title: t.title,
    summary: t.summary,
    description: t.description,
    documentCount: count[0]?.n ?? 0,
    href: `/topic/${slug}`,
    eyebrow: t.eyebrow,
    relatedSlugs: t.relatedSlugs,
    aiSummary: ai?.summary
      ? {
          text: ai.summary,
          model: ai.model,
          generatedAt:
            typeof ai.generated_at === "string"
              ? ai.generated_at
              : ai.generated_at.value,
          sourceDocCount: ai.source_doc_count,
        }
      : undefined,
    aiArticle: art?.article
      ? {
          text: art.article,
          model: art.model,
          generatedAt:
            typeof art.generated_at === "string"
              ? art.generated_at
              : art.generated_at.value,
          sourceDocCount: art.source_doc_count,
        }
      : undefined,
  };

  const releaseAddenda = addendaRows.map((r) => ({
    releaseSet: r.release_set,
    releaseLabel: releaseLabelFor(r.release_set),
    text: r.article,
    model: r.model,
    generatedAt:
      typeof r.generated_at === "string" ? r.generated_at : r.generated_at.value,
    sourceDocCount: r.source_doc_count,
  }));

  return {
    topic,
    relatedEntities,
    topDocuments: docs.map((r) => rowToCard(r)),
    mentionExcerpts,
    releaseAddenda,
    ...(editorialDegraded ? { editorialDegraded: true } : {}),
  };
}

export type TopicBrowsePreview = {
  slug: string;
  relatedEntities: EntityCard[];
  topDocuments: DocumentCard[];
};

const TOPICS_BROWSE_PREVIEWS_TTL_MS = 15 * 60_000;
let topicsBrowsePreviewsCache: TtlPromiseCache<Record<string, TopicBrowsePreview>> | null = null;

export async function fetchTopicsBrowsePreviews(): Promise<
  Record<string, TopicBrowsePreview>
> {
  if (useMockData()) {
    const out: Record<string, TopicBrowsePreview> = {};
    for (const slug of MVP_QUERYABLE_TOPIC_SLUGS) {
      const detail = buildTopicResponse(slug);
      if (!detail) continue;
      out[slug] = {
        slug,
        relatedEntities: detail.relatedEntities,
        topDocuments: detail.topDocuments.slice(0, 2),
      };
    }
    return out;
  }

  const cached = readTtlPromiseCache(topicsBrowsePreviewsCache);
  if (cached) return cached;

  const promise = loadWarehouseTopicsBrowsePreviews();
  topicsBrowsePreviewsCache = {
    promise,
    expiresAt: Date.now() + TOPICS_BROWSE_PREVIEWS_TTL_MS,
  };
  promise.catch(() => {
    topicsBrowsePreviewsCache = null;
  });
  return promise;
}

async function loadWarehouseTopicsBrowsePreviews(): Promise<
  Record<string, TopicBrowsePreview>
> {
  const cleanDate = cleanSqlDateExpr("r.start_date");
  const selectCols = SEARCH_DOCUMENT_COLUMNS.map((c) => `r.${c}`).join(", ");
  const topDocsFromMapSql = `
    SELECT m.topic_slug, ${selectCols}
      FROM \`${PROJECT}.${DATASET_CURATED}.document_topic_map\` m
      JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r
        ON r.document_id = m.document_id
     WHERE r.title IS NOT NULL
    QUALIFY ROW_NUMBER() OVER (
      PARTITION BY m.topic_slug
      ORDER BY ${cleanDate} DESC NULLS LAST, r.pages_released DESC NULLS LAST, r.document_id ASC
    ) <= 2
    ORDER BY m.topic_slug ASC, ${cleanDate} DESC NULLS LAST, r.pages_released DESC NULLS LAST, r.document_id ASC`;

  const [entities, entityRows, docRows] = await Promise.all([
    loadEntities(),
    query<{ topic_slug: string; entity_id: string; document_count: number }>(
      `SELECT topic_slug, entity_id, document_count
         FROM \`${PROJECT}.${DATASET_CURATED}.entity_topic_counts\`
       QUALIFY ROW_NUMBER() OVER (
         PARTITION BY topic_slug
         ORDER BY document_count DESC, entity_id ASC
       ) <= 6
       ORDER BY topic_slug ASC, document_count DESC, entity_id ASC`,
    ).catch((error) => {
      if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
        return [];
      }
      throw error;
    }),
    query<RecordRow & { topic_slug: string }>(topDocsFromMapSql).catch(
      async (error) => {
        if (isBigQueryBytesBilledExceeded(error)) return [];
        if (!isBigQueryNotFound(error)) throw error;
        const unionSql = MVP_QUERYABLE_TOPIC_SLUGS.map(
          (slug) =>
            `(SELECT '${slug}' AS topic_slug, ${selectCols}, r.pages_released
                FROM \`${PROJECT}.${DATASET_MVP}.${TOPIC_CATALOG[slug]!.mvpTable}\` r
               WHERE r.title IS NOT NULL
               ORDER BY ${cleanDate} DESC NULLS LAST, r.pages_released DESC NULLS LAST, r.document_id ASC
               LIMIT 2)`,
        ).join(" UNION ALL ");
        return query<RecordRow & { topic_slug: string }>(
          `SELECT * FROM (${unionSql})
            ORDER BY topic_slug ASC, ${cleanSqlDateExpr("start_date")} DESC NULLS LAST, pages_released DESC NULLS LAST, document_id ASC`,
        );
      },
    ),
  ]);

  const entityById = new Map(entities.map((e) => [e.entity_id, e]));
  const out: Record<string, TopicBrowsePreview> = {};
  for (const slug of MVP_QUERYABLE_TOPIC_SLUGS) {
    out[slug] = { slug, relatedEntities: [], topDocuments: [] };
  }
  for (const row of entityRows) {
    const preview = out[row.topic_slug];
    const entity = entityById.get(row.entity_id);
    if (!preview || !entity) continue;
    preview.relatedEntities.push(
      entityRowToCard(entity, { mentions: Number(row.document_count ?? 0) }),
    );
  }
  for (const preview of Object.values(out)) {
    preview.relatedEntities.sort(
      (a, b) => (b.mentionCount ?? 0) - (a.mentionCount ?? 0) || a.slug.localeCompare(b.slug),
    );
  }
  for (const row of docRows) {
    const preview = out[row.topic_slug];
    if (!preview) continue;
    preview.topDocuments.push(rowToCard(row));
  }
  return out;
}

function releaseLabelFor(releaseSet: string): string {
  switch (releaseSet) {
    case "2017-2018":
      return "2017–2018 release";
    case "2021":
      return "October 2021 release";
    case "2022":
      return "2022 release";
    case "2023":
      return "2023 release";
    case "2025":
      return "2025 release";
    default:
      return `${releaseSet} release`;
  }
}

// ---------------------------------------------------------------------------
// DOCUMENT
// ---------------------------------------------------------------------------

export type FetchDocumentOptions = {
  /** When set, load that OCR page instead of the first page. */
  chunkOrder?: number | null;
};

const WAREHOUSE_DOCUMENT_ID_ALIASES: Record<string, string> = {
  "wc-report-1964": "ps-warren-report",
};

function resolveWarehouseDocumentId(id: string): string {
  const trimmed = id.trim();
  return WAREHOUSE_DOCUMENT_ID_ALIASES[trimmed.toLowerCase()] ?? trimmed;
}

export async function fetchDocument(
  id: string,
  options: FetchDocumentOptions = {},
): Promise<DocumentResponse | null> {
  if (useMockData()) return buildDocumentResponse(id);

  const resolvedId = resolveWarehouseDocumentId(id);
  return withDocumentCache(
    documentCacheKey(resolvedId, options.chunkOrder),
    () => loadWarehouseDocument(resolvedId, options),
    {
      aliasKeys: (result) => [
        documentCacheKey(result.document.id, options.chunkOrder),
        documentCacheKey(result.document.naid, options.chunkOrder),
      ],
    },
  );
}

type DocumentBundleRow = RecordRow & {
  is_target?: boolean | null;
};

async function loadWarehouseDocument(
  id: string,
  options: FetchDocumentOptions,
): Promise<DocumentResponse | null> {
  const resolvedId = resolveWarehouseDocumentId(id);
  const [entityIndex, topicIndex] = await Promise.all([
    loadDocumentEntityGraph(),
    loadDocumentTopicMap(),
  ]);
  const seedRelatedIds =
    entityIndex.kind === "ready"
      ? relatedDocumentIdsFor(entityIndex.graph, resolvedId)
      : [];
  const bundle = await loadDocumentReadBundle(
    resolvedId,
    seedRelatedIds.map((item) => item.document_id),
  );
  if (!bundle) return null;
  const doc = bundle;
  const canonicalId = doc.document_id;
  const { mapRows, relatedIds } = await resolveDocumentEntityRows(
    entityIndex,
    resolvedId,
    canonicalId,
    seedRelatedIds,
  );
  let related = await loadRelatedDocumentRows(
    relatedIds,
    bundle.related_rows,
    seedRelatedIds.map((item) => item.document_id),
  );
  related = sortRelatedRows(related, relatedIds);

  const topicSlugs =
    topicIndex.kind === "ready"
      ? (topicIndex.byId.get(canonicalId) ?? [])
      : null;

  const [ocrBody, relatedTopics] = await Promise.all([
    fetchDocumentOcrFirstPage(canonicalId, options.chunkOrder, !!doc.has_ocr),
    topicSlugs
      ? topicCardsFromSlugs(topicSlugs)
      : fetchDocumentTopics(canonicalId),
  ]);

  const entities = await loadEntities();
  const relatedEntities = mapRows
    .map((m) => {
      const e = entities.find((x) => x.entity_id === m.entity_id);
      return e ? entityRowToCard(e) : null;
    })
    .filter((e): e is EntityCard => !!e);

  const loadedPage = ocrBody.kind === "page" ? ocrBody.page : null;
  const hasOcrText = loadedPage !== null;
  const ocrBodyUnavailable =
    ocrBody.kind === "unavailable" ||
    (ocrBody.kind === "none" && !!doc.has_ocr);
  const hasOcr = hasOcrText || !!doc.has_ocr;

  // Mentions are matched against the currently loaded page only. Do not
  // invent file-wide passage hits from title/description leftovers, and
  // do not scan the fat OCR body for every mention in this file.
  const mentions: MentionExcerpt[] = [];

  for (const m of mapRows) {
    if (!loadedPage) break;
    const e = entities.find((x) => x.entity_id === m.entity_id);
    const aliases = e?.aliases ?? [];
    if (!textContainsAlias(loadedPage.chunk_text, aliases)) continue;
    const excerpt = truncateAround(loadedPage.chunk_text, aliases, 280);
    mentions.push({
      id: `m-${m.entity_id}-${loadedPage.chunk_id}`,
      documentId: canonicalId,
      documentTitle: recordDisplayTitle(doc),
      documentHref: documentReaderHref(canonicalId, loadedPage.chunk_order),
      excerpt,
      matchedTerms: aliases.filter((alias) => textContainsAlias(excerpt, [alias])).slice(0, 3),
      confidence: asConfidenceLevel(m.confidence),
      source: "ocr",
      pageLabel: loadedPage.page_label,
      chunkOrder: loadedPage.chunk_order,
    });
  }

  return {
    document: rowToDetail(doc, {
      chunkCount: ocrBody.kind === "page" ? ocrBody.meta.chunk_count : 0,
      firstChunk: loadedPage?.chunk_text ?? null,
      hasOcrText: hasOcr,
      ocrPages: loadedPage
        ? [
            {
              pageLabel: loadedPage.page_label || `chunk ${loadedPage.chunk_order}`,
              text: loadedPage.chunk_text,
              chunkOrder: loadedPage.chunk_order,
              ...(loadedPage.source_type === "archived_ocr" && { archived: true }),
            },
          ]
        : undefined,
      ocrBodyUnavailable: ocrBodyUnavailable && !hasOcrText,
      ocrFirstChunkOrder:
        ocrBody.kind === "page" ? ocrBody.meta.first_chunk_order : null,
      ocrLastChunkOrder:
        ocrBody.kind === "page" ? ocrBody.meta.last_chunk_order : null,
      ocrPrevChunkOrder: loadedPage?.prev_chunk_order ?? null,
      ocrNextChunkOrder: loadedPage?.next_chunk_order ?? null,
      ocrLastPageLabel: ocrBody.kind === "page" ? ocrBody.lastPageLabel : null,
    }),
    mentions: mentions.slice(0, 8),
    relatedTopics,
    relatedEntities,
    relatedDocuments: related.map((r) => rowToCard(r)),
  };
}

type LoadedDocumentBundle = DocumentBundleRow & {
  related_rows: RecordRow[];
};

const recentlyPublished = publicationProbe(() =>
  query<{ document_id: string; has_ocr: boolean }>(
    `SELECT document_id, has_ocr FROM \`${PROJECT}.${DATASET_CURATED}.jfk_records\`
      WHERE release_set = 'unassigned'
      LIMIT ${DOCUMENT_RECORD_INDEX_MAX_ROWS}`,
  ),
);

async function loadDocumentReadBundle(
  id: string,
  relatedIds: readonly string[] = [],
): Promise<LoadedDocumentBundle | null> {
  const initial = loadDocumentRecordIndex().catch((error) => {
    console.warn(
      "[warehouse] document records index failed; using per-document fallback",
      error,
    );
    return { kind: "unavailable" as const };
  });
  const snapshot = documentRecordIndexCache;
  let index = await initial;
  if (index.kind === "ready" && !index.byId.has(id) && await recentlyPublished(id)) {
    // Concurrent misses must reuse the first refresh, never evict it.
    if (documentRecordIndexCache === snapshot) documentRecordIndexCache = null;
    index = await loadDocumentRecordIndex();
  }
  if (index.kind === "ready") {
    return documentBundleFromRecordIndex(index.byId, id, relatedIds);
  }
  const rows = await query<DocumentBundleRow>(
    buildDocumentReadBundleSql(WAREHOUSE_TABLES, relatedIds),
    { id },
  );
  if (rows.length === 0) return null;
  const target =
    rows.find((row) => row.is_target) ??
    rows.find(
      (row) => row.document_id === id || String(row.naid ?? "") === id,
    ) ??
    rows[0];
  if (!target) return null;
  return {
    ...target,
    related_rows: rows.filter((row) => row.document_id !== target.document_id),
  };
}

async function loadRelatedDocumentRows(
  relatedIds: readonly RelatedDocumentId[],
  bundledRelated: readonly RecordRow[],
  alreadyRequestedIds: readonly string[],
): Promise<RecordRow[]> {
  if (relatedIds.length === 0) return [];
  const requested = new Set(alreadyRequestedIds);
  const bundledById = new Map(
    bundledRelated.map((row) => [row.document_id, row]),
  );
  const missing = relatedIds
    .map((item) => item.document_id)
    .filter((documentId) => !bundledById.has(documentId) && !requested.has(documentId));
  if (missing.length === 0) {
    return relatedIds
      .map((item) => bundledById.get(item.document_id))
      .filter((row): row is RecordRow => !!row);
  }
  const fetched = await query<RecordRow>(
    buildDocumentRelatedCardsSql(WAREHOUSE_TABLES, missing),
  );
  const fetchedById = new Map(fetched.map((row) => [row.document_id, row]));
  return relatedIds
    .map(
      (item) =>
        bundledById.get(item.document_id) ?? fetchedById.get(item.document_id),
    )
    .filter((row): row is RecordRow => !!row);
}

type ThinIndex<T> =
  | { kind: "ready"; byId: Map<string, T> }
  | { kind: "over_cap" }
  | { kind: "unavailable" };

type EntityGraphIndex =
  | { kind: "ready"; graph: DocumentEntityGraph }
  | { kind: "over_cap" }
  | { kind: "unavailable" };

let documentRecordIndexCache: TtlPromiseCache<ThinIndex<RecordRow>> | null = null;
let documentEntityGraphCache: TtlPromiseCache<EntityGraphIndex> | null = null;
let documentTopicMapCache: TtlPromiseCache<ThinIndex<string[]>> | null = null;
let documentOcrPageMetaIndexCache: TtlPromiseCache<ThinIndex<OcrPageMetaRecord>> | null =
  null;

async function resolveDocumentEntityRows(
  entityIndex: EntityGraphIndex,
  lookupId: string,
  canonicalId: string,
  seedRelatedIds: readonly RelatedDocumentId[],
): Promise<{ mapRows: HydratedDocumentMapRow[]; relatedIds: RelatedDocumentId[] }> {
  if (entityIndex.kind === "ready") {
    const relatedIds =
      canonicalId === lookupId
        ? [...seedRelatedIds]
        : relatedDocumentIdsFor(entityIndex.graph, canonicalId);
    return {
      mapRows: mapRowsForDocument(entityIndex.graph, canonicalId),
      relatedIds,
    };
  }
  return loadDocumentEntityFallback(canonicalId);
}

async function loadDocumentEntityFallback(
  documentId: string,
): Promise<{ mapRows: HydratedDocumentMapRow[]; relatedIds: RelatedDocumentId[] }> {
  try {
    const rows = await query<{
      map_rows?: HydratedDocumentMapRow[] | null;
      related_ids?: RelatedDocumentId[] | null;
    }>(buildDocumentEntityFallbackSql(WAREHOUSE_TABLES), { id: documentId });
    return parseDocumentEntityFallbackRow(rows[0] ?? {});
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] document entity fallback unavailable; related entities empty",
      );
      return { mapRows: [], relatedIds: [] };
    }
    throw error;
  }
}

async function loadDocumentRecordIndex(): Promise<ThinIndex<RecordRow>> {
  const cached = readTtlPromiseCache(documentRecordIndexCache);
  if (cached) return cached;
  const promise = query<RecordRow>(
    buildDocumentRecordIndexSql(
      WAREHOUSE_TABLES,
      documentReadIndexScanLimit(DOCUMENT_RECORD_INDEX_MAX_ROWS),
    ),
  )
    .then((rows) => {
      if (isOverIndexCap(rows.length, DOCUMENT_RECORD_INDEX_MAX_ROWS)) {
        console.warn(
          `[warehouse] document records index has ${rows.length} rows; over cap ${DOCUMENT_RECORD_INDEX_MAX_ROWS}, using per-document fallback`,
        );
        return { kind: "over_cap" as const };
      }
      if (rows.length === 0) {
        // The curated table is published with TRUNCATE + INSERT; an empty scan
        // may be a mid-ingest read, so never cache it as a ready index.
        documentRecordIndexCache = null;
        console.warn(
          "[warehouse] document records index scan returned no rows; using per-document fallback",
        );
        return { kind: "unavailable" as const };
      }
      return { kind: "ready" as const, byId: buildDocumentRecordIndex(rows) };
    })
    .catch((error) => {
      documentRecordIndexCache = null;
      if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
        console.warn(
          "[warehouse] document records index unavailable; using per-document fallback",
        );
        return { kind: "unavailable" as const };
      }
      throw error;
    });
  documentRecordIndexCache = {
    expiresAt: Date.now() + DOCUMENT_READ_INDEX_TTL_MS,
    promise,
  };
  return promise;
}

async function loadDocumentEntityGraph(): Promise<EntityGraphIndex> {
  const cached = readTtlPromiseCache(documentEntityGraphCache);
  if (cached) return cached;
  const promise = query<DocumentEntityMapRow>(
    buildDocumentEntityMapSql(
      WAREHOUSE_TABLES,
      documentReadIndexScanLimit(DOCUMENT_ENTITY_MAP_MAX_ROWS),
    ),
  )
    .then((rows) => {
      if (isOverIndexCap(rows.length, DOCUMENT_ENTITY_MAP_MAX_ROWS)) {
        console.warn(
          `[warehouse] document entity map has ${rows.length} rows; over cap ${DOCUMENT_ENTITY_MAP_MAX_ROWS}, using per-document fallback`,
        );
        return { kind: "over_cap" as const };
      }
      return { kind: "ready" as const, graph: buildDocumentEntityGraph(rows) };
    })
    .catch((error) => {
      documentEntityGraphCache = null;
      if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
        console.warn(
          "[warehouse] document entity map unavailable; using per-document fallback",
        );
        return { kind: "unavailable" as const };
      }
      throw error;
    });
  documentEntityGraphCache = {
    expiresAt: Date.now() + DOCUMENT_READ_INDEX_TTL_MS,
    promise,
  };
  return promise;
}

async function loadDocumentTopicMap(): Promise<ThinIndex<string[]>> {
  const cached = readTtlPromiseCache(documentTopicMapCache);
  if (cached) return cached;
  const promise = query<{ document_id: string; topic_slug: string }>(
    buildDocumentTopicMapAllSql(
      WAREHOUSE_TABLES,
      documentReadIndexScanLimit(DOCUMENT_TOPIC_MAP_MAX_ROWS),
    ),
  )
    .then((rows) => {
      if (isOverIndexCap(rows.length, DOCUMENT_TOPIC_MAP_MAX_ROWS)) {
        console.warn(
          `[warehouse] document_topic_map has ${rows.length} rows; over cap ${DOCUMENT_TOPIC_MAP_MAX_ROWS}, using per-document fallback`,
        );
        return { kind: "over_cap" as const };
      }
      const byId = new Map<string, string[]>();
      for (const row of rows) {
        if (!row.document_id || !row.topic_slug) continue;
        const slugs = byId.get(row.document_id) ?? [];
        slugs.push(row.topic_slug);
        byId.set(row.document_id, slugs);
      }
      return { kind: "ready" as const, byId };
    })
    .catch((error) => {
      documentTopicMapCache = null;
      if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
        console.warn(
          "[warehouse] document_topic_map unavailable; falling back to per-document slugs",
        );
        return { kind: "unavailable" as const };
      }
      throw error;
    });
  documentTopicMapCache = {
    expiresAt: Date.now() + DOCUMENT_READ_INDEX_TTL_MS,
    promise,
  };
  return promise;
}

async function loadOcrPageMetaIndex(): Promise<ThinIndex<OcrPageMetaRecord>> {
  if (isOcrPageMetaTableUnavailable()) return { kind: "unavailable" };
  const cached = readTtlPromiseCache(documentOcrPageMetaIndexCache);
  if (cached) return cached;
  const promise = query<Record<string, unknown>>(
    buildDocumentOcrPageMetaIndexSql(
      WAREHOUSE_TABLES,
      documentReadIndexScanLimit(DOCUMENT_OCR_META_MAX_ROWS),
    ),
  )
    .then((rows) => {
      if (isOverIndexCap(rows.length, DOCUMENT_OCR_META_MAX_ROWS)) {
        console.warn(
          `[warehouse] search_ocr_page_meta has ${rows.length} rows; over cap ${DOCUMENT_OCR_META_MAX_ROWS}, using per-document fallback`,
        );
        return { kind: "over_cap" as const };
      }
      const byId = new Map<string, OcrPageMetaRecord>();
      for (const row of rows) {
        const meta = normalizePageMeta(row);
        if (!meta) continue;
        byId.set(meta.document_id, meta);
      }
      return { kind: "ready" as const, byId };
    })
    .catch((error) => {
      documentOcrPageMetaIndexCache = null;
      if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
        console.warn(
          "[warehouse] search_ocr_page_meta index unavailable; document OCR will not scan fat chunk tables",
        );
        markOcrPageMetaTableUnavailable();
        return { kind: "unavailable" as const };
      }
      throw error;
    });
  documentOcrPageMetaIndexCache = {
    expiresAt: Date.now() + DOCUMENT_READ_INDEX_TTL_MS,
    promise,
  };
  return promise;
}

/** Clears document-page indexes. Used by tests. */
export function resetDocumentReadBundleUnavailableForTests(): void {
  documentRecordIndexCache = null;
  documentEntityGraphCache = null;
  documentTopicMapCache = null;
  documentOcrPageMetaIndexCache = null;
}

async function topicCardsFromSlugs(slugs: string[]): Promise<TopicCard[]> {
  const counts = await getThinTopicCountsCached();
  const ordered = sortTopicSlugsByDisplayOrder(
    slugs.filter(
      (slug): slug is string =>
        Boolean(slug && MVP_QUERYABLE_TOPIC_SLUGS.includes(slug)),
    ),
    TOPIC_DISPLAY_ORDER,
  );
  return ordered.map((slug) => topicToCard(slug, counts.get(slug) ?? 0));
}

const DOCUMENT_SITEMAP_TTL_MS = 24 * 60 * 60 * 1000;
const DOCUMENT_SITEMAP_ERROR_TTL_MS = 5 * 60 * 1000;

let documentSitemapCache: { expiresAt: number; ids: string[] } | null = null;

/**
 * Document IDs for the public sitemap.
 *
 * ID-only read of `jfk_records` (no OCR/chunk scan). Cached in-process so
 * crawler hits to /sitemap.xml do not re-query BigQuery on every request.
 *
 * @returns Canonical document_id values, or an empty list when the warehouse
 *   is unavailable.
 */
export async function fetchDocumentSitemapIds(): Promise<string[]> {
  if (useMockData()) {
    return listMockDocuments().map((doc) => doc.id);
  }

  const now = Date.now();
  if (documentSitemapCache && documentSitemapCache.expiresAt > now) {
    return documentSitemapCache.ids;
  }

  try {
    const rows = await query<{ document_id: string }>(
      `SELECT document_id
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_records\`
        WHERE document_id IS NOT NULL
        ORDER BY document_id`,
    );
    const ids = rows
      .map((row) => row.document_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);
    documentSitemapCache = {
      ids,
      expiresAt: now + DOCUMENT_SITEMAP_TTL_MS,
    };
    return ids;
  } catch (error) {
    console.error("fetchDocumentSitemapIds failed", error);
    if (documentSitemapCache) return documentSitemapCache.ids;
    documentSitemapCache = {
      ids: [],
      expiresAt: now + DOCUMENT_SITEMAP_ERROR_TTL_MS,
    };
    return [];
  }
}

/** Clears the in-process document sitemap cache. Used by tests. */
export function clearDocumentSitemapCacheForTests(): void {
  documentSitemapCache = null;
}

export async function fetchCompare(recordId: string): Promise<CompareResponse | null> {
  if (useMockData()) return buildCompareResponse(recordId);

  // The compare surface needs per-release OCR and source-file provenance
  // before warehouse-backed diffs can be trusted. Keep live mode explicit
  // until those tables exist.
  return null;
}

let thinTopicCountsCache: { expiresAt: number; counts: Map<string, number> } | null =
  null;

async function getThinTopicCountsCached(): Promise<Map<string, number>> {
  const now = Date.now();
  if (thinTopicCountsCache && thinTopicCountsCache.expiresAt > now) {
    return thinTopicCountsCache.counts;
  }
  try {
    const rows = await query<{ slug: string; n: number }>(
      buildDocumentTopicCountSql(WAREHOUSE_TABLES),
    );
    const counts = new Map(rows.map((row) => [row.slug, Number(row.n) || 0]));
    thinTopicCountsCache = { counts, expiresAt: now + 5 * 60_000 };
    return counts;
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] document_topic_map counts unavailable; topic chips keep slugs without fat COUNT",
      );
      return new Map();
    }
    throw error;
  }
}

async function fetchDocumentTopics(id: string): Promise<TopicCard[]> {
  try {
    const [rows, counts] = await Promise.all([
      query<{ slug: string }>(buildDocumentTopicSlugsSql(WAREHOUSE_TABLES), {
        id,
      }),
      getThinTopicCountsCached(),
    ]);
    const slugs = sortTopicSlugsByDisplayOrder(
      rows
        .map((row) => row.slug)
        .filter((slug): slug is string =>
          Boolean(slug && MVP_QUERYABLE_TOPIC_SLUGS.includes(slug)),
        ),
      TOPIC_DISPLAY_ORDER,
    );
    return slugs.map((slug) => topicToCard(slug, counts.get(slug) ?? 0));
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] document_topic_map unavailable; document topics empty (no mvp-docs fallback)",
      );
      return [];
    }
    throw error;
  }
}

function truncateAround(text: string, aliases: string[], budget: number): string {
  return windowExcerptAroundAlias(text, aliases, budget);
}

// ---------------------------------------------------------------------------
// SEARCH
// ---------------------------------------------------------------------------

type WarehouseSearchInput = {
  query: string;
  mode: "document" | "mention" | "semantic";
  filters?: SearchFilterInput;
  limit?: number;
  /** Document and mention modes. Semantic ignores this. */
  offset?: number;
};

export async function fetchSearch(
  input: WarehouseSearchInput,
): Promise<SearchResponse> {
  const route = searchRoute(input);
  return withSearchCache(
    searchCacheKey({ ...input, route }),
    () => fetchSearchUncached(input),
  );
}

async function fetchSearchUncached({
  query: q,
  mode,
  filters = {},
  limit = 50,
  offset = 0,
}: WarehouseSearchInput): Promise<SearchResponse> {
  if (useMockData()) {
    return buildSearchResponse({ query: q, mode, filters, limit, offset });
  }

  filters = searchFiltersForMode(mode, filters);
  const qNorm = q.trim();
  if (!qNorm && !hasWarehouseSearchFilters(filters)) {
    const facets = await loadSearchFacets(qNorm, filters);
    return {
      query: "",
      mode,
      total: 0,
      filters: facets,
      results: [],
    };
  }

  if (mode === "semantic") {
    if (isSemanticSearchDisabled()) {
      throw new Error("semantic search is disabled");
    }
    return fetchSemanticSearch({ query: qNorm, filters, limit });
  }
  if (mode === "mention") {
    return fetchMentionSearch({
      query: qNorm,
      filters,
      limit,
      offset,
    });
  }
  const phrase = filters.phrase;
  const effectiveSort = filters.sort ?? phrase?.sort ?? "relevance";
  const archiveId = !phrase ? normalizeArchiveIdentifierQuery(qNorm) : null;
  if (archiveId) {
    const identifierResult = await fetchIdentifierSearch({
      query: qNorm,
      identifier: archiveId,
      filters,
      limit,
      offset,
    });
    if (identifierResult.total > 0) return identifierResult;
  } else if (!phrase && searchRoute({ query: qNorm, mode }) === "title") {
    // Title-shaped queries are mostly crawlers copying exact titles, so a miss
    // and chronological sorts stay on this single bounded path.
    return fetchTitleSearch({ query: qNorm, filters, limit, offset });
  }
  const params: Record<string, unknown> = { qNorm };

  const where: string[] = [];
  // match_confidence is NULL when the query is empty; this clause also
  // enforces "must actually match the query" when a query is present.
  if (qNorm) where.push("match_confidence IS NOT NULL");

  if (filters.confidence?.length) {
    where.push(qNorm ? "match_confidence IN UNNEST(@confidences)" : "FALSE");
    params.confidences = filters.confidence;
  }

  if (filters.agencies?.length) {
    where.push("agency IN UNNEST(@agencies)");
    params.agencies = expandAgencyFilterValues(filters.agencies);
  }
  if (filters.releaseSets?.length) {
    where.push("release_set IN UNNEST(@releaseSets)");
    params.releaseSets = filters.releaseSets;
  }
  if (filters.documentTypes?.length) {
    where.push(`${normalizedDocumentTypeSql("document_type")} IN UNNEST(@documentTypes)`);
    params.documentTypes = filters.documentTypes;
  }
  if (typeof filters.yearFrom === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("start_date")}) >= @yearFrom`);
    params.yearFrom = filters.yearFrom;
  }
  if (typeof filters.yearTo === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("start_date")}) <= @yearTo`);
    params.yearTo = filters.yearTo;
  }
  if (filters.entities?.length) {
    where.push(`document_id IN (
      ${entityDocumentFilterSql(WAREHOUSE_TABLES, filters.graphMatch)}
    )`);
    params.entities = [...new Set(filters.entities)];
  }
  if (filters.topics?.length) {
    // physical-evidence has no jfk_mvp.* table — it redirects to /evidence
    // and is not a documentary topic. An unsupported-only selection matches
    // no documents while remaining visible in the UI so it can be cleared.
    const unionSql = topicDocumentUnionSql(filters.topics);
    where.push(unionSql ? `document_id IN (${unionSql})` : "FALSE");
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const ocrHitIds = qNorm && !phrase ? await fetchOcrHitDocumentIds(qNorm) : [];
  if (!phrase) params.ocrHitIds = ocrHitIds;

  const [results, filterData] = await Promise.all([
    query<
      RecordRow & {
        match_confidence: ConfidenceLevel | null;
        total_count: number;
      }
    >(
      buildDocumentSearchSql(
        WAREHOUSE_TABLES,
        whereSql,
        Number(limit),
        Number(offset),
        phrase,
        effectiveSort,
      ),
      params,
    ),
    loadSearchFacets(qNorm, filters, ocrHitIds),
  ]);

  const total =
    results[0]?.total_count ??
    (offset > 0
      ? (
          await query<{ n: number }>(
            buildDocumentSearchCountSql(WAREHOUSE_TABLES, whereSql, phrase),
            params,
          )
        )[0]?.n ?? 0
      : 0);

  const snippets = phrase ? new Map<string, string>() : await fetchOcrSnippets(
    results.map((row) => row.document_id),
    qNorm,
  );

  const docResults: SearchResult[] = results.map((r) => {
    const body = phrase && r.match_confidence === "medium" ? r.description : snippets.get(r.document_id);
    const snippet = body ? truncateAround(body, [qNorm], 260) : undefined;
    return {
      kind: "document",
      document: rowToCard(r, snippet),
      mentionCount: 0,
      confidence: (r.match_confidence ?? "none") as ConfidenceLevel,
    };
  });

  return {
    query: qNorm,
    mode: "document",
    total,
    filters: filterData,
    results: docResults,
  };
}

// ---------------------------------------------------------------------------
// SEMANTIC SEARCH — Phase 5-A. Embeds the query with RETRIEVAL_QUERY task
// type and runs VECTOR_SEARCH against the chunk_embeddings table built by
// sql/31. Returns MentionExcerpt-shaped results so the existing search UI
// can render them without a new card component; the `score` field carries
// the cosine-based relevance (1 - distance), higher = better.
// ---------------------------------------------------------------------------

async function fetchMentionSearch({
  query: qNorm,
  filters,
  limit,
  offset,
}: {
  query: string;
  filters: SearchFilterInput;
  limit: number;
  offset: number;
}): Promise<SearchResponse> {
  if (!qNorm) {
    return {
      query: "",
      mode: "mention",
      total: 0,
      filters: await loadSearchFacets(qNorm, filters),
      results: [],
    };
  }

  const params: Record<string, unknown> = {};
  const mentionWhere: string[] = [];
  if (filters.agencies?.length) {
    mentionWhere.push("r.agency IN UNNEST(@agencies)");
    params.agencies = expandAgencyFilterValues(filters.agencies);
  }
  if (filters.releaseSets?.length) {
    mentionWhere.push("r.release_set IN UNNEST(@releaseSets)");
    params.releaseSets = filters.releaseSets;
  }
  if (filters.documentTypes?.length) {
    mentionWhere.push(`${normalizedDocumentTypeSql("r.document_type")} IN UNNEST(@documentTypes)`);
    params.documentTypes = filters.documentTypes;
  }
  if (typeof filters.yearFrom === "number") {
    mentionWhere.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) >= @yearFrom`);
    params.yearFrom = filters.yearFrom;
  }
  if (typeof filters.yearTo === "number") {
    mentionWhere.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) <= @yearTo`);
    params.yearTo = filters.yearTo;
  }
  if (filters.entities?.length) {
    mentionWhere.push(`r.document_id IN (
      ${entityDocumentFilterSql(WAREHOUSE_TABLES, filters.graphMatch)}
    )`);
    params.entities = [...new Set(filters.entities)];
  }
  if (filters.topics?.length) {
    const unionSql = topicDocumentUnionSql(filters.topics);
    mentionWhere.push(unionSql ? `r.document_id IN (${unionSql})` : "FALSE");
  }
  const mentionWhereSql = mentionWhere.join(" AND ");

  const ocrHitIds = await fetchOcrHitDocumentIds(qNorm);
  const [ocrRows, facets] = await Promise.all([
    fetchMentionRows({
      whereSql: mentionWhereSql,
      documentIds: ocrHitIds,
      params,
      limit,
      offset,
    }),
    loadSearchFacets(qNorm, filters, ocrHitIds),
  ]);

  const total =
    ocrRows[0]?.total_count ??
    (offset > 0
      ? await fetchMentionTotal(mentionWhereSql, ocrHitIds, params)
      : 0);
  const tokens = passageMatchTokens(qNorm);
  const passages = await fetchMentionPassages(ocrRows, tokens);
  const results: SearchResult[] = ocrRows.map((row) => ({
    kind: "mention",
    mention: mentionForDocument(
      row.document_id, recordDisplayTitle(row), tokens, passages.get(row.document_id),
    ),
  }));

  return {
    query: qNorm,
    mode: "mention",
    total,
    filters: facets,
    results,
  };
}

async function fetchIdentifierSearch({
  query: qNorm,
  identifier,
  filters,
  limit,
  offset,
}: {
  query: string;
  identifier: string;
  filters: SearchFilterInput;
  limit: number;
  offset: number;
}): Promise<SearchResponse> {
  const params: Record<string, unknown> = { qNorm: identifier };
  const where = [
    "(r.document_id = @qNorm OR CAST(r.naid AS STRING) = @qNorm)",
  ];

  if (filters.confidence?.length && !filters.confidence.includes("high")) {
    where.push("FALSE");
  }
  if (filters.agencies?.length) {
    where.push("r.agency IN UNNEST(@agencies)");
    params.agencies = expandAgencyFilterValues(filters.agencies);
  }
  if (filters.releaseSets?.length) {
    where.push("r.release_set IN UNNEST(@releaseSets)");
    params.releaseSets = filters.releaseSets;
  }
  if (filters.documentTypes?.length) {
    where.push(`${normalizedDocumentTypeSql("r.document_type")} IN UNNEST(@documentTypes)`);
    params.documentTypes = filters.documentTypes;
  }
  if (typeof filters.yearFrom === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) >= @yearFrom`);
    params.yearFrom = filters.yearFrom;
  }
  if (typeof filters.yearTo === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) <= @yearTo`);
    params.yearTo = filters.yearTo;
  }
  if (filters.entities?.length) {
    where.push(`r.document_id IN (
      ${entityDocumentFilterSql(WAREHOUSE_TABLES, filters.graphMatch)}
    )`);
    params.entities = [...new Set(filters.entities)];
  }
  if (filters.topics?.length) {
    const unionSql = topicDocumentUnionSql(filters.topics);
    where.push(unionSql ? `r.document_id IN (${unionSql})` : "FALSE");
  }

  const rows = await query<
    RecordRow & {
      match_confidence: ConfidenceLevel;
      total_count: number;
    }
  >(
    buildIdentifierSearchSql(
      WAREHOUSE_TABLES,
      where.join(" AND "),
      Number(limit),
      Number(offset),
    ),
    params,
  );
  const total = rows[0]?.total_count ?? 0;
  const results: SearchResult[] = rows.map((row) => ({
    kind: "document",
    document: rowToCard(row),
    mentionCount: 0,
    confidence: "high",
  }));

  return {
    query: qNorm,
    mode: "document",
    total,
    filters: identifierSearchFilters(rows, filters, total),
    results,
  };
}

function identifierSearchFilters(
  rows: RecordRow[],
  selected: SearchFilterInput,
  total: number,
): SearchFacetData {
  const rawAgencyCounts: Record<string, number> = {};
  const releaseSetCounts: Record<string, number> = {};
  const documentTypeCounts: Record<string, number> = {};
  for (const row of rows) {
    if (row.agency) {
      rawAgencyCounts[row.agency] = (rawAgencyCounts[row.agency] ?? 0) + 1;
    }
    if (row.release_set) {
      releaseSetCounts[row.release_set] = (releaseSetCounts[row.release_set] ?? 0) + 1;
    }
    const normalizedType = normalizeDocumentType(row.document_type);
    if (normalizedType) {
      documentTypeCounts[normalizedType] = (documentTypeCounts[normalizedType] ?? 0) + 1;
    }
  }
  const agencyCounts = mergeAgencyCounts(rawAgencyCounts);
  const agencies = rankedFacetValues(
    agencyCounts,
    (selected.agencies ?? []).map(canonicalizeAgencyLabel).filter(Boolean),
  );
  const releaseSets = rankedFacetValues(releaseSetCounts, selected.releaseSets ?? []);
  const documentTypes = rankedFacetValues(documentTypeCounts, selected.documentTypes ?? []);
  const topics = selected.topics ?? [];
  const entities = selected.entities ?? [];
  return {
    countScope: "query",
    years: denseSearchFacetYears(),
    yearCounts: {},
    yearBounds: SEARCH_FACET_YEAR_BOUNDS,
    agencies,
    agencyCounts,
    topics,
    topicLabels: Object.fromEntries(
      topics.map((slug) => [slug, TOPIC_CATALOG[slug]?.title ?? slug]),
    ),
    topicCounts: Object.fromEntries(topics.map((slug) => [slug, total])),
    entities,
    entityLabels: Object.fromEntries(entities.map((id) => [id, id])),
    entityCounts: Object.fromEntries(entities.map((id) => [id, total])),
    releaseSets,
    releaseSetLabels: Object.fromEntries(
      releaseSets.map((value) => [value, formatReleaseSetLabel(value)]),
    ),
    releaseSetCounts,
    documentTypes,
    documentTypeLabels: { ...DOCUMENT_TYPE_LABELS },
    documentTypeCounts,
    confidence: total > 0 ? ["high"] : [],
    confidenceCounts: total > 0 ? { high: total } : {},
  };
}

type TitleSearchRow = RecordRow & { title_rank: number };

type TitleSearchGroup = {
  agency: string | null;
  start_year: number | null;
  match_count: number;
  agency_selected_count: number;
  year_selected_count: number;
  selected_count: number;
  page_rows: TitleSearchRow[] | null;
};

async function fetchTitleSearch({
  query: searchQuery,
  filters,
  limit,
  offset,
}: {
  query: string;
  filters: SearchFilterInput;
  limit: number;
  offset: number;
}): Promise<SearchResponse> {
  const params: Record<string, unknown> = { titleNorm: normalizeTitleQuery(searchQuery) };
  const where: string[] = [];
  // Agency and year selections are applied inside the query's counts, not in
  // WHERE, so their facets can exclude their own selection.
  if (filters.agencies?.length) {
    params.agencies = expandAgencyFilterValues(filters.agencies);
  }
  if (typeof filters.yearFrom === "number") params.yearFrom = filters.yearFrom;
  if (typeof filters.yearTo === "number") params.yearTo = filters.yearTo;
  if (filters.releaseSets?.length) {
    where.push("r.release_set IN UNNEST(@releaseSets)");
    params.releaseSets = filters.releaseSets;
  }
  if (filters.documentTypes?.length) {
    where.push(`${normalizedDocumentTypeSql("r.document_type")} IN UNNEST(@documentTypes)`);
    params.documentTypes = filters.documentTypes;
  }
  if (filters.entities?.length) {
    where.push(`r.document_id IN (
      ${entityDocumentFilterSql(WAREHOUSE_TABLES, filters.graphMatch)}
    )`);
    params.entities = [...new Set(filters.entities)];
  }
  if (filters.topics?.length) {
    const unionSql = topicDocumentUnionSql(filters.topics);
    where.push(unionSql ? `r.document_id IN (${unionSql})` : "FALSE");
  }

  const sort = filters.sort ?? "relevance";
  const groups = await query<TitleSearchGroup>(
    buildTitleSearchSql(
      WAREHOUSE_TABLES,
      where.join(" AND "),
      limit,
      offset,
      {
        agencies: "agencies" in params,
        yearFrom: "yearFrom" in params,
        yearTo: "yearTo" in params,
      },
      sort,
    ),
    params,
  );

  // Title matches are all "high"; a confidence filter without it hides them,
  // while the confidence facet still reports how many High matches exist.
  const confidenceSelected =
    !filters.confidence?.length || filters.confidence.includes("high");
  // Facet counts (agency, year, confidence) are full match counts, as on the
  // other search paths. Only `total` is clamped: at most
  // TITLE_SEARCH_MAX_ROWS rows can be served, so the UI never offers a page
  // that comes back empty.
  const highCount = groups.reduce((sum, group) => sum + Number(group.selected_count), 0);
  const total = confidenceSelected ? Math.min(highCount, TITLE_SEARCH_MAX_ROWS) : 0;

  const rawAgencyCounts: Record<string, number> = {};
  const yearCounts: Record<string, number> = {};
  if (confidenceSelected) {
    for (const group of groups) {
      const agencyN = Number(group.year_selected_count);
      if (group.agency !== null && agencyN > 0) {
        rawAgencyCounts[group.agency] = (rawAgencyCounts[group.agency] ?? 0) + agencyN;
      }
      const year = group.start_year === null ? null : Number(group.start_year);
      const yearN = Number(group.agency_selected_count);
      if (
        year !== null &&
        yearN > 0 &&
        year >= SEARCH_FACET_YEAR_BOUNDS.min &&
        year <= SEARCH_FACET_YEAR_BOUNDS.max
      ) {
        yearCounts[String(year)] = (yearCounts[String(year)] ?? 0) + yearN;
      }
    }
  }
  const agencyCounts = mergeAgencyCounts(rawAgencyCounts);

  const page = !confidenceSelected || offset >= total
    ? []
    : groups
      .flatMap((group) => group.page_rows ?? [])
      .sort((a, b) => compareTitleSearchRows(a, b, sort))
      .slice(offset, Math.min(offset + limit, total));
  const results: SearchResult[] = page.map((row) => ({
    kind: "document",
    document: rowToCard(row),
    mentionCount: 0,
    confidence: "high",
  }));

  const topics = filters.topics ?? [];
  const entities = filters.entities ?? [];
  const releaseSets = filters.releaseSets ?? [];
  const documentTypes = filters.documentTypes ?? [];
  return {
    query: searchQuery,
    mode: "document",
    total,
    filters: {
      countScope: "query",
      years: denseSearchFacetYears(),
      yearCounts,
      yearBounds: SEARCH_FACET_YEAR_BOUNDS,
      agencies: rankedFacetValues(
        agencyCounts,
        (filters.agencies ?? []).map(canonicalizeAgencyLabel).filter(Boolean),
      ),
      agencyCounts,
      // Topic, entity, release set, and document type counts aren't computed on
      // the title path; selected values stay visible so they can be cleared.
      topics,
      topicLabels: Object.fromEntries(
        topics.map((slug) => [slug, TOPIC_CATALOG[slug]?.title ?? slug]),
      ),
      topicCounts: {},
      entities,
      entityLabels: Object.fromEntries(entities.map((id) => [id, id])),
      entityCounts: {},
      releaseSets,
      releaseSetLabels: Object.fromEntries(
        releaseSets.map((value) => [value, formatReleaseSetLabel(value)]),
      ),
      releaseSetCounts: {},
      documentTypes,
      documentTypeLabels: { ...DOCUMENT_TYPE_LABELS },
      documentTypeCounts: {},
      confidence: highCount > 0 ? ["high"] : [],
      confidenceCounts: highCount > 0 ? { high: highCount } : {},
    },
    results,
  };
}

function compareTitleSearchRows(
  a: TitleSearchRow,
  b: TitleSearchRow,
  sort: SearchSort = "relevance",
): number {
  const rankA = Number(a.title_rank), rankB = Number(b.title_rank);
  const dateA = readDate(a.start_date) ?? "";
  const dateB = readDate(b.start_date) ?? "";
  if (sort === "oldest" || sort === "newest") {
    if (dateA !== dateB) {
      if (!dateA) return 1;
      if (!dateB) return -1;
      return sort === "oldest" ? (dateA < dateB ? -1 : 1) : (dateA > dateB ? -1 : 1);
    }
    if (rankA !== rankB) return rankA - rankB;
  } else {
    if (rankA !== rankB) return rankA - rankB;
    if (dateA !== dateB) return dateA > dateB ? -1 : 1;
  }
  if (a.document_id === b.document_id) return 0;
  return a.document_id < b.document_id ? -1 : 1;
}

type SemanticHitRow = {
  chunk_id: string;
  chunk_order: number;
  document_id: string;
  naid: string;
  page_label: string | null;
  distance: number;
  title: string;
  agency: string | null;
  description: string | null;
  document_type: string | null;
  chunk_text: string;
};

async function fetchSemanticSearch({
  query: q,
  filters,
  limit,
}: {
  query: string;
  filters: SearchFilterInput;
  limit: number;
}): Promise<SearchResponse> {
  const qNorm = q.trim();
  if (!qNorm) {
    return {
      query: "",
      mode: "semantic",
      total: 0,
      filters: emptySearchFilters(),
      results: [],
    };
  }

  const facets = await loadSearchFacets(qNorm, filters);
  const hasMetadataFilters =
    !!filters.agencies?.length ||
    !!filters.entities?.length ||
    !!filters.topics?.length ||
    !!filters.releaseSets?.length ||
    !!filters.documentTypes?.length ||
    typeof filters.yearFrom === "number" ||
    typeof filters.yearTo === "number";
  const candidateLimit = semanticCandidateLimit(limit, hasMetadataFilters);
  const params: Record<string, unknown> = { q: qNorm, limit, candidateLimit };
  const where: string[] = [];
  if (filters.agencies?.length) {
    where.push("r.agency IN UNNEST(@agencies)");
    params.agencies = expandAgencyFilterValues(filters.agencies);
  }
  if (filters.releaseSets?.length) {
    where.push("r.release_set IN UNNEST(@releaseSets)");
    params.releaseSets = filters.releaseSets;
  }
  if (filters.documentTypes?.length) {
    where.push(`${normalizedDocumentTypeSql("r.document_type")} IN UNNEST(@documentTypes)`);
    params.documentTypes = filters.documentTypes;
  }
  if (typeof filters.yearFrom === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) >= @yearFrom`);
    params.yearFrom = filters.yearFrom;
  }
  if (typeof filters.yearTo === "number") {
    where.push(`EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) <= @yearTo`);
    params.yearTo = filters.yearTo;
  }
  if (filters.entities?.length) {
    where.push(`r.document_id IN (
      ${entityDocumentFilterSql(WAREHOUSE_TABLES, filters.graphMatch)}
    )`);
    params.entities = [...new Set(filters.entities)];
  }
  if (filters.topics?.length) {
    const unionSql = topicDocumentUnionSql(filters.topics);
    where.push(unionSql ? `r.document_id IN (${unionSql})` : "FALSE");
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await query<SemanticHitRow>(
    `
    WITH query_emb AS (
      SELECT ml_generate_embedding_result AS embedding
      FROM ML.GENERATE_EMBEDDING(
        MODEL \`${PROJECT}.${DATASET_CURATED}.text_embedding\`,
        (SELECT @q AS content),
        STRUCT(TRUE AS flatten_json_output, 'RETRIEVAL_QUERY' AS task_type)
      )
    ),
    hits AS (
      SELECT
        base.chunk_id,
        base.document_id,
        base.naid,
        base.page_label,
        distance
      FROM VECTOR_SEARCH(
        TABLE \`${PROJECT}.${DATASET_CURATED}.chunk_embeddings\`,
        'embedding',
        (SELECT embedding FROM query_emb),
        top_k => @candidateLimit,
        distance_type => 'COSINE'
      )
    )
    SELECT
      h.chunk_id,
      c.chunk_order,
      h.document_id,
      h.naid,
      h.page_label,
      h.distance,
      r.title,
      r.agency,
      r.description,
      r.document_type,
      c.chunk_text
    FROM hits h
    JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r USING (document_id)
    JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_text_chunks\` c USING (chunk_id)
    ${whereSql}
    ORDER BY h.distance ASC
    LIMIT @limit
    `,
    params,
  );

  const results: SearchResult[] = rows.map((r) => ({
    kind: "mention",
    mention: {
      id: `sem-${r.chunk_id}`,
      documentId: r.document_id,
      documentTitle: recordDisplayTitle(r),
      documentHref: documentReaderHref(r.document_id, r.chunk_order),
      excerpt: truncateAround(r.chunk_text, [qNorm], 280),
      matchedTerms: [qNorm],
      confidence: "medium" as ConfidenceLevel,
      source: "semantic",
      pageLabel: r.page_label,
      chunkOrder: r.chunk_order,
      score: Math.max(0, Math.min(1, 1 - r.distance)),
    },
  }));

  return {
    query: qNorm,
    mode: "semantic",
    total: results.length,
    filters: facets,
    results,
  };
}

// ---------------------------------------------------------------------------
// ENTITY CO-OCCURRENCE — Phase 5-C. Reads sql/32 entity_cooccurrence and
// sums counts over the requested [yearFrom, yearTo] window. Pairs below
// minCount are dropped; isolated nodes (no remaining peers) are dropped too.
// ---------------------------------------------------------------------------

function hasWarehouseSearchFilters(filters: SearchFilterInput): boolean {
  return (
    !!filters.agencies?.length ||
    !!filters.topics?.length ||
    !!filters.entities?.length ||
    !!filters.releaseSets?.length ||
    !!filters.documentTypes?.length ||
    !!filters.confidence?.length ||
    typeof filters.yearFrom === "number" ||
    typeof filters.yearTo === "number"
  );
}

function topicDocumentUnionSql(slugs: readonly string[]): string {
  return slugs
    .filter(
      (slug) =>
        TOPIC_CATALOG[slug] && MVP_QUERYABLE_TOPIC_SLUGS.includes(slug),
    )
    .map(
      (slug) =>
        `SELECT document_id FROM \`${PROJECT}.${DATASET_MVP}.${TOPIC_CATALOG[slug]!.mvpTable}\``,
    )
    .join(" UNION ALL ");
}

function emptySearchFilters(): import("./api-types").SearchFilters {
  return {
    countScope: "corpus",
    years: [],
    yearCounts: {},
    yearBounds: SEARCH_FACET_YEAR_BOUNDS,
    agencies: [],
    agencyCounts: {},
    topics: [],
    topicLabels: {},
    topicCounts: {},
    entities: [],
    entityLabels: {},
    entityCounts: {},
    releaseSets: [],
    releaseSetLabels: {},
    releaseSetCounts: {},
    documentTypes: [],
    documentTypeLabels: { ...DOCUMENT_TYPE_LABELS },
    documentTypeCounts: {},
    confidence: ["high", "medium", "low"],
    confidenceCounts: {},
  };
}

const COOC_YEAR_MIN = 1950;
const COOC_YEAR_MAX = 2005;

type CooccurrenceRow = {
  entity_a: string;
  entity_b: string;
  n: number;
};

type CooccurrenceDocumentRow = RecordRow & {
  entity_a: string;
  entity_b: string;
  rn: number;
};

export async function fetchEntityCooccurrence({
  yearFrom = COOC_YEAR_MIN,
  yearTo = COOC_YEAR_MAX,
  minCount = 2,
}: {
  yearFrom?: number;
  yearTo?: number;
  minCount?: number;
} = {}): Promise<CooccurrenceGraph> {
  if (useMockData()) {
    return buildEntityCooccurrence({ yearFrom, yearTo, minCount });
  }

  const lo = Math.max(COOC_YEAR_MIN, Math.min(yearFrom, yearTo));
  const hi = Math.min(COOC_YEAR_MAX, Math.max(yearFrom, yearTo));

  const [pairRows, documentRows, entities] = await Promise.all([
    query<CooccurrenceRow>(
      `SELECT entity_a, entity_b, SUM(cooccurrence_count) AS n
         FROM \`${PROJECT}.${DATASET_CURATED}.entity_cooccurrence\`
        WHERE year BETWEEN @lo AND @hi
        GROUP BY entity_a, entity_b
        HAVING n >= @minCount
        ORDER BY n DESC`,
      { lo, hi, minCount },
    ),
    query<CooccurrenceDocumentRow>(
      `WITH eligible_pairs AS (
         SELECT entity_a, entity_b, SUM(cooccurrence_count) AS n
           FROM \`${PROJECT}.${DATASET_CURATED}.entity_cooccurrence\`
          WHERE year BETWEEN @lo AND @hi
          GROUP BY entity_a, entity_b
         HAVING n >= @minCount
       ),
       pair_docs AS (
         SELECT
           ep.entity_a,
           ep.entity_b,
           r.document_id,
           CAST(r.naid AS STRING) AS naid,
           r.title,
           r.description,
           r.record_group,
           r.agency,
           r.collection_name,
           r.start_date,
           r.end_date,
           r.release_date,
           r.release_set,
           r.source_url,
           r.thumbnail_url,
           r.digital_object_url,
           r.document_type,
           r.has_ocr,
           r.has_digital_object,
           r.num_pages,
           r.pages_released,
           r.withholding_status,
           ROW_NUMBER() OVER (
             PARTITION BY ep.entity_a, ep.entity_b
             ORDER BY ${cleanSqlDateExpr("r.start_date")} DESC NULLS LAST, r.document_id
           ) AS rn
         FROM eligible_pairs ep
         JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\` a
           ON a.entity_id = ep.entity_a
          AND a.confidence IN ('high', 'medium')
         JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_document_entity_map\` b
           ON b.document_id = a.document_id
          AND b.entity_id = ep.entity_b
          AND b.confidence IN ('high', 'medium')
         JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r
           ON r.document_id = a.document_id
        WHERE ${cleanSqlDateExpr("r.start_date")} IS NOT NULL
          AND EXTRACT(YEAR FROM ${cleanSqlDateExpr("r.start_date")}) BETWEEN @lo AND @hi
       )
       SELECT *
         FROM pair_docs
        WHERE rn <= 4
        ORDER BY entity_a, entity_b, rn`,
      { lo, hi, minCount },
    ),
    loadEntities(),
  ]);

  const documentsByPair = new Map<string, DocumentCard[]>();
  for (const row of documentRows) {
    const key = cooccurrencePairKey(row.entity_a, row.entity_b);
    const list = documentsByPair.get(key) ?? [];
    list.push(rowToCard(row));
    documentsByPair.set(key, list);
  }

  const connectedIds = new Set<string>();
  const degreeById = new Map<string, number>();
  const links: CooccurrenceLink[] = [];
  for (const r of pairRows) {
    const docs = documentsByPair.get(cooccurrencePairKey(r.entity_a, r.entity_b)) ?? [];
    if (docs.length === 0) continue;
    connectedIds.add(r.entity_a);
    connectedIds.add(r.entity_b);
    degreeById.set(r.entity_a, (degreeById.get(r.entity_a) ?? 0) + 1);
    degreeById.set(r.entity_b, (degreeById.get(r.entity_b) ?? 0) + 1);
    links.push({
      source: r.entity_a,
      target: r.entity_b,
      count: r.n,
      documents: docs,
    });
  }

  const nodes: CooccurrenceNode[] = entities
    .filter((e) => connectedIds.has(e.entity_id))
    .map((e) => ({
      id: e.entity_id,
      name: e.entity_name,
      type: e.entity_type,
      degree: degreeById.get(e.entity_id) ?? 0,
    }))
    .sort((a, b) => b.degree - a.degree);

  return addMediaAssetsToCooccurrenceGraph(
    {
      nodes,
      links,
      yearBounds: { min: COOC_YEAR_MIN, max: COOC_YEAR_MAX },
      appliedRange: { yearFrom: lo, yearTo: hi },
    },
    {
      entityNodes: entities.map((entity) => ({
        id: entity.entity_id,
        name: entity.entity_name,
        type: entity.entity_type,
      })),
      topicLabels: Object.fromEntries(
        Object.entries(TOPIC_CATALOG).map(([slug, topic]) => [slug, topic.title]),
      ),
    },
  );
}

function cooccurrencePairKey(source: string, target: string): string {
  return `${source}--${target}`;
}

const SEARCH_CORPUS_CACHE_TTL_MS = 60 * 60_000;
let corpusSearchFacetsCache: TtlPromiseCache<SearchFacetData> | null = null;
let topicMembershipCache: TtlPromiseCache<Map<string, string[]>> | null = null;

type MentionRow = {
  document_id: string;
  naid: string;
  title: string;
  agency: string | null;
  description: string | null;
  document_type: string | null;
  doc_shard: number;
  total_count: number;
};

async function fetchMentionPassages(rows: MentionRow[], tokens: string[]) {
  const byId = new Map<string, MentionPassage>();
  if (!rows.length || !tokens.length) return byId;
  const shards = [...new Set(rows.map((r) => Number(r.doc_shard)))];
  try {
    const passages = await query<MentionPassage>(
      buildMentionPassagesSql(WAREHOUSE_TABLES, rows.map((r) => r.document_id)),
      { shards, tokens },
    );
    for (const row of passages) byId.set(row.document_id, row);
  } catch (error) {
    if (!isBigQueryNotFound(error) && !isBigQueryBytesBilledExceeded(error)) throw error;
    console.warn("[warehouse] No verified OCR passages available, returning document links");
  }
  return byId;
}

async function fetchMentionRows({
  whereSql,
  documentIds,
  params,
  limit,
  offset,
}: {
  whereSql: string;
  documentIds: readonly string[];
  params: Record<string, unknown>;
  limit: number;
  offset: number;
}): Promise<MentionRow[]> {
  if (documentIds.length === 0) return [];
  try {
    return await query<MentionRow>(
      buildMentionSearchSql(
        WAREHOUSE_TABLES,
        whereSql,
        documentIds,
        Number(limit),
        Number(offset),
      ),
      params,
    );
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn("[warehouse] mention OCR scan skipped");
      return [];
    }
    throw error;
  }
}

async function fetchMentionTotal(
  whereSql: string,
  documentIds: readonly string[],
  params: Record<string, unknown>,
): Promise<number> {
  if (documentIds.length === 0) return 0;
  try {
    const rows = await query<{ n: number }>(
      buildMentionSearchCountSql(WAREHOUSE_TABLES, whereSql, documentIds),
      params,
    );
    return rows[0]?.n ?? 0;
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      return 0;
    }
    throw error;
  }
}

async function fetchOcrSnippets(
  documentIds: string[],
  qNorm: string,
): Promise<Map<string, string>> {
  if (documentIds.length === 0 || !qNorm) return new Map();
  try {
    const rows = await query<{ document_id: string; hit_text: string | null }>(
      buildOcrSnippetSql(WAREHOUSE_TABLES, documentIds),
    );
    return new Map(
      rows
        .filter((row) => row.hit_text)
        .map((row) => [row.document_id, row.hit_text as string]),
    );
  } catch (error) {
    if (isBigQueryBytesBilledExceeded(error) || isBigQueryNotFound(error)) {
      console.warn("[warehouse] OCR snippet scan skipped");
      return new Map();
    }
    throw error;
  }
}

async function fetchOcrHitDocumentIds(qNorm: string): Promise<string[]> {
  const tokens = ocrLookupTokens(qNorm);
  if (tokens.length === 0) return [];
  try {
    const rows = await query<{ document_id: string }>(
      buildOcrHitDocumentIdSql(WAREHOUSE_TABLES, tokens.length),
      ocrTokenParams(tokens),
    );
    return rows.map((row) => row.document_id);
  } catch (error) {
    if (isBigQueryBytesBilledExceeded(error) || isBigQueryNotFound(error)) {
      console.warn(
        "[warehouse] OCR token lookup skipped:",
        isBigQueryNotFound(error)
          ? "search_ocr_document_tokens missing (run sql/33)"
          : "bytes billed cap",
      );
      return [];
    }
    throw error;
  }
}

type DocumentOcrPageMeta = OcrPageMetaRecord;

type DocumentOcrPageRow = {
  chunk_id: string;
  chunk_order: number;
  chunk_text: string;
  page_label: string | null;
  source_type: string;
  prev_chunk_order: number | null;
  next_chunk_order: number | null;
};

type DocumentOcrFirstPage =
  | {
      kind: "page";
      meta: DocumentOcrPageMeta;
      page: DocumentOcrPageRow;
      lastPageLabel: string | null;
    }
  | { kind: "unavailable" }
  | { kind: "none" };

function asInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  if (value && typeof value === "object" && "value" in value) {
    return asInt((value as { value: unknown }).value);
  }
  return null;
}

function asConfidenceLevel(value: string): ConfidenceLevel {
  if (value === "high" || value === "medium" || value === "low" || value === "none") {
    return value;
  }
  return "low";
}

function normalizePageMeta(
  row: Record<string, unknown> | DocumentOcrPageMeta,
): DocumentOcrPageMeta | null {
  const documentId = String(row.document_id ?? "");
  const chunkCount = asInt(row.chunk_count);
  const first = asInt(row.first_chunk_order);
  const last = asInt(row.last_chunk_order);
  const shard = asInt(row.doc_shard);
  if (!documentId || chunkCount == null || first == null || last == null || shard == null) {
    return null;
  }
  return {
    document_id: documentId,
    chunk_count: chunkCount,
    first_chunk_order: first,
    last_chunk_order: last,
    doc_shard: shard,
  };
}

function normalizePageRow(
  row: Record<string, unknown> | DocumentOcrPageRow,
): DocumentOcrPageRow | null {
  const chunkOrder = asInt(row.chunk_order);
  const text = typeof row.chunk_text === "string" ? row.chunk_text : null;
  if (chunkOrder == null || text == null) return null;
  return {
    chunk_id: String(row.chunk_id ?? `${chunkOrder}`),
    chunk_order: chunkOrder,
    chunk_text: text,
    page_label: typeof row.page_label === "string" ? row.page_label : null,
    source_type: typeof row.source_type === "string" ? row.source_type : "abbyy_ocr",
    prev_chunk_order: asInt(row.prev_chunk_order),
    next_chunk_order: asInt(row.next_chunk_order),
  };
}

async function fetchDocumentOcrPageMeta(
  documentId: string,
  expectsText?: boolean,
): Promise<{ kind: "meta"; meta: DocumentOcrPageMeta } | { kind: "none" } | { kind: "unavailable" }> {
  if (isOcrPageMetaTableUnavailable()) return { kind: "unavailable" };
  const cached = ocrPageMetaCache.get(documentId);
  if (cached) return { kind: "meta", meta: cached };

  const initial = loadOcrPageMetaIndex();
  const snapshot = documentOcrPageMetaIndexCache;
  let index = await initial;
  // A fresh record row already tells us if its OCR should exist.
  if (index.kind === "ready" && !index.byId.has(documentId) &&
      (expectsText ?? await recentlyPublished(documentId, true))) {
    if (documentOcrPageMetaIndexCache === snapshot) documentOcrPageMetaIndexCache = null;
    index = await loadOcrPageMetaIndex();
  }
  if (index.kind === "ready") {
    const meta = index.byId.get(documentId) ?? null;
    if (!meta) return { kind: "none" };
    ocrPageMetaCache.setPositive(documentId, meta);
    return { kind: "meta", meta };
  }

  try {
    const rows = await query<Record<string, unknown>>(
      buildDocumentPageMetaSql(WAREHOUSE_TABLES),
      { id: documentId },
    );
    const meta = rows[0] ? normalizePageMeta(rows[0]) : null;
    if (!meta) return { kind: "none" };
    ocrPageMetaCache.setPositive(documentId, meta);
    return { kind: "meta", meta };
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] search_ocr_page_meta unavailable; document OCR will not scan fat chunk tables",
      );
      markOcrPageMetaTableUnavailable();
      return { kind: "unavailable" };
    }
    throw error;
  }
}

async function fetchDocumentOcrPageRow(
  documentId: string,
  shard: number,
  chunkOrder: number,
  archived: boolean,
): Promise<DocumentOcrPageRow | "unavailable" | null> {
  const pages = await fetchDocumentOcrPageRows(documentId, shard, [chunkOrder], archived);
  if (pages === "unavailable") return "unavailable";
  return pages.get(chunkOrder) ?? null;
}

async function fetchDocumentOcrPageRows(
  documentId: string,
  shard: number,
  chunkOrders: number[],
  archived = false,
): Promise<Map<number, DocumentOcrPageRow> | "unavailable"> {
  const unique = [
    ...new Set(
      chunkOrders.filter((order) => Number.isFinite(order)).map((order) =>
        Math.trunc(order),
      ),
    ),
  ];
  if (unique.length === 0) return new Map();
  try {
    const rows = await query<Record<string, unknown>>(
      archived
        ? `SELECT chunk_id, chunk_order, chunk_text, page_label,
                  prev_chunk_order, next_chunk_order, 'archived_ocr' AS source_type
           FROM \`${PROJECT}.${DATASET_CURATED}.ocr_citation_archive\`
           WHERE document_id = @id AND doc_shard = @shard
             AND chunk_order IN UNNEST(@chunkOrders)`
        : unique.length === 1
          ? buildDocumentOnePageSql(WAREHOUSE_TABLES)
          : buildDocumentPagesSql(WAREHOUSE_TABLES),
      !archived && unique.length === 1
        ? { id: documentId, shard, chunkOrder: unique[0] }
        : { id: documentId, shard, chunkOrders: unique },
    );
    const pages = new Map<number, DocumentOcrPageRow>();
    for (const row of rows) {
      const page = normalizePageRow(row);
      if (page) pages.set(page.chunk_order, page);
    }
    return pages;
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] search_ocr_pages unavailable; document OCR will not scan fat chunk tables",
      );
      return "unavailable";
    }
    throw error;
  }
}

async function fetchDocumentOcrFirstPage(
  documentId: string,
  chunkOrder?: number | null,
  expectsText?: boolean,
): Promise<DocumentOcrFirstPage> {
  const metaResult = await fetchDocumentOcrPageMeta(documentId, expectsText);
  if (metaResult.kind !== "meta") return metaResult;
  return fetchDocumentOcrFirstPageFromMeta(documentId, metaResult.meta, chunkOrder);
}

async function fetchDocumentOcrFirstPageFromMeta(
  documentId: string,
  current: OcrPageMetaRecord | null,
  chunkOrder?: number | null,
): Promise<DocumentOcrFirstPage> {
  if (!current) return { kind: "none" };
  ocrPageMetaCache.setPositive(documentId, current);
  const { requested, meta, archived, reserved } = resolveOcrCitation(current, chunkOrder);
  const chunkOrders = [requested];
  if (requested !== meta.last_chunk_order) {
    chunkOrders.push(meta.last_chunk_order);
  }
  const pages = await fetchDocumentOcrPageRows(
    documentId,
    meta.doc_shard,
    chunkOrders,
    archived,
  );
  if (pages === "unavailable") return { kind: "unavailable" };
  let page = pages.get(requested) ?? null;
  // A missing citation in either edition must never display a different passage.
  if (!page && reserved) return { kind: "unavailable" };
  if (!page && requested !== meta.first_chunk_order) {
    const firstPages = await fetchDocumentOcrPageRows(
      documentId,
      meta.doc_shard,
      [meta.first_chunk_order],
    );
    if (firstPages === "unavailable") return { kind: "unavailable" };
    page = firstPages.get(meta.first_chunk_order) ?? null;
  }
  if (!page) return { kind: "unavailable" };
  const lastLabelSource =
    pages.get(meta.last_chunk_order) ??
    (requested === meta.last_chunk_order ? page : null);
  return {
    kind: "page",
    meta,
    page,
    lastPageLabel: lastLabelSource?.page_label ?? null,
  };
}

function mockDocumentOcrPage(id: string, chunkOrder?: number | null): DocumentOcrPageResponse | null {
  const mock = buildDocumentResponse(id);
  if (!mock) return null;
  const text = mock.document.ocrExcerpt;
  if (!text) {
    return mock.document.hasOcr
      ? {
          documentId: mock.document.id,
          page: null,
          prevChunkOrder: null,
          nextChunkOrder: null,
          chunkCount: 0,
          firstChunkOrder: null,
          lastChunkOrder: null,
          ocrBodyUnavailable: true,
        }
      : null;
  }
  const order = chunkOrder ?? 1;
  return {
    documentId: mock.document.id,
    page: {
      pageLabel: mock.document.ocrPages?.[0]?.pageLabel ?? "p. 1",
      text,
      chunkOrder: order,
    },
    prevChunkOrder: null,
    nextChunkOrder: null,
    chunkCount: 1,
    firstChunkOrder: order,
    lastChunkOrder: order,
  };
}

/**
 * One OCR page for the document reader. Never reads the unpartitioned
 * OCR body tables. Missing sql/35 degrades honestly.
 */
export async function fetchDocumentOcrPage(
  id: string,
  chunkOrder?: number | null,
): Promise<DocumentOcrPageResponse | null> {
  if (useMockData()) return mockDocumentOcrPage(id, chunkOrder);

  const resolvedId = resolveWarehouseDocumentId(id);
  const metaResult = await fetchDocumentOcrPageMeta(resolvedId);
  if (metaResult.kind === "unavailable") {
    return {
      documentId: resolvedId,
      page: null,
      prevChunkOrder: null,
      nextChunkOrder: null,
      chunkCount: 0,
      firstChunkOrder: null,
      lastChunkOrder: null,
      ocrBodyUnavailable: true,
    };
  }
  if (metaResult.kind === "none") return null;

  const { requested, meta, archived } = resolveOcrCitation(metaResult.meta, chunkOrder);
  const page = await fetchDocumentOcrPageRow(resolvedId, meta.doc_shard, requested, archived);
  if (page === "unavailable") {
    return {
      documentId: meta.document_id,
      page: null,
      prevChunkOrder: null,
      nextChunkOrder: null,
      chunkCount: meta.chunk_count,
      firstChunkOrder: meta.first_chunk_order,
      lastChunkOrder: meta.last_chunk_order,
      ocrBodyUnavailable: true,
    };
  }
  if (!page) return null;

  return {
    documentId: meta.document_id,
    page: {
      pageLabel: page.page_label || `chunk ${page.chunk_order}`,
      text: page.chunk_text,
      chunkOrder: page.chunk_order,
      ...(archived && { archived: true }),
    },
    prevChunkOrder: page.prev_chunk_order,
    nextChunkOrder: page.next_chunk_order,
    chunkCount: meta.chunk_count,
    firstChunkOrder: meta.first_chunk_order,
    lastChunkOrder: meta.last_chunk_order,
  };
}

async function loadEntityMembership(graphMatch = false): Promise<Map<string, string[]>> {
  const index = await loadDocumentEntityGraph();
  const membership = new Map<string, string[]>();
  if (index.kind !== "ready") return membership;
  for (const [documentId, rows] of index.graph.byDocument) {
    membership.set(
      documentId,
      rows.filter((row) => !graphMatch || row.confidence === "high" || row.confidence === "medium")
        .map((row) => row.entity_id),
    );
  }
  return membership;
}

async function loadTopicMembership(): Promise<Map<string, string[]>> {
  const thin = await loadDocumentTopicMap();
  if (thin.kind === "ready") return thin.byId;

  const cached = readTtlPromiseCache(topicMembershipCache);
  if (cached) return cached;

  const promise: Promise<Map<string, string[]>> = query<{
    document_id: string;
    topic_slug: string;
  }>(buildTopicMembershipSql(WAREHOUSE_TABLES, queryableTopicTables()))
    .then((rows) => {
      const membership = new Map<string, string[]>();
      for (const row of rows) {
        const list = membership.get(row.document_id) ?? [];
        list.push(row.topic_slug);
        membership.set(row.document_id, list);
      }
      return membership;
    })
    .catch((error) => {
      // Reset so a later request retries instead of serving empty facets
      // for the life of this Cloud Run instance.
      if (topicMembershipCache?.promise === promise) topicMembershipCache = null;
      if (isBigQueryBytesBilledExceeded(error)) {
        console.warn("[warehouse] topic membership scan skipped: bytes billed cap");
        return new Map<string, string[]>();
      }
      throw error;
    });
  topicMembershipCache = {
    expiresAt: Date.now() + SEARCH_CORPUS_CACHE_TTL_MS,
    promise,
  };
  return promise;
}

async function loadSearchFacets(
  qNorm: string,
  filters: SearchFilterInput,
  ocrHitIds?: string[],
): Promise<SearchFacetData> {
  if (searchFacetCountScope(qNorm, filters) !== "corpus") {
    return querySearchFacets(qNorm, filters, ocrHitIds);
  }

  // The empty search page is common and its corpus distribution changes rarely.
  // Cache with a 60-minute TTL and clear after failure so transient BQ errors recover.
  const cached = readTtlPromiseCache(corpusSearchFacetsCache);
  if (cached) return cached;

  const promise: Promise<SearchFacetData> = queryCorpusSearchFacets().catch(
    (error) => {
      if (corpusSearchFacetsCache?.promise === promise) {
        corpusSearchFacetsCache = null;
      }
      throw error;
    },
  );
  corpusSearchFacetsCache = {
    expiresAt: Date.now() + SEARCH_CORPUS_CACHE_TTL_MS,
    promise,
  };
  return promise;
}

async function queryCorpusSearchFacets(): Promise<SearchFacetData> {
  const [recordFacetRows, entityMeta, entityCountRows, topicCountRows] =
    await Promise.all([
      query<{ kind: string; val: string | null; n: number }>(
        buildCorpusRecordFacetsSql(WAREHOUSE_TABLES),
      ),
      loadEntities(),
      query<{ entity_id: string; n: number }>(
        buildCorpusEntityFacetSql(WAREHOUSE_TABLES),
      ),
      query<{ slug: string; n: number }>(
        buildCorpusTopicFacetSql(WAREHOUSE_TABLES, queryableTopicTables()),
      ),
    ]);

  const yearCounts: Record<string, number> = {};
  const rawAgencyCounts: Record<string, number> = {};
  const releaseSetCounts: Record<string, number> = {};
  const documentTypeCounts: Record<string, number> = {};
  for (const row of recordFacetRows) {
    if (!row.val) continue;
    const count = Number(row.n);
    if (row.kind === "year") yearCounts[row.val] = count;
    else if (row.kind === "agency") rawAgencyCounts[row.val] = count;
    else if (row.kind === "release_set") releaseSetCounts[row.val] = count;
    else if (row.kind === "document_type") documentTypeCounts[row.val] = count;
  }
  const agencyCounts = mergeAgencyCounts(rawAgencyCounts);
  const entityCounts = Object.fromEntries(
    entityCountRows.map((row) => [row.entity_id, Number(row.n)]),
  );
  const topicCounts = Object.fromEntries(
    topicCountRows.map((row) => [row.slug, Number(row.n)]),
  );
  const releaseSets = rankedFacetValues(releaseSetCounts);

  return {
    countScope: "corpus",
    years: denseSearchFacetYears(),
    yearCounts,
    yearBounds: SEARCH_FACET_YEAR_BOUNDS,
    agencies: rankedFacetValues(agencyCounts),
    agencyCounts,
    topics: rankedFacetValues(topicCounts),
    topicLabels: Object.fromEntries(
      MVP_QUERYABLE_TOPIC_SLUGS.map((slug) => [slug, TOPIC_CATALOG[slug]!.title]),
    ),
    topicCounts,
    entities: rankedFacetValues(entityCounts),
    entityLabels: Object.fromEntries(
      entityMeta.map((entity) => [entity.entity_id, entity.entity_name]),
    ),
    entityCounts,
    releaseSets,
    releaseSetLabels: Object.fromEntries(
      releaseSets.map((value) => [value, formatReleaseSetLabel(value)]),
    ),
    releaseSetCounts,
    documentTypes: rankedFacetValues(documentTypeCounts),
    documentTypeLabels: { ...DOCUMENT_TYPE_LABELS },
    documentTypeCounts,
    confidence: [],
    confidenceCounts: {},
  };
}

async function querySearchFacets(
  qNorm: string,
  filters: SearchFilterInput,
  ocrHitIds?: string[],
): Promise<SearchFacetData> {
  const resolvedOcrHitIds =
    ocrHitIds ?? (qNorm ? await fetchOcrHitDocumentIds(qNorm) : []);

  const [matchedRows, entityMeta, entityMembership, topicMembership] =
    await Promise.all([
      query<{
        document_id: string;
        agency: string | null;
        start_date: { value: string } | string | null;
        release_set: string | null;
        document_type: string | null;
        match_confidence: ConfidenceLevel | null;
      }>(
        qNorm
          ? buildQueryMatchedDocumentsSql(WAREHOUSE_TABLES, filters.phrase)
          : buildFilterOnlyDocumentsSql(WAREHOUSE_TABLES),
        qNorm
          ? {
              qNorm,
              ...(!filters.phrase ? { ocrHitIds: resolvedOcrHitIds } : {}),
            }
          : {},
      ),
      loadEntities(),
      loadEntityMembership(filters.graphMatch),
      loadTopicMembership(),
    ]);

  const documents: SearchFacetDocument[] = matchedRows.map((row) => {
    const start = readDate(row.start_date);
    const year = start ? Number(start.slice(0, 4)) : null;
    return {
      documentId: row.document_id,
      agency: row.agency,
      year: Number.isFinite(year) ? year : null,
      releaseSet: row.release_set,
      documentType: normalizeDocumentType(row.document_type),
      matchConfidence: row.match_confidence,
      entityIds: entityMembership.get(row.document_id) ?? [],
      topicSlugs: topicMembership.get(row.document_id) ?? [],
    };
  });

  return aggregateQuerySearchFacets({
    query: qNorm,
    filters,
    documents,
    entityLabels: Object.fromEntries(
      entityMeta.map((entity) => [entity.entity_id, entity.entity_name]),
    ),
    topicLabels: Object.fromEntries(
      MVP_QUERYABLE_TOPIC_SLUGS.map((slug) => [slug, TOPIC_CATALOG[slug]!.title]),
    ),
  });
}

// ---------------------------------------------------------------------------
// OPEN QUESTIONS — backed by sql/27-29 (map-reduce over every record)
// ---------------------------------------------------------------------------

function firstParagraph(text: string, maxLen = 320): string {
  const para = text.split(/\n{2,}/)[0]?.trim() ?? "";
  if (para.length <= maxLen) return para;
  // clip on sentence boundary if possible
  const clipped = para.slice(0, maxLen);
  const lastDot = clipped.lastIndexOf(". ");
  return lastDot > 120 ? clipped.slice(0, lastDot + 1) : clipped + "…";
}

function readTimestamp(
  v: { value: string } | string | null | undefined,
): string {
  if (!v) return "";
  return typeof v === "string" ? v : v.value;
}

type OpenQuestionsTopicRow = {
  slug: string;
  topic_title: string;
  article: string | null;
  source_doc_count: number | null;
  input_question_count: number | null;
  model: string | null;
  generated_at: { value: string } | string | null;
  tension_counts:
    | Array<{ tension_type: string | null; n: number }>
    | null;
  question_count: number | null;
};

async function loadOpenQuestionsTopicRows(): Promise<OpenQuestionsTopicRow[]> {
  // LEFT JOIN the reduce-stage article onto the map-stage question
  // counts so we still get a row if the article failed but questions
  // exist, and so per-topic tension histograms are available cheaply.
  return query<OpenQuestionsTopicRow>(
    `WITH tension_by_topic AS (
       SELECT slug,
              tension_type,
              COUNT(*) AS n
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_batch_questions\`
        GROUP BY slug, tension_type
     ),
     grouped AS (
       SELECT slug,
              ARRAY_AGG(STRUCT(tension_type, n)) AS tension_counts,
              SUM(n) AS question_count
         FROM tension_by_topic
        GROUP BY slug
     )
     SELECT q.slug,
            q.topic_title,
            q.article,
            q.source_doc_count,
            q.input_question_count,
            q.model,
            q.generated_at,
            g.tension_counts,
            g.question_count
       FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_open_questions\` q
       LEFT JOIN grouped g USING (slug)`,
  );
}

function rowToOpenQuestionsTopicCard(
  r: OpenQuestionsTopicRow,
): OpenQuestionsTopicCard {
  const catalog = TOPIC_CATALOG[r.slug];
  const tensionCounts: Record<string, number> = {};
  for (const t of r.tension_counts ?? []) {
    const key = t.tension_type ?? "other";
    tensionCounts[key] = (tensionCounts[key] ?? 0) + t.n;
  }
  return {
    slug: r.slug,
    title: catalog?.title ?? r.topic_title,
    eyebrow: catalog?.eyebrow,
    summary: r.article ? firstParagraph(r.article) : (catalog?.summary ?? ""),
    href: `/open-questions/${r.slug}`,
    questionCount: r.question_count ?? r.input_question_count ?? 0,
    sourceDocCount: r.source_doc_count ?? 0,
    tensionCounts,
  };
}

const CRYPTONYM_GLOSSARY_TTL_MS = 15 * 60_000;
const OPEN_QUESTIONS_TTL_MS = 10 * 60_000;
const OPEN_QUESTIONS_TOPIC_MAX_ENTRIES = 16;

type CryptonymGlossaryRow = {
  cryptonym: string;
  meaning: string;
  status: string;
  first_public_source: string | null;
  source_citation_id: string | null;
  related_entity_ids: string[] | null;
  notes: string | null;
};

let cryptonymGlossaryCache: TtlPromiseCache<CryptonymGlossaryRow[]> | null = null;
let openQuestionsIndexCache: TtlPromiseCache<OpenQuestionsIndexResponse> | null = null;
const openQuestionsTopicCache = new Map<
  string,
  TtlPromiseCache<OpenQuestionsTopicResponse | null>
>();
let tensionMapTopicsCache: TtlPromiseCache<OpenQuestionsTopicResponse[]> | null = null;

async function loadCryptonymGlossary(): Promise<CryptonymGlossaryRow[]> {
  const cached = readTtlPromiseCache(cryptonymGlossaryCache);
  if (cached) return cached;

  const promise = query<CryptonymGlossaryRow>(
    `SELECT cryptonym, meaning, status, first_public_source,
            source_citation_id, related_entity_ids, notes
       FROM \`${PROJECT}.${DATASET_CURATED}.cryptonym_glossary\`
      ORDER BY cryptonym`,
  ).catch((err) => {
    if (isBigQueryNotFound(err)) return [];
    cryptonymGlossaryCache = null;
    throw err;
  });
  cryptonymGlossaryCache = {
    promise,
    expiresAt: Date.now() + CRYPTONYM_GLOSSARY_TTL_MS,
  };
  return promise;
}

function mapCryptonymGlossaryRow(c: CryptonymGlossaryRow): CryptonymEntry {
  return {
    cryptonym: c.cryptonym,
    meaning: c.meaning,
    status:
      c.status === "declassified" || c.status === "partial"
        ? c.status
        : "unresolved",
    firstPublicSource: c.first_public_source ?? null,
    sourceCitationId: c.source_citation_id || null,
    relatedEntityIds: c.related_entity_ids ?? [],
    notes: c.notes || null,
  };
}

export async function fetchCryptonymGlossary(): Promise<CryptonymEntry[]> {
  if (useMockData()) return buildCryptonymGlossary();
  const rows = await loadCryptonymGlossary();
  return rows.map(mapCryptonymGlossaryRow);
}

function mapThreadRow(t: {
  batch_num: number;
  question_index: number;
  question: string;
  summary: string | null;
  tension_type: string | null;
  supporting_doc_ids: string[] | null;
  status: string | null;
  resolution_text: string | null;
  resolution_citation_ids: string[] | null;
}): OpenQuestionThread {
  const rawStatus = t.status ?? "open";
  const status =
    rawStatus === "resolved" || rawStatus === "partially_resolved"
      ? rawStatus
      : "open";
  return {
    id: `q-${t.batch_num}-${t.question_index}`,
    question: t.question,
    summary: t.summary,
    tensionType: t.tension_type,
    supportingDocIds: t.supporting_doc_ids ?? [],
    status,
    resolutionText: t.resolution_text,
    resolutionCitationIds: t.resolution_citation_ids ?? [],
  };
}

export async function fetchOpenQuestionsIndex(): Promise<OpenQuestionsIndexResponse> {
  if (useMockData()) return buildOpenQuestionsIndex();

  const cached = readTtlPromiseCache(openQuestionsIndexCache);
  if (cached) return cached;

  const promise = loadWarehouseOpenQuestionsIndex();
  openQuestionsIndexCache = {
    promise,
    expiresAt: Date.now() + OPEN_QUESTIONS_TTL_MS,
  };
  promise.catch(() => {
    openQuestionsIndexCache = null;
  });
  return promise;
}

async function loadWarehouseOpenQuestionsIndex(): Promise<OpenQuestionsIndexResponse> {
  const [globalRows, topicRows] = await Promise.all([
    query<{
      article: string | null;
      source_doc_count: number | null;
      model: string | null;
      generated_at: { value: string } | string | null;
    }>(
      `SELECT article, source_doc_count, model, generated_at
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_global_open_questions\`
        WHERE slug = 'global'
        LIMIT 1`,
    ).catch((err) => {
      if (isBigQueryNotFound(err)) return [];
      throw err;
    }),
    loadOpenQuestionsTopicRows().catch((err) => {
      if (isBigQueryNotFound(err)) return [];
      throw err;
    }),
  ]);

  const g = globalRows[0];
  const global: OpenQuestionsArticle | null =
    g && g.article
      ? {
          text: g.article,
          model: g.model ?? "gemini-2.5-pro",
          generatedAt: readTimestamp(g.generated_at),
          sourceDocCount: g.source_doc_count ?? 0,
        }
      : null;

  const topicCards = topicRows
    .map((r) => rowToOpenQuestionsTopicCard(r))
    // Preserve the canonical topic display order
    .sort(
      (a, b) =>
        TOPIC_DISPLAY_ORDER.indexOf(a.slug) -
        TOPIC_DISPLAY_ORDER.indexOf(b.slug),
    );

  return { global, topics: topicCards };
}

export async function fetchTensionMapTopics(): Promise<OpenQuestionsTopicResponse[]> {
  if (useMockData()) {
    const index = buildOpenQuestionsIndex();
    const out: OpenQuestionsTopicResponse[] = [];
    for (const topic of index.topics) {
      const detail = buildOpenQuestionsTopic(topic.slug);
      if (detail) out.push(detail);
    }
    return out;
  }

  const cached = readTtlPromiseCache(tensionMapTopicsCache);
  if (cached) return cached;

  const promise = loadWarehouseTensionMapTopics();
  tensionMapTopicsCache = {
    promise,
    expiresAt: Date.now() + OPEN_QUESTIONS_TTL_MS,
  };
  promise.catch(() => {
    tensionMapTopicsCache = null;
  });
  return promise;
}

async function loadWarehouseTensionMapTopics(): Promise<OpenQuestionsTopicResponse[]> {
  const rows = await query<{
    slug: string;
    batch_num: number;
    question_index: number;
    question: string;
    summary: string | null;
    tension_type: string | null;
    supporting_doc_ids: string[] | null;
    status: string | null;
    resolution_text: string | null;
    resolution_citation_ids: string[] | null;
  }>(
    `SELECT slug, batch_num, question_index, question, summary, tension_type,
            supporting_doc_ids, status, resolution_text, resolution_citation_ids
       FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_batch_questions\`
     QUALIFY ROW_NUMBER() OVER (
       PARTITION BY slug
       ORDER BY
         CASE COALESCE(status, 'open')
           WHEN 'open' THEN 0
           WHEN 'partially_resolved' THEN 1
           WHEN 'resolved' THEN 2
           ELSE 3
         END,
         CASE tension_type
           WHEN 'contradiction' THEN 0
           WHEN 'timing' THEN 1
           WHEN 'unexplained_reference' THEN 2
           WHEN 'redaction' THEN 3
           WHEN 'gap' THEN 4
           WHEN 'pattern' THEN 5
           ELSE 6
         END,
         batch_num, question_index
     ) <= 200
     ORDER BY slug, batch_num, question_index`,
  ).catch((err) => {
    if (isBigQueryNotFound(err)) return [];
    throw err;
  });

  const bySlug = new Map<string, OpenQuestionThread[]>();
  for (const row of rows) {
    if (!TOPIC_CATALOG[row.slug]) continue;
    const list = bySlug.get(row.slug) ?? [];
    list.push(mapThreadRow(row));
    bySlug.set(row.slug, list);
  }

  return Array.from(bySlug.entries())
    .sort(
      ([a], [b]) =>
        TOPIC_DISPLAY_ORDER.indexOf(a) - TOPIC_DISPLAY_ORDER.indexOf(b),
    )
    .map(([slug, threads]) => {
      const catalog = TOPIC_CATALOG[slug]!;
      return {
        slug,
        title: catalog.title,
        eyebrow: catalog.eyebrow,
        topicHref: `/topic/${slug}`,
        article: null,
        questionCount: threads.length,
        threads,
        editorialFootnotes: [],
        cryptonyms: [],
      };
    });
}

export async function fetchOpenQuestionsTopic(
  slug: string,
): Promise<OpenQuestionsTopicResponse | null> {
  if (useMockData()) return buildOpenQuestionsTopic(slug);

  const catalog = TOPIC_CATALOG[slug];
  if (!catalog) return null;

  const cached = readTtlPromiseCache(openQuestionsTopicCache.get(slug) ?? null);
  if (cached) return cached;

  let degraded = false;
  const promise = loadWarehouseOpenQuestionsTopic(slug, catalog, () => {
    degraded = true;
  });
  setBoundedTtlCache(
    openQuestionsTopicCache,
    slug,
    promise,
    OPEN_QUESTIONS_TTL_MS,
    OPEN_QUESTIONS_TOPIC_MAX_ENTRIES,
  );
  promise.then(
    (result) => {
      if (!result || degraded) openQuestionsTopicCache.delete(slug);
    },
    () => {
      openQuestionsTopicCache.delete(slug);
    },
  );
  return promise;
}

async function loadWarehouseOpenQuestionsTopic(
  slug: string,
  catalog: NonNullable<(typeof TOPIC_CATALOG)[string]>,
  markDegraded: () => void,
): Promise<OpenQuestionsTopicResponse | null> {
  const [articleRows, threadRows, footnoteRows, cryptonymRows] = await Promise.all([
    query<{
      topic_title: string;
      article: string | null;
      source_doc_count: number | null;
      input_question_count: number | null;
      model: string | null;
      generated_at: { value: string } | string | null;
    }>(
      `SELECT topic_title, article, source_doc_count, input_question_count,
              model, generated_at
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_open_questions\`
        WHERE slug = @slug
        LIMIT 1`,
      { slug },
    ).catch((err) => {
      if (isBigQueryNotFound(err)) return [];
      throw err;
    }),
    query<{
      batch_num: number;
      question_index: number;
      question: string;
      summary: string | null;
      tension_type: string | null;
      supporting_doc_ids: string[] | null;
      status: string | null;
      resolution_text: string | null;
      resolution_citation_ids: string[] | null;
    }>(
      `SELECT batch_num, question_index, question, summary, tension_type,
              supporting_doc_ids, status, resolution_text,
              resolution_citation_ids
         FROM \`${PROJECT}.${DATASET_CURATED}.jfk_topic_batch_questions\`
        WHERE slug = @slug
        ORDER BY
          CASE COALESCE(status, 'open')
            WHEN 'open' THEN 0
            WHEN 'partially_resolved' THEN 1
            WHEN 'resolved' THEN 2
            ELSE 3
          END,
          CASE tension_type
            WHEN 'contradiction' THEN 0
            WHEN 'timing' THEN 1
            WHEN 'unexplained_reference' THEN 2
            WHEN 'redaction' THEN 3
            WHEN 'gap' THEN 4
            WHEN 'pattern' THEN 5
            ELSE 6
          END,
          batch_num, question_index
        LIMIT 200`,
      { slug },
    ).catch((err) => {
      if (isBigQueryNotFound(err)) return [];
      throw err;
    }),
    query<{
      footnote_id: string;
      tag: string;
      title: string;
      body: string;
      source_citation: string;
      trigger_patterns: string[] | null;
    }>(
      `SELECT footnote_id, tag, title, body, source_citation, trigger_patterns
         FROM \`${PROJECT}.${DATASET_CURATED}.editorial_footnotes\`
        WHERE @slug IN UNNEST(applies_to_slugs)
        ORDER BY sort_order`,
      { slug },
    ).catch((err) => {
      if (!isBigQueryNotFound(err)) markDegraded();
      return [];
    }),
    loadCryptonymGlossary().catch((err) => {
      if (!isBigQueryNotFound(err)) markDegraded();
      return [];
    }),
  ]);

  const row = articleRows[0];
  const article: OpenQuestionsArticle | null =
    row && row.article
      ? {
          text: row.article,
          model: row.model ?? "gemini-2.5-pro",
          generatedAt: readTimestamp(row.generated_at),
          sourceDocCount: row.source_doc_count ?? 0,
        }
      : null;

  const threads: OpenQuestionThread[] = threadRows.map(mapThreadRow);

  // Match editorial footnotes to this topic's surface. A footnote with no
  // trigger_patterns attaches unconditionally; otherwise any pattern must
  // occur in the article text or any thread's question/summary.
  const corpus = [
    article?.text ?? "",
    ...threads.flatMap((t) => [t.question, t.summary ?? ""]),
  ]
    .join(" \n ")
    .toLowerCase();
  const editorialFootnotes: EditorialFootnote[] = footnoteRows
    .filter((f) => {
      const patterns = f.trigger_patterns ?? [];
      if (patterns.length === 0) return true;
      return patterns.some((p) => corpus.includes(p.toLowerCase()));
    })
    .map((f) => ({
      id: f.footnote_id,
      tag: f.tag,
      title: f.title,
      body: f.body,
      sourceCitation: f.source_citation,
    }));

  // If neither an article nor any threads exist, treat as not-found so
  // the page can 404 cleanly rather than render an empty shell.
  if (!article && threads.length === 0) return null;

  const cryptonyms: CryptonymEntry[] = cryptonymRows.map(mapCryptonymGlossaryRow);

  return {
    slug,
    title: catalog.title,
    eyebrow: catalog.eyebrow,
    topicHref: `/topic/${slug}`,
    article,
    questionCount: threads.length,
    threads,
    editorialFootnotes,
    cryptonyms,
  };
}

// ---------------------------------------------------------------------------
// CASE-WIDE TIMELINE
// ---------------------------------------------------------------------------

type CaseTimelineRow = {
  event_id: string;
  event_date: { value: string } | string;
  event_time_local: string | null;
  title: string;
  description: string;
  category: string;
  related_entity_ids: string[] | null;
  related_topic_ids: string[] | null;
  source_external: string[] | null;
  importance: number | null;
};

const CASE_TIMELINE_TTL_MS = 60_000;
let caseTimelineCache: TtlPromiseCache<CaseTimelineIndex> | null = null;

export async function fetchCaseTimeline(): Promise<CaseTimelineIndex> {
  if (useMockData()) return buildCaseTimelineIndex();
  const cached = readTtlPromiseCache(caseTimelineCache);
  if (cached) return cached;
  const promise = loadWarehouseCaseTimeline();
  caseTimelineCache = {
    expiresAt: Date.now() + CASE_TIMELINE_TTL_MS,
    promise,
  };
  promise.catch(() => {
    caseTimelineCache = null;
  });
  return promise;
}

async function loadWarehouseCaseTimeline(): Promise<CaseTimelineIndex> {
  const [rows, docLinkRows] = await Promise.all([
    query<CaseTimelineRow>(
      `SELECT event_id, event_date, event_time_local, title, description,
              category, related_entity_ids, related_topic_ids,
              source_external, importance
         FROM \`${PROJECT}.${DATASET_CURATED}.timeline_events\`
        ORDER BY event_date, event_time_local NULLS FIRST`,
    ),
    query<{
      event_id: string;
      document_id: string;
      note: string | null;
      title: string | null;
      naid: string | null;
      agency: string | null;
      description: string | null;
      document_type: string | null;
    }>(
      `SELECT d.event_id, d.document_id, d.note, r.title,
              r.naid, r.agency, r.description, r.document_type
         FROM \`${PROJECT}.${DATASET_CURATED}.timeline_event_documents\` d
         LEFT JOIN \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r
           USING (document_id)
        ORDER BY d.event_id, d.sort_order`,
    ),
  ]);

  const docLinksByEvent = new Map<string, CaseTimelineEvent["documentLinks"]>();
  for (const r of docLinkRows) {
    const list = docLinksByEvent.get(r.event_id) ?? [];
    list.push({
      documentId: r.document_id,
      title: r.title ? recordDisplayTitle(r) : r.title,
      note: r.note,
    });
    docLinksByEvent.set(r.event_id, list);
  }

  const events: CaseTimelineEvent[] = rows.map((r) => {
    const dateStr =
      typeof r.event_date === "object" ? r.event_date.value : r.event_date;
    return {
      id: r.event_id,
      date: dateStr,
      timeLocal: r.event_time_local,
      title: r.title,
      description: r.description,
      category: r.category as CaseTimelineCategory,
      relatedEntityIds: r.related_entity_ids ?? [],
      relatedTopicIds: r.related_topic_ids ?? [],
      sourceExternal: r.source_external ?? [],
      documentLinks: docLinksByEvent.get(r.event_id) ?? [],
      importance: r.importance ?? 3,
    };
  });

  const categoryCounts = new Map<CaseTimelineCategory, number>();
  for (const e of events) {
    categoryCounts.set(e.category, (categoryCounts.get(e.category) ?? 0) + 1);
  }
  const CATEGORY_ORDER: CaseTimelineCategory[] = [
    "biographical",
    "operational",
    "investigation",
    "release",
    "death",
  ];
  const countsByCategory = CATEGORY_ORDER.filter((c) =>
    categoryCounts.has(c),
  ).map((c) => ({ category: c, count: categoryCounts.get(c) ?? 0 }));

  const decadeCounts = new Map<string, number>();
  for (const e of events) {
    const year = parseInt(e.date.slice(0, 4), 10);
    if (!Number.isNaN(year)) {
      const decade = `${Math.floor(year / 10) * 10}s`;
      decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
    }
  }
  const countsByDecade = Array.from(decadeCounts.entries())
    .map(([decade, count]) => ({ decade, count }))
    .sort((a, b) => a.decade.localeCompare(b.decade));

  return { events, countsByCategory, countsByDecade };
}

// ---------------------------------------------------------------------------
// BIBLIOGRAPHY (citation registry)
// ---------------------------------------------------------------------------

type CitationRow = {
  citation_id: string;
  citation_type: string;
  bluebook: string;
  chicago: string;
  apa: string;
  url: string | null;
  author: string | null;
  title: string;
  publisher: string | null;
  year: number | null;
  allowlisted: boolean;
};

const BIBLIOGRAPHY_TTL_MS = 10 * 60_000;
let bibliographyIndexCache: TtlPromiseCache<BibliographyIndex> | null = null;

export async function fetchBibliographyIndex(): Promise<BibliographyIndex> {
  if (useMockData()) return buildBibliographyIndex();

  const cached = readTtlPromiseCache(bibliographyIndexCache);
  if (cached) return cached;

  const promise = loadWarehouseBibliographyIndex();
  bibliographyIndexCache = {
    promise,
    expiresAt: Date.now() + BIBLIOGRAPHY_TTL_MS,
  };
  promise.catch(() => {
    if (bibliographyIndexCache?.promise === promise) {
      bibliographyIndexCache = null;
    }
  });
  return promise;
}

async function loadWarehouseBibliographyIndex(): Promise<BibliographyIndex> {
  const rows = await query<CitationRow>(
    `SELECT citation_id, citation_type, bluebook, chicago, apa, url,
            author, title, publisher, year, allowlisted
       FROM \`${PROJECT}.${DATASET_CURATED}.citation_registry\`
      WHERE allowlisted = true
      ORDER BY sort_order`,
  );

  const citations: CitationEntry[] = rows.map((r) => ({
    id: r.citation_id,
    type: r.citation_type as CitationType,
    bluebook: r.bluebook,
    chicago: r.chicago,
    apa: r.apa,
    url: r.url,
    author: r.author,
    title: r.title,
    publisher: r.publisher,
    year: r.year,
  }));

  const typeCounts = new Map<CitationType, number>();
  for (const c of citations) {
    typeCounts.set(c.type, (typeCounts.get(c.type) ?? 0) + 1);
  }
  const TYPE_ORDER: CitationType[] = [
    "WC",
    "HSCA",
    "ARRB",
    "CHURCH",
    "REPORT",
    "NARA",
    "BOOK",
    "JOURNAL",
    "NEWS",
    "NAID",
  ];
  const countsByType = TYPE_ORDER.filter((t) => typeCounts.has(t)).map(
    (t) => ({ type: t, count: typeCounts.get(t) ?? 0 }),
  );

  return { citations, countsByType };
}

// ---------------------------------------------------------------------------
// ESTABLISHED FACTS
// ---------------------------------------------------------------------------

type EstablishedFactRow = {
  fact_id: string;
  topic_id: string;
  claim: string;
  long_form: string;
  supporting_naids: string[] | null;
  supporting_citations: string[] | null;
  category: string;
  confidence: string;
  sort_order: number | null;
};

const ESTABLISHED_FACTS_TTL_MS = 10 * 60_000;
let establishedFactsIndexCache: TtlPromiseCache<EstablishedFactsIndex> | null = null;

export async function fetchEstablishedFactsIndex(): Promise<EstablishedFactsIndex> {
  if (useMockData()) return buildEstablishedFactsIndex();

  const cached = readTtlPromiseCache(establishedFactsIndexCache);
  if (cached) return cached;

  const promise = loadWarehouseEstablishedFactsIndex();
  establishedFactsIndexCache = {
    promise,
    expiresAt: Date.now() + ESTABLISHED_FACTS_TTL_MS,
  };
  promise.catch(() => {
    if (establishedFactsIndexCache?.promise === promise) {
      establishedFactsIndexCache = null;
    }
  });
  return promise;
}

async function loadWarehouseEstablishedFactsIndex(): Promise<EstablishedFactsIndex> {
  const rows = await query<EstablishedFactRow>(
    `SELECT fact_id, topic_id, claim, long_form, supporting_naids,
            supporting_citations, category, confidence, sort_order
       FROM \`${PROJECT}.${DATASET_CURATED}.established_facts\`
      ORDER BY confidence, topic_id, sort_order`,
  );

  const facts: EstablishedFact[] = rows.map((r) => {
    const topic = TOPIC_CATALOG[r.topic_id];
    return {
      id: r.fact_id,
      topicId: r.topic_id,
      topicTitle: topic?.title ?? null,
      topicHref: `/topic/${encodeURIComponent(r.topic_id)}`,
      claim: r.claim,
      longForm: r.long_form,
      supportingNaids: r.supporting_naids ?? [],
      supportingCitations: r.supporting_citations ?? [],
      category: r.category as EstablishedFactCategory,
      confidence: (r.confidence as EstablishedFactConfidence) ?? "Settled",
    };
  });

  const countsByConfidence: EstablishedFactsIndex["countsByConfidence"] = (
    ["Settled", "Well-supported", "Contested"] as EstablishedFactConfidence[]
  ).map((conf) => ({
    confidence: conf,
    count: facts.filter((f) => f.confidence === conf).length,
  }));

  const topicMap = new Map<string, { title: string | null; count: number }>();
  for (const f of facts) {
    const t = topicMap.get(f.topicId) ?? { title: f.topicTitle, count: 0 };
    t.count += 1;
    topicMap.set(f.topicId, t);
  }
  const countsByTopic = Array.from(topicMap.entries())
    .map(([topicId, v]) => ({ topicId, topicTitle: v.title, count: v.count }))
    .sort((a, b) => b.count - a.count);

  return { facts, countsByConfidence, countsByTopic };
}

// ---------------------------------------------------------------------------
// PHYSICAL EVIDENCE
// ---------------------------------------------------------------------------

const PHYSICAL_EVIDENCE_COLUMNS = `evidence_id, category, short_name, long_description, chain_of_custody,
            referenced_naids, referenced_wc_testimony, related_entity_ids,
            image_url, image_credit, image_alt_text, canonical_copy_url,
            canonical_copy_host, sort_order`;

type EvidenceRow = {
  evidence_id: string;
  category: string;
  short_name: string;
  long_description: string | null;
  chain_of_custody:
    | Array<{
        step_order: number;
        date: { value: string } | string | null;
        custodian: string;
        action: string;
      }>
    | null;
  referenced_naids: string[] | null;
  referenced_wc_testimony:
    | Array<{ volume: number; witness: string; page: number }>
    | null;
  related_entity_ids: string[] | null;
  image_url: string | null;
  image_credit: string | null;
  image_alt_text: string | null;
  canonical_copy_url: string | null;
  canonical_copy_host: string | null;
  sort_order: number | null;
};

function shortDescOf(long: string | null): string {
  if (!long) return "";
  const firstSentence = long.split(". ")[0];
  return firstSentence ? firstSentence.replace(/\.$/, "") + "." : "";
}

function nonEmpty(s: string | null | undefined): string | null {
  return s && s !== "" ? s : null;
}

function evidenceRowToCard(r: EvidenceRow): PhysicalEvidenceCard {
  return {
    id: r.evidence_id,
    category: r.category as PhysicalEvidenceCategory,
    shortName: r.short_name,
    href: `/evidence/${encodeURIComponent(r.evidence_id)}`,
    shortDescription: shortDescOf(r.long_description),
    imageUrl: nonEmpty(r.image_url),
    imageCredit: nonEmpty(r.image_credit),
    imageAlt: nonEmpty(r.image_alt_text),
  };
}

const PHYSICAL_EVIDENCE_TTL_MS = 10 * 60_000;
const PHYSICAL_EVIDENCE_ITEM_MAX_ENTRIES = 100;
let physicalEvidenceIndexCache: TtlPromiseCache<PhysicalEvidenceIndex> | null = null;
const physicalEvidenceItemCache = new Map<
  string,
  TtlPromiseCache<PhysicalEvidenceDetail | null>
>();

export async function fetchPhysicalEvidenceIndex(): Promise<PhysicalEvidenceIndex> {
  if (useMockData()) return buildPhysicalEvidenceIndex();

  const cached = readTtlPromiseCache(physicalEvidenceIndexCache);
  if (cached) return cached;

  const promise = loadWarehousePhysicalEvidenceIndex();
  physicalEvidenceIndexCache = {
    promise,
    expiresAt: Date.now() + PHYSICAL_EVIDENCE_TTL_MS,
  };
  promise.catch(() => {
    if (physicalEvidenceIndexCache?.promise === promise) {
      physicalEvidenceIndexCache = null;
    }
  });
  return promise;
}

async function loadWarehousePhysicalEvidenceIndex(): Promise<PhysicalEvidenceIndex> {
  const rows = await query<EvidenceRow>(
    `SELECT ${PHYSICAL_EVIDENCE_COLUMNS}
       FROM \`${PROJECT}.${DATASET_CURATED}.physical_evidence\`
      ORDER BY category, sort_order, short_name`,
  );
  const items = rows.map(evidenceRowToCard);
  const counts = new Map<PhysicalEvidenceCategory, number>();
  for (const it of items) counts.set(it.category, (counts.get(it.category) ?? 0) + 1);
  const CATEGORY_ORDER: PhysicalEvidenceCategory[] = [
    "ballistic",
    "firearm",
    "photographic",
    "medical",
    "documentary",
    "clothing",
    "environmental",
  ];
  const categories = CATEGORY_ORDER.filter((c) => counts.has(c)).map((c) => ({
    category: c,
    count: counts.get(c) ?? 0,
  }));
  return { items, categories };
}

export async function fetchPhysicalEvidenceItem(
  id: string,
): Promise<PhysicalEvidenceDetail | null> {
  if (useMockData()) return buildPhysicalEvidenceItem(id);

  const cacheKey = id.trim().toUpperCase();
  const cached = readTtlPromiseCache(physicalEvidenceItemCache.get(cacheKey) ?? null);
  if (cached) return cached;

  const basePromise = loadWarehousePhysicalEvidenceItem(id);
  const promise = basePromise.then((result) => {
    if (!result && physicalEvidenceItemCache.get(cacheKey)?.promise === promise) {
      physicalEvidenceItemCache.delete(cacheKey);
    }
    return result;
  });
  setBoundedTtlCache(
    physicalEvidenceItemCache,
    cacheKey,
    promise,
    PHYSICAL_EVIDENCE_TTL_MS,
    PHYSICAL_EVIDENCE_ITEM_MAX_ENTRIES,
  );
  promise.catch(() => {
    if (physicalEvidenceItemCache.get(cacheKey)?.promise === promise) {
      physicalEvidenceItemCache.delete(cacheKey);
    }
  });
  return promise;
}

async function loadWarehousePhysicalEvidenceItem(
  id: string,
): Promise<PhysicalEvidenceDetail | null> {
  const rows = await query<EvidenceRow>(
    `SELECT ${PHYSICAL_EVIDENCE_COLUMNS}
       FROM \`${PROJECT}.${DATASET_CURATED}.physical_evidence\`
      WHERE UPPER(evidence_id) = UPPER(@id)
      LIMIT 1`,
    { id: id.trim() },
  );
  const r = rows[0];
  if (!r) return null;

  const entities = await loadEntities();
  const relatedEntities: EntityCard[] = (r.related_entity_ids ?? [])
    .map((slug) => entities.find((e) => e.entity_id === slug))
    .filter((e): e is EntityRow => !!e)
    .map((e) => entityRowToCard(e));

  const chainOfCustody = (r.chain_of_custody ?? []).map((s) => ({
    stepOrder: s.step_order,
    date:
      typeof s.date === "object" && s.date
        ? s.date.value
        : ((s.date as string | null) ?? null),
    custodian: s.custodian,
    action: s.action,
  }));

  return {
    ...evidenceRowToCard(r),
    longDescription: r.long_description ?? "",
    chainOfCustody,
    referencedNaids: r.referenced_naids ?? [],
    referencedWcTestimony: r.referenced_wc_testimony ?? [],
    relatedEntities,
    canonicalCopyUrl: nonEmpty(r.canonical_copy_url),
    canonicalCopyHost: nonEmpty(r.canonical_copy_host),
  };
}

// ---------------------------------------------------------------------------
// DEALEY PLAZA WITNESSES — sql/43.
// ---------------------------------------------------------------------------

const DEALEY_PLAZA_TTL_MS = 10 * 60_000;
let dealeyPlazaCache: TtlPromiseCache<DealeyPlazaResponse> | null = null;

export async function fetchDealeyPlazaWitnesses(): Promise<DealeyPlazaResponse> {
  if (useMockData()) return buildDealeyPlazaResponse();

  const cached = readTtlPromiseCache(dealeyPlazaCache);
  if (cached) return cached;

  const promise = loadWarehouseDealeyPlazaWitnesses();
  dealeyPlazaCache = {
    promise,
    expiresAt: Date.now() + DEALEY_PLAZA_TTL_MS,
  };
  promise.catch(() => {
    if (dealeyPlazaCache?.promise === promise) dealeyPlazaCache = null;
  });
  return promise;
}

async function loadWarehouseDealeyPlazaWitnesses(): Promise<DealeyPlazaResponse> {
  const rows = await query<{
    witness_id: string;
    name: string;
    position_lat: number;
    position_lng: number;
    position_description: string;
    statement_summary: string;
    heard_shots: number | null;
    shot_origin_perceived: string | null;
    wc_testimony_volume: number | null;
    wc_testimony_page: number | null;
    source_naids: string[] | null;
    role: string | null;
  }>(
    `SELECT witness_id, name, position_lat, position_lng,
            position_description, statement_summary, heard_shots,
            shot_origin_perceived, wc_testimony_volume,
            wc_testimony_page, source_naids, role
       FROM \`${PROJECT}.${DATASET_CURATED}.dealey_plaza_witnesses\`
      ORDER BY witness_id`,
  );
  const witnesses: DealeyPlazaWitness[] = rows.map((r) => ({
    witnessId: r.witness_id,
    name: r.name,
    positionLat: r.position_lat,
    positionLng: r.position_lng,
    positionDescription: r.position_description,
    statementSummary: r.statement_summary,
    heardShots: r.heard_shots,
    shotOriginPerceived: r.shot_origin_perceived,
    wcTestimonyVolume: r.wc_testimony_volume,
    wcTestimonyPage: r.wc_testimony_page,
    sourceNaids: r.source_naids ?? [],
    role: r.role,
  }));

  return {
    witnesses,
    bounds: computeDealeyPlazaBounds(witnesses),
  };
}

// ---------------------------------------------------------------------------
// Admin — redaction review queue (sql/44).
// ---------------------------------------------------------------------------

const DATASET_STAGING = "jfk_staging";

type RawQueueRow = {
  document_id: string;
  title: string | null;
  agency: string | null;
  release_set: string | null;
  num_pages: number | null;
  total_detections: number;
  unreviewed_count: number;
  confirmed_count: number;
  rejected_count: number;
  first_page: number;
  last_page: number;
  mean_confidence: number | null;
  max_area_pct: number | null;
  detection_method: string | null;
  review_priority: number;
};

function mapQueueItem(r: RawQueueRow): RedactionQueueItem {
  return {
    documentId: r.document_id,
    title: r.title,
    agency: r.agency,
    releaseSet: r.release_set,
    numPages: r.num_pages,
    totalDetections: Number(r.total_detections ?? 0),
    unreviewedCount: Number(r.unreviewed_count ?? 0),
    confirmedCount: Number(r.confirmed_count ?? 0),
    rejectedCount: Number(r.rejected_count ?? 0),
    firstPage: Number(r.first_page ?? 0),
    lastPage: Number(r.last_page ?? 0),
    meanConfidence: r.mean_confidence,
    maxAreaPct: r.max_area_pct,
    detectionMethod: r.detection_method,
    reviewPriority: Number(r.review_priority ?? 0),
  };
}

export async function fetchRedactionQueue(
  limit: number = 100,
): Promise<RedactionQueueResponse> {
  const rows = await query<RawQueueRow>(
    `
    SELECT document_id, title, agency, release_set, num_pages,
           total_detections, unreviewed_count, confirmed_count, rejected_count,
           first_page, last_page, mean_confidence, max_area_pct,
           detection_method, review_priority
    FROM \`${PROJECT}.${DATASET_STAGING}.docai_review_queue\`
    ORDER BY review_priority DESC, document_id
    LIMIT @limit
    `,
    { limit },
  );
  const items = rows.map(mapQueueItem);

  // Totals are computed off the full queue view, not just the page.
  const totals = await query<{ total_docs: number; total_unreviewed: number }>(
    `
    SELECT
      COUNT(*) AS total_docs,
      SUM(unreviewed_count) AS total_unreviewed
    FROM \`${PROJECT}.${DATASET_STAGING}.docai_review_queue\`
    `,
  );
  const t = totals[0] ?? { total_docs: 0, total_unreviewed: 0 };

  return {
    items,
    totalDocs: Number(t.total_docs ?? 0),
    totalUnreviewed: Number(t.total_unreviewed ?? 0),
  };
}

type RawDetectionRow = {
  redaction_id: string;
  page_num: number;
  bbox_x1: number;
  bbox_y1: number;
  bbox_x2: number;
  bbox_y2: number;
  area_pct: number | null;
  confidence: number | null;
  detection_method: string | null;
  review_status: string | null;
  reviewed_by: string | null;
  reviewed_at: { value: string } | string | null;
  reviewer_notes: string | null;
};

function asIso(v: { value: string } | string | null | undefined): string | null {
  if (!v) return null;
  if (typeof v === "string") return v;
  return v.value ?? null;
}

function mapDetection(r: RawDetectionRow): RedactionDetection {
  const status = (r.review_status || "unreviewed") as RedactionReviewStatus;
  return {
    redactionId: r.redaction_id,
    pageNum: Number(r.page_num),
    bboxX1: Number(r.bbox_x1),
    bboxY1: Number(r.bbox_y1),
    bboxX2: Number(r.bbox_x2),
    bboxY2: Number(r.bbox_y2),
    areaPct: r.area_pct,
    confidence: r.confidence,
    detectionMethod: r.detection_method,
    reviewStatus: status,
    reviewedBy: r.reviewed_by,
    reviewedAt: asIso(r.reviewed_at),
    reviewerNotes: r.reviewer_notes,
  };
}

export async function fetchRedactionDoc(
  documentId: string,
): Promise<RedactionDocDetail | null> {
  const meta = await query<{
    document_id: string;
    title: string | null;
    agency: string | null;
    release_set: string | null;
    num_pages: number | null;
  }>(
    `
    SELECT
      r.document_id,
      r.title,
      r.agency,
      COALESCE(d.release_set, r.release_set) AS release_set,
      COALESCE(d.num_pages, r.num_pages) AS num_pages
    FROM \`${PROJECT}.${DATASET_CURATED}.jfk_records\` r
    LEFT JOIN \`${PROJECT}.${DATASET_STAGING}.docai_documents\` d
      USING (document_id)
    WHERE r.document_id = @doc
    LIMIT 1
    `,
    { doc: documentId },
  );

  if (meta.length === 0) {
    // Orphan detections (doc not in jfk_records) are still reviewable if we
    // have rows in docai_redactions — synthesize a stub.
    const anyDet = await query<{ document_id: string }>(
      `
      SELECT document_id
      FROM \`${PROJECT}.${DATASET_STAGING}.docai_redactions\`
      WHERE document_id = @doc
      LIMIT 1
      `,
      { doc: documentId },
    );
    if (anyDet.length === 0) return null;
  }

  const detections = await query<RawDetectionRow>(
    `
    SELECT
      redaction_id, page_num,
      bbox_x1, bbox_y1, bbox_x2, bbox_y2,
      area_pct, confidence, detection_method,
      review_status, reviewed_by, reviewed_at, reviewer_notes
    FROM \`${PROJECT}.${DATASET_STAGING}.docai_redactions\`
    WHERE document_id = @doc
    ORDER BY page_num, bbox_y1, bbox_x1
    `,
    { doc: documentId },
  );

  const m = meta[0];
  const mapped = detections.map(mapDetection);
  const unreviewed = mapped.filter((d) => d.reviewStatus === "unreviewed").length;

  return {
    documentId,
    title: m?.title ?? null,
    agency: m?.agency ?? null,
    releaseSet: m?.release_set ?? null,
    numPages: m?.num_pages ?? null,
    totalDetections: mapped.length,
    unreviewedCount: unreviewed,
    detections: mapped,
  };
}

export async function applyRedactionAction(
  documentId: string,
  action: RedactionAction,
  reviewer: string,
): Promise<{ updated: number }> {
  const notes = action.notes ?? null;
  const maximumBytesBilled = readBigQueryMaximumBytesBilled();
  const jobOptions = {
    types: { notes: "STRING" },
    labels: warehouseJobLabels(),
    ...(maximumBytesBilled ? { maximumBytesBilled } : {}),
  };

  // confirm_all targets every unreviewed detection on the doc.
  if (action.type === "confirm_all") {
    const [job] = await bq().createQueryJob({
      query: `
        UPDATE \`${PROJECT}.${DATASET_STAGING}.docai_redactions\`
        SET review_status = 'confirmed',
            reviewed_by = @reviewer,
            reviewed_at = CURRENT_TIMESTAMP(),
            reviewer_notes = COALESCE(@notes, reviewer_notes)
        WHERE document_id = @doc
          AND review_status = 'unreviewed'
      `,
      ...jobOptions,
      params: { doc: documentId, reviewer, notes },
      location: "US",
    });
    await job.getQueryResults();
    return { updated: Number(job.metadata?.statistics?.query?.numDmlAffectedRows ?? 0) };
  }

  const ids = action.redactionIds ?? [];
  if (ids.length === 0) return { updated: 0 };
  const statusMap: Record<RedactionActionType, RedactionReviewStatus> = {
    confirm: "confirmed",
    reject: "rejected",
    needs_split: "needs_split",
    confirm_all: "confirmed",
  };
  const newStatus = statusMap[action.type];

  const [job] = await bq().createQueryJob({
    query: `
      UPDATE \`${PROJECT}.${DATASET_STAGING}.docai_redactions\`
      SET review_status = @status,
          reviewed_by = @reviewer,
          reviewed_at = CURRENT_TIMESTAMP(),
          reviewer_notes = COALESCE(@notes, reviewer_notes)
      WHERE document_id = @doc
        AND redaction_id IN UNNEST(@ids)
        AND review_status = 'unreviewed'
    `,
    ...jobOptions,
    params: { doc: documentId, status: newStatus, reviewer, notes, ids },
    location: "US",
  });
  await job.getQueryResults();
  return { updated: Number(job.metadata?.statistics?.query?.numDmlAffectedRows ?? 0) };
}

type RawOcrReleaseRow = {
  release_set: string;
  total_docs: number;
  pending_fetch: number;
  fetched: number;
  fetch_failed: number;
  pending_ocr: number;
  ocr_running: number;
  ocr_complete: number;
  ocr_failed: number;
  total_pages_complete: number | null;
  total_bytes_fetched: number | null;
  mean_confidence: number | null;
  last_update: { value: string } | string | null;
};

type RawOcrFailureRow = {
  document_id: string;
  release_set: string;
  fetch_status: string | null;
  docai_status: string | null;
  fetch_error: string | null;
  docai_error: string | null;
  updated_at: { value: string } | string;
};

function tsToIso(v: { value: string } | string | null): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v;
  return v.value ?? null;
}

export async function fetchOcrProgress(): Promise<OcrProgressResponse> {
  const perReleaseRows = await query<RawOcrReleaseRow>(
    `
    SELECT
      release_set,
      COUNT(*)                                                AS total_docs,
      COUNTIF(fetch_status = 'pending')                       AS pending_fetch,
      COUNTIF(fetch_status = 'fetched')                       AS fetched,
      COUNTIF(fetch_status = 'failed')                        AS fetch_failed,
      COUNTIF(docai_status = 'pending')                       AS pending_ocr,
      COUNTIF(docai_status = 'running')                       AS ocr_running,
      COUNTIF(docai_status = 'complete')                      AS ocr_complete,
      COUNTIF(docai_status = 'failed')                        AS ocr_failed,
      SUM(IF(docai_status = 'complete', page_count, 0))       AS total_pages_complete,
      SUM(IF(fetch_status = 'fetched', byte_size, 0))         AS total_bytes_fetched,
      AVG(IF(docai_status = 'complete', mean_page_conf, NULL)) AS mean_confidence,
      MAX(updated_at)                                         AS last_update
    FROM \`${PROJECT}.${DATASET_CURATED}.release_text_versions\`
    GROUP BY release_set
    ORDER BY release_set
    `,
  );

  const perRelease: OcrReleaseProgress[] = perReleaseRows.map((r) => ({
    releaseSet: r.release_set,
    totalDocs: Number(r.total_docs ?? 0),
    pendingFetch: Number(r.pending_fetch ?? 0),
    fetched: Number(r.fetched ?? 0),
    fetchFailed: Number(r.fetch_failed ?? 0),
    pendingOcr: Number(r.pending_ocr ?? 0),
    ocrRunning: Number(r.ocr_running ?? 0),
    ocrComplete: Number(r.ocr_complete ?? 0),
    ocrFailed: Number(r.ocr_failed ?? 0),
    totalPagesComplete: Number(r.total_pages_complete ?? 0),
    totalBytesFetched: Number(r.total_bytes_fetched ?? 0),
    meanConfidence: r.mean_confidence ?? null,
    lastUpdate: tsToIso(r.last_update),
  }));

  const overall = perRelease.reduce(
    (acc, p) => ({
      totalDocs: acc.totalDocs + p.totalDocs,
      fetched: acc.fetched + p.fetched,
      ocrComplete: acc.ocrComplete + p.ocrComplete,
      failed: acc.failed + p.fetchFailed + p.ocrFailed,
      totalPagesComplete: acc.totalPagesComplete + p.totalPagesComplete,
      totalBytesFetched: acc.totalBytesFetched + p.totalBytesFetched,
    }),
    {
      totalDocs: 0,
      fetched: 0,
      ocrComplete: 0,
      failed: 0,
      totalPagesComplete: 0,
      totalBytesFetched: 0,
    },
  );

  const failureRows = await query<RawOcrFailureRow>(
    `
    SELECT
      document_id, release_set, fetch_status, docai_status,
      fetch_error, docai_error, updated_at
    FROM \`${PROJECT}.${DATASET_CURATED}.release_text_versions\`
    WHERE fetch_status = 'failed' OR docai_status = 'failed'
    ORDER BY updated_at DESC
    LIMIT 25
    `,
  );

  const recentFailures: OcrFailureItem[] = failureRows.map((r) => ({
    documentId: r.document_id,
    releaseSet: r.release_set,
    fetchStatus: r.fetch_status,
    docaiStatus: r.docai_status,
    fetchError: r.fetch_error,
    docaiError: r.docai_error,
    updatedAt: tsToIso(r.updated_at) ?? "",
  }));

  return {
    perRelease,
    overall,
    recentFailures,
    generatedAt: new Date().toISOString(),
  };
}
