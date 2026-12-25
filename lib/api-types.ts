/**
 * Canonical UI-facing contract types.
 *
 * These shapes are the boundary between the API layer and the frontend.
 * The warehouse (BigQuery) produces different column names; API handlers
 * must adapt into these shapes so the UI never knows warehouse internals.
 */

import type { MediaRightsStatus } from "./constants";

export type ConfidenceLevel = "high" | "medium" | "low" | "none";

export type DocumentCard = {
  id: string;
  naid: string;
  /** Display title. Derived when the warehouse/NARA title is generic. */
  title: string;
  /**
   * Raw warehouse title from NARA / sql/10a (may be "Untitled Record").
   * Omitted in older payloads; present on warehouse-backed cards.
   */
  sourceTitle?: string | null;
  subtitle?: string | null;
  snippet?: string | null;
  href: string;
  tags: string[];
  agency?: string | null;
  date?: string | null;
  dateLabel?: string | null;
  documentType?: string | null;
  releaseSet?: string | null;
  hasOcr?: boolean;
};

export type ReleaseHistoryEntry = {
  releaseSet: string;
  releaseDate: string | null;
  isOcrSource: boolean;
};

export type DocumentDetail = DocumentCard & {
  description?: string | null;
  recordGroup?: string | null;
  collectionName?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  sourceUrl?: string | null;
  digitalObjectUrl?: string | null;
  thumbnailUrl?: string | null;
  pageCount?: number | null;
  pagesReleased?: number | null;
  withholdingStatus?: string | null;
  chunkCount?: number | null;
  ocrExcerpt?: string | null;
  ocrPages?: OcrPage[];
  /**
   * True when the record has OCR but `search_ocr_pages` is missing or
   * unreadable. The reader must not claim the transcript is gone, and
   * must not substitute the 500-char search card excerpt.
   */
  ocrBodyUnavailable?: boolean;
  ocrFirstChunkOrder?: number | null;
  ocrLastChunkOrder?: number | null;
  ocrPrevChunkOrder?: number | null;
  ocrNextChunkOrder?: number | null;
  /** Archival PDF page label on the last OCR page, e.g. "p. 2119". */
  ocrLastPageLabel?: string | null;
  citation?: string | null;
  /** All releases this record appeared in, earliest to latest. */
  releaseHistory?: ReleaseHistoryEntry[];
};

export type OcrPage = {
  archived?: boolean;
  pageLabel: string;
  text: string;
  matchedTerms?: string[];
  /** Warehouse chunk_order; used for page-at-a-time fetches and ?chunk=N. */
  chunkOrder?: number;
};

export type DocumentOcrPageResponse = {
  documentId: string;
  page: OcrPage | null;
  prevChunkOrder: number | null;
  nextChunkOrder: number | null;
  chunkCount: number;
  firstChunkOrder: number | null;
  lastChunkOrder: number | null;
  ocrBodyUnavailable?: boolean;
};

export type EntityCard = {
  slug: string;
  name: string;
  type: "person" | "org" | "place" | "concept";
  summary: string;
  documentCount?: number;
  mentionCount?: number;
  href: string;
  aliases?: string[];
};

export type EntityDetail = EntityCard & {
  aliases: string[];
  born?: string | null;
  died?: string | null;
  activeYears?: string | null;
  headline?: string | null;
  description: string;
};

export type TopicCard = {
  slug: string;
  title: string;
  summary: string;
  documentCount: number;
  href: string;
  eyebrow?: string;
};

export type TopicDetail = TopicCard & {
  description: string;
  relatedSlugs?: string[];
  aiSummary?: {
    text: string;
    model: string;
    generatedAt: string;
    sourceDocCount: number;
  };
  aiArticle?: {
    text: string;
    model: string;
    generatedAt: string;
    sourceDocCount: number;
  };
};

export type TimelineEvent = {
  id: string;
  date: string;
  dateLabel: string;
  title: string;
  description: string;
  relatedDocumentIds?: string[];
};

export type MentionExcerpt = {
  /** Indexed terms match this document, but no single verified passage is available. */
  documentOnly?: boolean;
  id: string;
  documentId: string;
  documentTitle: string;
  documentHref: string;
  excerpt: string;
  matchedTerms: string[];
  confidence: ConfidenceLevel;
  source: "title" | "description" | "ocr" | "authority" | "semantic";
  pageLabel?: string | null;
  /** Warehouse chunk_order (0 is a valid first page); backs ?chunk=N. */
  chunkOrder?: number | null;
  /** Semantic similarity score in [0, 1]; higher is more relevant. */
  score?: number | null;
};

export type SearchResult =
  | { kind: "document"; document: DocumentCard; mentionCount: number; confidence: ConfidenceLevel; }
  | { kind: "mention"; mention: MentionExcerpt };

export type SearchFacetCountScope = "corpus" | "query";

export type SearchFilters = {
  /**
   * Counts are document counts. Each facet applies the text query and filters
   * from the other groups, but excludes its own active selection. `corpus`
   * means there is no query or active filter; `query` means the counts are
   * narrowed by the current search context.
   */
  countScope: SearchFacetCountScope;
  // Event-date histogram (one entry per year within yearBounds) backs the
  // /search year range slider.
  years: string[];
  yearCounts: Record<string, number>;
  yearBounds: { min: number; max: number };
  agencies: string[];
  agencyCounts: Record<string, number>;
  // topics/entities values are stable slugs/ids used in URLs and BQ filters;
  // the sidebar renders labels[id] for display.
  topics: string[];
  topicLabels: Record<string, string>;
  topicCounts: Record<string, number>;
  entities: string[];
  entityLabels: Record<string, string>;
  entityCounts: Record<string, number>;
  releaseSets: string[];
  releaseSetLabels: Record<string, string>;
  releaseSetCounts: Record<string, number>;
  documentTypes: string[];
  documentTypeLabels: Record<string, string>;
  documentTypeCounts: Record<string, number>;
  confidence: ConfidenceLevel[];
  confidenceCounts: Partial<Record<ConfidenceLevel, number>>;
};

export type SearchSort = "relevance" | "oldest" | "newest";

/** Filter values applied to a search — shape used by fetchSearch. */
export type PhraseSearch = {
  field: "title" | "description" | "metadata";
  sort: SearchSort;
};

export type SearchFilterInput = {
  phrase?: PhraseSearch;
  sort?: SearchSort;
  agencies?: string[];
  yearFrom?: number | null;
  yearTo?: number | null;
  topics?: string[];
  entities?: string[];
  releaseSets?: string[];
  documentTypes?: string[];
  /** Require every selected entity at graph confidence (medium or high). */
  graphMatch?: boolean;
  confidence?: ConfidenceLevel[];
};

// ---------------------------------------------------------------------------
// Entity co-occurrence graph — Phase 5-C.
// ---------------------------------------------------------------------------

export type CooccurrenceNode = {
  id: string; // entity_id / slug, or a prefixed graph-only id for media/topic cards
  name: string;
  type: "person" | "org" | "place" | "concept" | "media";
  degree: number; // count of distinct peers this node connects to in range
  href?: string;
  searchHref?: string | null;
  typeLabel?: string;
  description?: string | null;
  meta?: string | null;
  collection?: string | null;
  sourceUrl?: string | null;
  rightsLabel?: string | null;
  storageLabel?: string | null;
};

export type CooccurrenceLink = {
  source: string;
  target: string;
  count: number; // total co-occurring documents within year range
  kind?: "cooccurrence" | "media_entity" | "media_topic";
  label?: string;
  href?: string;
  rightsLabel?: string | null;
  storageLabel?: string | null;
  /** Small sample of records that mention both endpoints, newest first. */
  documents: DocumentCard[];
};

export type CooccurrenceGraph = {
  nodes: CooccurrenceNode[];
  links: CooccurrenceLink[];
  yearBounds: { min: number; max: number };
  appliedRange: { yearFrom: number; yearTo: number };
};

export type CorpusManifest = {
  totalRecords: number;
  recordsWithOcr: number;
  /** Total OCR passages (abbyy_ocr chunks) across the corpus. */
  ocrPassages: number;
  latestIndexedReleaseDate: string | null;
  releasesIndexed: string[];
  releasesPending: string[];
  /** Per-release record counts, keyed by release label (e.g. "2025"). */
  recordsByRelease: Record<string, number>;
  /** Records whose OCR content was sourced from the 2025 re-release. */
  recordsWith2025Ocr: number;
  coverageNote: string;
};

export type HomeResponse = {
  stats: {
    documentCount: number;
    mentionCount: number;
    entityCount: number;
    topicCount: number;
  };
  featuredEntities: EntityCard[];
  featuredTopics: TopicCard[];
  recentDocuments: DocumentCard[];
  corpusManifest: CorpusManifest;
};

export type SearchResponse = {
  query: string;
  mode: "document" | "mention" | "semantic";
  total: number;
  filters: SearchFilters;
  results: SearchResult[];
};

export type EntitySource = {
  label: string;
  url: string | null;
  kind: string;
  note?: string | null;
};

export type EntityFact = {
  key: string;
  value: string;
  effectiveDate: string | null;
  sourceType: string;
  sourceRef: string;
  confidence: "High" | "Medium" | "Low";
};

export type EntityResponse = {
  entity: EntityDetail;
  timeline: TimelineEvent[];
  relatedTopics: TopicCard[];
  relatedEntities: EntityCard[];
  topDocuments: DocumentCard[];
  mentionExcerpts: MentionExcerpt[];
  sources: EntitySource[];
  facts: EntityFact[];
  /** True when sql/52 is missing; related-topic chips are omitted. */
  topicCountsUnavailable?: boolean;
  /** True when sql/34 is missing and excerpts fell back to title/description. */
  mentionExcerptsFellBack?: boolean;
  /** True when sources, facts, or timeline sub-queries failed and returned empty. */
  detailsUnavailable?: boolean;
};

export type TopicReleaseAddendum = {
  releaseSet: string;
  releaseLabel: string;
  text: string;
  model: string;
  generatedAt: string;
  sourceDocCount: number;
};

export type TopicResponse = {
  topic: TopicDetail;
  relatedEntities: EntityCard[];
  topDocuments: DocumentCard[];
  mentionExcerpts: MentionExcerpt[];
  releaseAddenda: TopicReleaseAddendum[];
  editorialDegraded?: boolean;
};

export type DocumentResponse = {
  document: DocumentDetail;
  mentions: MentionExcerpt[];
  relatedTopics: TopicCard[];
  relatedEntities: EntityCard[];
  relatedDocuments: DocumentCard[];
};

export type CompareReleaseVersion = {
  id: string;
  releaseSet: string;
  releaseLabel: string;
  releaseDate: string | null;
  sourceUrl: string | null;
  pageCount: number | null;
  ocrAvailable: boolean;
  checksum: string | null;
  status: "baseline" | "changed" | "unchanged" | "missing_ocr";
  summary: string;
  notableChanges: string[];
  ocrExcerpt: string | null;
};

export type CompareDiffMetric = {
  label: string;
  value: string;
  note: string;
};

export type CompareResponse = {
  record: DocumentCard;
  canonicalKey: {
    label: string;
    value: string;
  };
  versions: CompareReleaseVersion[];
  metrics: CompareDiffMetric[];
  limitations: string[];
  nextSteps: string[];
};

// ---------------------------------------------------------------------------
// Open Questions — neutral-framing article surfacing tensions in the
// collection. Backed by the sql/27-29 map-reduce pipeline.
// ---------------------------------------------------------------------------

export type OpenQuestionsArticle = {
  text: string;
  model: string;
  generatedAt: string;
  sourceDocCount: number;
};

export type OpenQuestionsTopicCard = {
  slug: string;
  title: string;
  eyebrow?: string;
  summary: string;
  href: string;
  questionCount: number;
  sourceDocCount: number;
  tensionCounts: Record<string, number>;
};

export type OpenQuestionStatus =
  | "open"
  | "partially_resolved"
  | "resolved";

export type OpenQuestionThread = {
  id: string;
  question: string;
  summary: string | null;
  tensionType: string | null;
  supportingDocIds: string[];
  status: OpenQuestionStatus;
  resolutionText: string | null;
  resolutionCitationIds: string[];
};

export type CryptonymEntry = {
  cryptonym: string;
  meaning: string;
  status: "declassified" | "partial" | "unresolved";
  firstPublicSource: string | null;
  sourceCitationId: string | null;
  relatedEntityIds: string[];
  notes: string | null;
};

export type DealeyPlazaWitness = {
  witnessId: string;
  name: string;
  positionLat: number;
  positionLng: number;
  positionDescription: string;
  statementSummary: string;
  heardShots: number | null;
  /**
   * Free-text per-witness perception. Common values include
   * 'Texas School Book Depository', 'Grassy knoll / stockade fence',
   * 'Triple underpass area', 'Could not determine'.
   */
  shotOriginPerceived: string | null;
  wcTestimonyVolume: number | null;
  wcTestimonyPage: number | null;
  sourceNaids: string[];
  role: string | null;
};

export type DealeyPlazaResponse = {
  witnesses: DealeyPlazaWitness[];
  /**
   * Bounding box of all witness positions, used by the SVG renderer
   * to normalize lat/lng into viewBox coordinates.
   */
  bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
};

export type OpenQuestionsIndexResponse = {
  global: OpenQuestionsArticle | null;
  topics: OpenQuestionsTopicCard[];
};

export type EditorialFootnote = {
  id: string;
  tag: string;
  title: string;
  body: string;
  sourceCitation: string;
};

export type OpenQuestionsTopicResponse = {
  slug: string;
  title: string;
  eyebrow?: string;
  topicHref: string;
  article: OpenQuestionsArticle | null;
  questionCount: number;
  threads: OpenQuestionThread[];
  editorialFootnotes: EditorialFootnote[];
  cryptonyms: CryptonymEntry[];
};

// ---------------------------------------------------------------------------
// Case-wide timeline — backed by sql/22 (jfk_curated.timeline_events).
// Different from the entity-specific TimelineEvent above (which is the
// Oswald chronology embedded in the entity response).
// ---------------------------------------------------------------------------

export type CaseTimelineCategory =
  | "biographical"
  | "operational"
  | "investigation"
  | "release"
  | "death";

export type TimelineDocumentLink = {
  documentId: string;
  title: string | null;
  note: string | null;
};

export type CaseTimelineEvent = {
  id: string;
  date: string;
  timeLocal: string | null;
  title: string;
  description: string;
  category: CaseTimelineCategory;
  relatedEntityIds: string[];
  relatedTopicIds: string[];
  sourceExternal: string[];
  documentLinks: TimelineDocumentLink[];
  importance: number;
};

export type CaseTimelineIndex = {
  events: CaseTimelineEvent[];
  countsByCategory: Array<{
    category: CaseTimelineCategory;
    count: number;
  }>;
  countsByDecade: Array<{ decade: string; count: number }>;
};

// ---------------------------------------------------------------------------
// Bibliography — backed by sql/23 (jfk_curated.citation_registry).
// ---------------------------------------------------------------------------

export type CitationType =
  | "WC"
  | "HSCA"
  | "ARRB"
  | "CHURCH"
  | "REPORT"
  | "NARA"
  | "NAID"
  | "BOOK"
  | "JOURNAL"
  | "NEWS";

export type CitationEntry = {
  id: string;
  type: CitationType;
  bluebook: string;
  chicago: string;
  apa: string;
  url: string | null;
  author: string | null;
  title: string;
  publisher: string | null;
  year: number | null;
};

export type BibliographyIndex = {
  citations: CitationEntry[];
  countsByType: Array<{ type: CitationType; count: number }>;
};

// ---------------------------------------------------------------------------
// Established Facts — symmetric counterweight to Open Questions. Backed by
// sql/22a (jfk_curated.established_facts).
// ---------------------------------------------------------------------------

export type EstablishedFactConfidence =
  | "Settled"
  | "Well-supported"
  | "Contested";

export type EstablishedFactCategory =
  | "ballistic"
  | "witness"
  | "medical"
  | "chronology"
  | "documentary"
  | "operational"
  | "legal";

export type EstablishedFact = {
  id: string;
  topicId: string;
  topicTitle: string | null;
  topicHref: string;
  claim: string;
  longForm: string;
  supportingNaids: string[];
  supportingCitations: string[];
  category: EstablishedFactCategory;
  confidence: EstablishedFactConfidence;
};

export type EstablishedFactsIndex = {
  facts: EstablishedFact[];
  countsByConfidence: Array<{
    confidence: EstablishedFactConfidence;
    count: number;
  }>;
  countsByTopic: Array<{
    topicId: string;
    topicTitle: string | null;
    count: number;
  }>;
};

// ---------------------------------------------------------------------------
// Physical evidence — catalog of ballistic, firearm, photographic, medical,
// documentary, clothing, and environmental items from the case. Backed by
// sql/17 (jfk_curated.physical_evidence).
// ---------------------------------------------------------------------------

export type PhysicalEvidenceCategory =
  | "ballistic"
  | "firearm"
  | "photographic"
  | "medical"
  | "documentary"
  | "clothing"
  | "environmental";

export type EvidenceChainStep = {
  stepOrder: number;
  date: string | null;
  custodian: string;
  action: string;
};

export type EvidenceWcTestimonyRef = {
  volume: number;
  witness: string;
  page: number;
};

export type PhysicalEvidenceCard = {
  id: string;
  category: PhysicalEvidenceCategory;
  shortName: string;
  href: string;
  shortDescription: string;
  imageUrl: string | null;
  imageCredit: string | null;
  /** Descriptive alt text for imageUrl. Required for any image we render. */
  imageAlt: string | null;
};

export type PhysicalEvidenceDetail = PhysicalEvidenceCard & {
  longDescription: string;
  chainOfCustody: EvidenceChainStep[];
  referencedNaids: string[];
  referencedWcTestimony: EvidenceWcTestimonyRef[];
  relatedEntities: EntityCard[];
  /** URL of an authoritative copy hosted by NARA / LoC / a museum. */
  canonicalCopyUrl: string | null;
  canonicalCopyHost: string | null;
};

export type PhysicalEvidenceIndex = {
  items: PhysicalEvidenceCard[];
  categories: Array<{ category: PhysicalEvidenceCategory; count: number }>;
};

// ---------------------------------------------------------------------------
// Official media assets - rights-aware pointers to external collections.
// ---------------------------------------------------------------------------

export type MediaStorageStatus =
  | "metadata_only"
  | "external_reference"
  | "eligible_for_cache"
  | "cached";

export type MediaAsset = {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  collection: string;
  digitalIdentifier: string;
  mediaType: string;
  date: string | null;
  dateLabel: string | null;
  description: string;
  creditLine: string;
  rightsStatus: MediaRightsStatus;
  rightsNote: string;
  storageStatus: MediaStorageStatus;
  storageNote: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  localImagePath: string | null;
  tags: string[];
  relatedEntities: string[];
  relatedTopics: string[];
};

export type MediaRightsSummary = {
  status: MediaRightsStatus;
  label: string;
  description: string;
  count: number;
};

export type MediaIndexResponse = {
  assets: MediaAsset[];
  rightsSummary: MediaRightsSummary[];
  totalAssets: number;
  cacheEligibleCount: number;
  cachedCount: number;
  sourcePolicy: {
    name: string;
    copyrightUrl: string;
    reproductionsUrl: string;
    searchUrl: string;
    note: string;
  };
};

// ---------------------------------------------------------------------------
// Admin — redaction review queue.
// ---------------------------------------------------------------------------

export type RedactionReviewStatus =
  | "unreviewed"
  | "confirmed"
  | "rejected"
  | "needs_split"
  | "auto_confirmed";

export type RedactionQueueItem = {
  documentId: string;
  title: string | null;
  agency: string | null;
  releaseSet: string | null;
  numPages: number | null;
  totalDetections: number;
  unreviewedCount: number;
  confirmedCount: number;
  rejectedCount: number;
  firstPage: number;
  lastPage: number;
  meanConfidence: number | null;
  maxAreaPct: number | null;
  detectionMethod: string | null;
  reviewPriority: number;
};

export type RedactionQueueResponse = {
  items: RedactionQueueItem[];
  totalDocs: number;
  totalUnreviewed: number;
};

export type RedactionDetection = {
  redactionId: string;
  pageNum: number;
  bboxX1: number;
  bboxY1: number;
  bboxX2: number;
  bboxY2: number;
  areaPct: number | null;
  confidence: number | null;
  detectionMethod: string | null;
  reviewStatus: RedactionReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewerNotes: string | null;
};

export type RedactionDocDetail = {
  documentId: string;
  title: string | null;
  agency: string | null;
  releaseSet: string | null;
  numPages: number | null;
  totalDetections: number;
  unreviewedCount: number;
  detections: RedactionDetection[];
};

export type RedactionActionType =
  | "confirm"
  | "reject"
  | "needs_split"
  | "confirm_all";

export type RedactionAction = {
  type: RedactionActionType;
  redactionIds?: string[];  // required for per-detection actions; omitted for confirm_all
  notes?: string;
};

export type OcrReleaseProgress = {
  releaseSet: string;
  totalDocs: number;
  pendingFetch: number;     // fetch_status='pending'
  fetched: number;          // fetch_status='fetched' (regardless of OCR status)
  fetchFailed: number;
  pendingOcr: number;       // docai_status='pending'
  ocrRunning: number;
  ocrComplete: number;
  ocrFailed: number;
  totalPagesComplete: number;
  totalBytesFetched: number;
  meanConfidence: number | null;
  lastUpdate: string | null;
};

export type OcrFailureItem = {
  documentId: string;
  releaseSet: string;
  fetchStatus: string | null;
  docaiStatus: string | null;
  fetchError: string | null;
  docaiError: string | null;
  updatedAt: string;
};

export type OcrProgressResponse = {
  perRelease: OcrReleaseProgress[];
  overall: {
    totalDocs: number;
    fetched: number;
    ocrComplete: number;
    failed: number;
    totalPagesComplete: number;
    totalBytesFetched: number;
  };
  recentFailures: OcrFailureItem[];
  generatedAt: string;
};

