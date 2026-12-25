import type { Metadata } from "next";
import Link from "next/link";
import {
  fetchCaseTimeline,
  fetchCorpusManifest,
  fetchMediaIndex,
  fetchOpenQuestionsIndex,
  fetchSearch,
} from "@/lib/api-client";
import {
  emptyFilters,
  parseSearchParams,
  buildSearchUrl,
  SEARCH_PAGE_SIZE,
} from "@/lib/search";
import type {
  CaseTimelineEvent,
  MediaAsset,
  OpenQuestionsTopicCard,
  SearchResponse,
} from "@/lib/api-types";
import { searchMediaAssets } from "@/lib/media-assets";
import {
  filterOpenQuestionsForSearch,
  filterTimelineEventsForSearch,
} from "@/lib/search-groups";
import { timelineEventPacketHref } from "@/lib/timeline-source-bridge";
import type { SearchGroup } from "@/lib/constants";
import { AdvancedSearch } from "@/components/search/advanced-search";
import { SearchBar } from "@/components/search/search-bar";
import { SearchFilters } from "@/components/search/search-filters";
import { SavedSearches } from "@/components/search/saved-searches";
import { SearchSidebar } from "@/components/search/search-sidebar";
import { SearchResultCard } from "@/components/search/search-result-card";
import { MentionSnippet } from "@/components/search/mention-snippet";
import { ActiveTopicChip } from "@/components/search/active-topic-chip";
import { PaginationControls } from "@/components/search/pagination-controls";
import { SearchUnavailable } from "@/components/search/search-unavailable";
import { ScopeBanner } from "@/components/layout/scope-banner";
import {
  ocrCoverageSentence,
  searchEmptyBody,
  searchModeCoverageSentence,
} from "@/lib/corpus-coverage";
import { canonicalizeAgencyLabel } from "@/lib/agency-aliases";
import { formatDate, formatNumber } from "@/lib/format";
import { ResearchHistoryTracker } from "@/components/research/research-history-tracker";
import { MediaAssetCard } from "@/components/media/media-asset-card";
import styles from "@/components/search/search-workspace.module.css";
import { isSemanticSearchDisabled } from "@/lib/cost-controls";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/search",
  title: "Search",
  description:
    "Search JFK record titles, descriptions, and the ABBYY OCR subset of the indexed collection.",
  index: false,
  follow: false,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { q, mode, group, filters, page } = parseSearchParams(params);
  const semanticDisabled = isSemanticSearchDisabled();
  const effectiveMode = semanticDisabled && mode === "semantic" ? "document" : mode;
  // Semantic mode is top-k-capped by Vertex VECTOR_SEARCH; offset ignored.
  const offset = effectiveMode === "semantic" ? 0 : (page - 1) * SEARCH_PAGE_SIZE;
  const returnHref = buildSearchUrl(q, effectiveMode, filters, page, group);
  const trimmedQuery = q.trim();
  const hasSearchCriteria =
    Boolean(trimmedQuery) || hasSelectedFilters(filters);
  const mediaIndexPromise = fetchMediaIndex().catch(() => ({ assets: [] }));
  const manifestPromise = fetchCorpusManifest();
  let response: SearchResponse | null = null;
  try {
    response = await fetchSearch(q, effectiveMode, filters, offset);
  } catch {
    const manifest = await manifestPromise.catch(() => null);
    return (
      <div className={styles.page}>
        <div className={styles.commandBand}>
          <div className={`container ${styles.commandInner}`}>
            <SearchBar autoFocus />
          </div>
        </div>
        {manifest ? (
          <div className={`container ${styles.scopeWrap}`}>
            <ScopeBanner manifest={manifest} />
          </div>
        ) : null}
        <div className="container" style={{ paddingTop: 36, paddingBottom: 80 }}>
          <SearchUnavailable query={trimmedQuery} retryHref={returnHref} />
        </div>
      </div>
    );
  }
  const timelinePromise =
    hasSearchCriteria && group === "timeline"
      ? fetchCaseTimeline().catch(() => null)
      : Promise.resolve(null);
  const openQuestionsPromise =
    hasSearchCriteria && group === "questions"
      ? fetchOpenQuestionsIndex().catch(() => null)
      : Promise.resolve(null);
  const [manifest, mediaIndex, timelineIndex, openQuestionsIndex] = await Promise.all([
    manifestPromise,
    mediaIndexPromise,
    timelinePromise,
    openQuestionsPromise,
  ]);
  const triage = buildSearchTriage(response.results);
  const mediaResults = searchMediaAssets(mediaIndex.assets, {
    q,
    entities: filters.entity,
    topics: filters.topic,
  });
  const timelineResults = timelineIndex
    ? filterTimelineEventsForSearch(timelineIndex.events, {
        q,
        entities: filters.entity,
        topics: filters.topic,
        graphMatch: filters.graphMatch,
        yearFrom: filters.yearFrom,
        yearTo: filters.yearTo,
      })
    : [];
  const questionResults = openQuestionsIndex
    ? filterOpenQuestionsForSearch(openQuestionsIndex.topics, {
        q,
        topics: filters.topic,
        entities: filters.entity,
        entityLabels: response.filters.entityLabels,
      })
    : [];
  const timelineUnavailable =
    hasSearchCriteria && group === "timeline" && timelineIndex === null;
  const questionsUnavailable =
    hasSearchCriteria && group === "questions" && openQuestionsIndex === null;
  const groupCounts = buildSearchGroupCounts(
    response,
    mediaResults.length,
    timelineIndex ? timelineResults.length : undefined,
    openQuestionsIndex ? questionResults.length : undefined,
  );

  return (
    <div className={styles.page}>
      {trimmedQuery && (
        <ResearchHistoryTracker
          item={{
            type: "search",
            sourceId: `${effectiveMode}:${group}:${trimmedQuery}`,
            title: `Search: ${trimmedQuery}`,
            href: returnHref,
            context:
              group === "results"
                ? `${formatModeLabel(effectiveMode)} results`
                : `${formatGroupLabel(group)} research lane`,
          }}
        />
      )}
      {!hasSearchCriteria && (
        <div className="container">
          <SearchHero
            mode={effectiveMode}
            group={group}
            total={response.total}
            manifest={manifest}
          />
        </div>
      )}

      <div
        className={`${styles.commandBand} ${
          hasSearchCriteria ? styles.commandBandQueried : ""
        }`}
      >
        <div className={`container ${styles.commandInner}`}>
          <SearchBar autoFocus current={{ q, mode: effectiveMode, filters, page, group }} />
          <ModeTabs
            q={q}
            mode={effectiveMode}
            filters={filters}
            total={response.total}
            semanticDisabled={semanticDisabled}
            manifest={manifest}
          />
        </div>
      </div>

      {effectiveMode === "document" && (
        <AdvancedSearch
          key={returnHref + (params.advanced === "1" ? ":advanced" : "")}
          filters={filters}
          initiallyOpen={params.advanced === "1"}
        />
      )}
      {!hasSearchCriteria && (
        <div className={`container ${styles.scopeWrap}`}>
          <ScopeBanner manifest={manifest} />
        </div>
      )}

      <div
        className={`container ${styles.workspace} ${
          hasSearchCriteria ? styles.workspaceQueried : ""
        }`}
      >
          <div
            className={styles.layout}
          >
            <div className={styles.sidebarSlot}>
              <SearchSidebar>
                <div className={styles.sidebarStack}>
                  <SearchFilters
                    filters={response.filters}
                    mode={effectiveMode}
                  />
                  <SavedSearches />
                </div>
              </SearchSidebar>
            </div>

            <div className={styles.main}>
              <ActiveTopicChip topicLabels={response.filters.topicLabels} />
              {filters.graphMatch && group === "results" && (
                <p className="muted">
                  Graph records with medium or high confidence for every selected entity
                  {" "}({filters.entity.map((id) => Object.hasOwn(response.filters.entityLabels, id) ? response.filters.entityLabels[id] : id).join(", ")}).
                </p>
              )}
              <ResultHeading
                q={q}
                mode={effectiveMode}
                total={response.total}
                manifest={manifest}
                hasSearchCriteria={hasSearchCriteria}
              />
              {hasSearchCriteria && (
                <SearchGroupTabs
                  q={q}
                  mode={effectiveMode}
                  group={group}
                  filters={filters}
                  counts={groupCounts}
                />
              )}
              {response.total > 0 && effectiveMode === "document" && (
                <SearchTriageStrip triage={triage} total={response.total} />
              )}

              {group !== "results" ? (
                <SearchGroupedPanel
                  q={q}
                  group={group}
                  mode={effectiveMode}
                  filters={filters}
                  searchFilters={response.filters}
                  hasSearchCriteria={hasSearchCriteria}
                  mediaResults={mediaResults}
                  timelineResults={timelineResults}
                  timelineUnavailable={timelineUnavailable}
                  questionResults={questionResults}
                  questionsUnavailable={questionsUnavailable}
                  semanticDisabled={semanticDisabled}
                />
              ) : response.total === 0 ? (
                <SearchEmptyPanel
                  q={q}
                  mode={effectiveMode}
                  filters={filters}
                  topicLabels={response.filters.topicLabels}
                  entityLabels={response.filters.entityLabels}
                  semanticDisabled={semanticDisabled}
                  manifest={manifest}
                />
              ) : effectiveMode === "document" ? (
                <div>
                  <div className={styles.resultList}>
                    {response.results.map((r) =>
                      r.kind === "document" ? (
                        <SearchResultCard
                          key={r.document.id}
                          document={r.document}
                          mentionCount={r.mentionCount}
                          confidence={r.confidence}
                          query={q}
                          returnHref={returnHref}
                        />
                      ) : null,
                    )}
                  </div>
                  {response.total > SEARCH_PAGE_SIZE && (
                    <PaginationControls
                      q={q}
                      mode={effectiveMode}
                      filters={filters}
                      page={page}
                      pageSize={SEARCH_PAGE_SIZE}
                      total={response.total}
                    />
                  )}
                </div>
              ) : (
                <div className={styles.mentionList}>
                  {response.results.map((r) =>
                    r.kind === "mention" ? (
                      <MentionSnippet
                        key={r.mention.id}
                        mention={r.mention}
                        query={q}
                      />
                    ) : null,
                  )}
                  {effectiveMode === "mention" && response.total > SEARCH_PAGE_SIZE && (
                    <PaginationControls
                      q={q}
                      mode={effectiveMode}
                      filters={filters}
                      page={page}
                      pageSize={SEARCH_PAGE_SIZE}
                      total={response.total}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
      </div>
    </div>
  );
}

function buildSearchTriage(
  results: import("@/lib/api-types").SearchResult[],
) {
  const documentResults = results.filter((result) => result.kind === "document");
  const agencyCounts = new Map<string, number>();
  const yearCounts = new Map<string, number>();
  let ocrCount = 0;
  let highConfidenceCount = 0;

  for (const result of documentResults) {
    const doc = result.document;
    if (doc.agency) {
      const agency = canonicalizeAgencyLabel(doc.agency);
      if (agency) agencyCounts.set(agency, (agencyCounts.get(agency) ?? 0) + 1);
    }
    const year = doc.date?.slice(0, 4) ?? doc.dateLabel?.match(/\d{4}/)?.[0];
    if (year) yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1);
    if (doc.hasOcr) ocrCount += 1;
    if (result.confidence === "high") highConfidenceCount += 1;
  }

  return {
    agencies: Array.from(agencyCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3),
    years: Array.from(yearCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3),
    ocrCount,
    highConfidenceCount,
    visibleCount: documentResults.length,
  };
}

function buildSearchGroupCounts(
  response: import("@/lib/api-types").SearchResponse,
  mediaCount: number,
  timelineCount?: number,
  questionsCount?: number,
) {
  return {
    results: response.total,
    entities: Object.values(response.filters.entityCounts).filter(
      (count) => count > 0,
    ).length,
    topics: Object.values(response.filters.topicCounts).filter(
      (count) => count > 0,
    ).length,
    media: mediaCount,
    timeline: timelineCount,
    questions: questionsCount,
  };
}

function SearchHero({
  mode,
  group,
  total,
  manifest,
}: {
  mode: import("@/lib/search").SearchMode;
  group: SearchGroup;
  total: number;
  manifest: import("@/lib/api-types").CorpusManifest;
}) {
  const quickLinks = [
    ["Oswald", "/search?q=Oswald"],
    ["Mexico City", "/search?q=Mexico+City"],
    ["CE 399", "/search?q=CE+399"],
    ["104-10301-10004", "/search?q=104-10301-10004"],
  ] as const;

  return (
    <section className={styles.hero} aria-label="Search workspace">
      <div className={styles.heroGrid}>
        <div className={styles.heroContent}>
          <div className={styles.heroKicker}>
            <span className={styles.heroRule} />
            <span className="eyebrow">Archive search</span>
          </div>
          <h1 className={styles.heroTitle}>
            Search the JFK record.
          </h1>
          <p className={styles.heroLead}>
            Search by name, topic, or record number. Open advanced search for exact phrases and date ranges.{" "}
            {ocrCoverageSentence(manifest)}
          </p>
          <div className={styles.heroActions} role="group" aria-label="Suggested searches">
            <span className="muted">Try</span>
            {quickLinks.map(([label, href]) => (
              <Link prefetch={false} key={href} href={href} className={styles.quickLink}>
                {label}
              </Link>
            ))}
          </div>
        </div>

        <aside className={styles.scopeCard} aria-label="Search scope">
          <div className={styles.scopeCardHeader}>
            <div className="eyebrow">Search mode</div>
            <div className={styles.scopeCardTitle}>
              {formatGroupLabel(group)} / {formatModeLabel(mode)}
            </div>
          </div>
          <dl className={styles.scopeStats}>
            <SearchStat label="Matches in lane" value={formatNumber(total)} />
            <SearchStat
              label="Indexed records"
              value={formatNumber(manifest.totalRecords)}
            />
            <SearchStat
              label="OCR passages"
              value={formatNumber(manifest.ocrPassages)}
            />
            <SearchStat
              label="Indexed releases"
              value={manifest.releasesIndexed.join(", ")}
              compact
            />
          </dl>
        </aside>
      </div>
    </section>
  );
}

function SearchStat({
  label,
  value,
  compact = false,
}: {
  label: string;
  value: string;
  compact?: boolean;
}) {
  return (
    <div className={`${styles.scopeStat} ${compact ? styles.scopeStatCompact : ""}`}>
      <dt className="eyebrow">{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  );
}

function SearchGroupTabs({
  q,
  mode,
  group,
  filters,
  counts,
}: {
  q: string;
  mode: import("@/lib/search").SearchMode;
  group: SearchGroup;
  filters: import("@/lib/search").ParsedSearch["filters"];
  counts: ReturnType<typeof buildSearchGroupCounts>;
}) {
  const groups: Array<{
    value: SearchGroup;
    label: string;
    count?: number;
    detail: string;
  }> = [
    {
      value: "results",
      label: "Results",
      count: counts.results,
      detail: "Current document, mention, or semantic mode",
    },
    {
      value: "entities",
      label: "Entities",
      count: counts.entities,
      detail: "People, agencies, places, and concepts",
    },
    {
      value: "topics",
      label: "Topics",
      count: counts.topics,
      detail: "Curated subject lanes",
    },
    {
      value: "media",
      label: "Media",
      count: counts.media,
      detail: filters.graphMatch ? "Media tagged with any selected entity" : "Official JFK Library records",
    },
    {
      value: "timeline",
      label: "Timeline",
      count: counts.timeline,
      detail: "Chronology filtered by query, entities, topics, and years",
    },
    {
      value: "questions",
      label: "Questions",
      count: counts.questions,
      detail: "Open-question dossiers filtered by query, topics, and entities",
    },
  ];

  return (
    <nav
      aria-label="Search result groups"
      className={styles.groupTabs}
    >
      {groups.map((item) => {
        const active = group === item.value;
        return (
          <Link
            prefetch={false}
            key={item.value}
            href={buildSearchUrl(q, mode, filters, 1, item.value)}
            aria-current={active ? "page" : undefined}
            className={`${styles.groupTab} ${active ? styles.groupTabActive : ""}`}
          >
            <span className={styles.groupTabHead}>
              <span className={styles.groupTabLabel}>
                {item.label}
              </span>
              {typeof item.count === "number" && (
                <span className="num" style={{ fontSize: "0.78rem" }}>
                  {formatNumber(item.count)}
                </span>
              )}
            </span>
            <span className={styles.groupTabDetail}>
              {item.detail}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function SearchGroupedPanel({
  q,
  group,
  mode,
  filters,
  searchFilters,
  hasSearchCriteria,
  mediaResults,
  timelineResults,
  timelineUnavailable,
  questionResults,
  questionsUnavailable,
  semanticDisabled,
}: {
  q: string;
  group: SearchGroup;
  mode: import("@/lib/search").SearchMode;
  filters: import("@/lib/search").ParsedSearch["filters"];
  searchFilters: import("@/lib/api-types").SearchFilters;
  hasSearchCriteria: boolean;
  mediaResults: MediaAsset[];
  timelineResults: CaseTimelineEvent[];
  timelineUnavailable: boolean;
  questionResults: OpenQuestionsTopicCard[];
  questionsUnavailable: boolean;
  semanticDisabled: boolean;
}) {
  if (group === "entities") {
    const entities = rankFacetItems(
      searchFilters.entities,
      searchFilters.entityLabels,
      searchFilters.entityCounts,
    );
    return (
      <FacetGroupPanel
        eyebrow="Entity matches"
        title="People, agencies, places, and concepts tied to this search"
        emptyText="No entity facets are available for this query yet."
        items={entities.map((item) => ({
          ...item,
          href: `/entity/${encodeURIComponent(item.id)}`,
          action: "Open entity",
        }))}
      />
    );
  }

  if (group === "topics") {
    const topics = rankFacetItems(
      searchFilters.topics,
      searchFilters.topicLabels,
      searchFilters.topicCounts,
    );
    return (
      <FacetGroupPanel
        eyebrow="Topic matches"
        title="Curated topic lanes connected to this search"
        emptyText="No topic facets are available for this query yet."
        items={topics.map((item) => ({
          ...item,
          href: `/topic/${encodeURIComponent(item.id)}`,
          action: "Open topic",
        }))}
      />
    );
  }

  if (group === "media") {
    return <MediaGroupPanel q={q} mediaResults={mediaResults} />;
  }

  if (group === "timeline") {
    return (
      <TimelineGroupPanel
        q={q}
        events={timelineResults}
        mode={mode}
        filters={filters}
        hasSearchCriteria={hasSearchCriteria}
        unavailable={timelineUnavailable}
      />
    );
  }

  return (
    <QuestionsGroupPanel
      q={q}
      items={questionResults}
      filters={filters}
      hasSearchCriteria={hasSearchCriteria}
      unavailable={questionsUnavailable}
      semanticDisabled={semanticDisabled}
    />
  );
}

function TimelineGroupPanel({
  q,
  events,
  mode,
  filters,
  hasSearchCriteria,
  unavailable,
}: {
  q: string;
  events: CaseTimelineEvent[];
  mode: import("@/lib/search").SearchMode;
  filters: import("@/lib/search").ParsedSearch["filters"];
  hasSearchCriteria: boolean;
  unavailable: boolean;
}) {
  const query = q.trim();
  const visible = events.slice(0, 24);
  const hasChronologyFilters =
    filters.entity.length > 0 ||
    filters.topic.length > 0 ||
    filters.yearFrom !== null ||
    filters.yearTo !== null;
  const hasUnsupportedFilters =
    filters.agency.length > 0 ||
    filters.releaseSet.length > 0 ||
    filters.documentType.length > 0 ||
    filters.confidence.length > 0;
  return (
    <section
      aria-label="Timeline search results"
      className={styles.panel}
    >
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        Timeline
      </div>
      <div className={styles.mediaHeader}>
        <h2 className={styles.panelTitle} style={{ marginBottom: 0 }}>
          {!hasSearchCriteria
            ? "Search the case timeline"
            : query
              ? `Timeline events matching ${query}`
              : hasChronologyFilters
                ? "Timeline events matching chronology filters"
                : "Timeline events"}
        </h2>
        <Link
          prefetch={false}
          href="/timeline?view=list"
          style={{ color: "var(--link)", fontSize: "0.9rem", fontWeight: 650 }}
        >
          Open full timeline
        </Link>
      </div>
      {hasUnsupportedFilters && (
        <p className="muted" style={{ margin: "0 0 12px", fontSize: "0.86rem", lineHeight: 1.5 }}>
          Agency, release set, document type, and confidence filters apply to archival records only and do not filter timeline events.
        </p>
      )}
      {!hasSearchCriteria ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Enter a search query or apply entity, topic, or year filters to filter timeline events, or open the full timeline.
        </p>
      ) : unavailable ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Timeline events are temporarily unavailable.
        </p>
      ) : visible.length === 0 ? (
        <div style={{ display: "grid", gap: 12 }}>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            No timeline events matched this query and chronology filters.
          </p>
          <div className={styles.routeGrid}>
            <Link prefetch={false} href="/timeline?view=list" className={styles.routeCard}>
              <span className={styles.routeTitle}>Open the full case timeline</span>
              <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                Scan chronology, categories, and source anchors in list view.
              </span>
            </Link>
            <Link prefetch={false} href="/timeline?view=dallas" className={styles.routeCard}>
              <span className={styles.routeTitle}>Read the Dallas weekend sequence</span>
              <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                Focus on the compact Nov. 22–25 chronology.
              </span>
            </Link>
            {mode !== "mention" && query && (
              <Link
                prefetch={false}
                href={buildSearchUrl(query, "mention", filters)}
                className={styles.routeCard}
              >
                <span className={styles.routeTitle}>Find OCR mentions of {query}</span>
                <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                  Check verified passages for chronological clues.
                </span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <ol
          className={styles.facetGrid}
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {visible.map((event) => (
            <li key={event.id}>
              <Link
                prefetch={false}
                href={timelineEventPacketHref(event)}
                className={styles.facetCard}
              >
                <span className="muted num" style={{ fontSize: "0.76rem" }}>
                  {formatDate(event.date) ?? event.date} · {event.category}
                </span>
                <span className={styles.facetTitle}>{event.title}</span>
                <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                  {event.description.length > 140
                    ? `${event.description.slice(0, 140).trimEnd()}…`
                    : event.description}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function QuestionsGroupPanel({
  q,
  items,
  filters,
  hasSearchCriteria,
  unavailable,
  semanticDisabled,
}: {
  q: string;
  items: OpenQuestionsTopicCard[];
  filters: import("@/lib/search").ParsedSearch["filters"];
  hasSearchCriteria: boolean;
  unavailable: boolean;
  semanticDisabled: boolean;
}) {
  const query = q.trim();
  const hasDossierFilters =
    filters.topic.length > 0 || filters.entity.length > 0;
  const hasUnsupportedFilters =
    filters.agency.length > 0 ||
    filters.releaseSet.length > 0 ||
    filters.documentType.length > 0 ||
    filters.confidence.length > 0 ||
    filters.yearFrom !== null ||
    filters.yearTo !== null;
  return (
    <section
      aria-label="Open questions search results"
      className={styles.panel}
    >
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        Open questions
      </div>
      <div className={styles.mediaHeader}>
        <h2 className={styles.panelTitle} style={{ marginBottom: 0 }}>
          {!hasSearchCriteria
            ? "Search open-question dossiers"
            : query
              ? `Open-question dossiers matching ${query}`
              : hasDossierFilters
                ? "Open-question dossiers matching topic and entity filters"
                : "Open-question dossiers"}
        </h2>
        <Link
          prefetch={false}
          href="/open-questions"
          style={{ color: "var(--link)", fontSize: "0.9rem", fontWeight: 650 }}
        >
          Browse all open questions
        </Link>
      </div>
      {hasUnsupportedFilters && (
        <p className="muted" style={{ margin: "0 0 12px", fontSize: "0.86rem", lineHeight: 1.5 }}>
          Agency, year, release set, document type, and confidence filters apply to archival records only and do not filter open-question dossiers.
        </p>
      )}
      {!hasSearchCriteria ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Enter a search query or apply topic or entity filters to filter open-question dossiers, or browse all open questions.
        </p>
      ) : unavailable ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Open-question dossiers are temporarily unavailable.
        </p>
      ) : items.length === 0 ? (
        <div style={{ display: "grid", gap: 12 }}>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            No open-question dossiers matched this search.
            {semanticDisabled ? " Semantic search is paused while cost controls are active." : ""}
          </p>
          <div className={styles.routeGrid}>
            <Link prefetch={false} href="/open-questions" className={styles.routeCard}>
              <span className={styles.routeTitle}>Browse all open questions</span>
              <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                Review unresolved threads, tensions, and supporting records.
              </span>
            </Link>
            <Link prefetch={false} href="/established-facts" className={styles.routeCard}>
              <span className={styles.routeTitle}>Balance against established facts</span>
              <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                Read settled findings alongside open threads.
              </span>
            </Link>
          </div>
        </div>
      ) : (
        <ol
          className={styles.facetGrid}
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {items.map((card) => (
            <li key={card.slug}>
              <Link
                prefetch={false}
                href={card.href}
                className={styles.facetCard}
              >
                <span className="muted num" style={{ fontSize: "0.76rem" }}>
                  {formatNumber(card.questionCount)} threads · {formatNumber(card.sourceDocCount)} docs
                </span>
                <span className={styles.facetTitle}>{card.title}</span>
                <span className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.45 }}>
                  {card.summary.length > 140
                    ? `${card.summary.slice(0, 140).trimEnd()}…`
                    : card.summary}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function FacetGroupPanel({
  eyebrow,
  title,
  emptyText,
  items,
}: {
  eyebrow: string;
  title: string;
  emptyText: string;
  items: Array<{
    id: string;
    label: string;
    count: number;
    href: string;
    action: string;
  }>;
}) {
  return (
    <section
      aria-label={eyebrow}
      className={styles.panel}
    >
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        {eyebrow}
      </div>
      <h2
        className={styles.panelTitle}
      >
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          {emptyText}
        </p>
      ) : (
        <ol
          className={styles.facetGrid}
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {items.slice(0, 18).map((item) => (
            <li key={item.id}>
              <Link
                prefetch={false}
                href={item.href}
                className={styles.facetCard}
              >
                <span className="muted num" style={{ fontSize: "0.76rem" }}>
                  {formatNumber(item.count)} matching records
                </span>
                <span className={styles.facetTitle}>
                  {item.label}
                </span>
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                  {item.action}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function MediaGroupPanel({
  q,
  mediaResults,
}: {
  q: string;
  mediaResults: MediaAsset[];
}) {
  const query = q.trim();

  return (
    <section
      aria-label="Official media search results"
      className={styles.panel}
    >
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        Official media
      </div>
      <div className={styles.mediaHeader}>
        <h2 className={styles.panelTitle} style={{ marginBottom: 0 }}>
          {query
            ? `JFK Library media matching ${query}`
            : "Related JFK Library media"}
        </h2>
        <Link
          prefetch={false}
          href={query ? `/media?q=${encodeURIComponent(query)}` : "/media"}
          style={{ color: "var(--link)", fontSize: "0.9rem", fontWeight: 650 }}
        >
          Open media explorer
        </Link>
      </div>
      <p className="muted">
        Media matches your search text. If you select entities or topics, a record
        needs one match from each group you use. Document dates, agencies and
        confidence levels do not apply.
      </p>
      {mediaResults.length === 0 ? (
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          No media matches the selected search text, entities and topics.
        </p>
      ) : (
        <div className={styles.mediaGrid}>
          {mediaResults.slice(0, 18).map((asset) => (
            <MediaAssetCard key={asset.id} asset={asset} compact />
          ))}
        </div>
      )}
    </section>
  );
}

function rankFacetItems(
  values: string[],
  labels: Record<string, string>,
  counts: Record<string, number>,
) {
  const ids = Array.from(new Set([...values, ...Object.keys(counts)]));
  return ids
    .map((id) => ({
      id,
      label: labels[id] ?? id,
      count: counts[id] ?? 0,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function formatModeLabel(mode: import("@/lib/search").SearchMode): string {
  return mode === "document"
    ? "Document"
    : mode === "mention"
      ? "Mention"
      : "Semantic";
}

function formatGroupLabel(group: SearchGroup): string {
  switch (group) {
    case "results":
      return "Results";
    case "entities":
      return "Entities";
    case "topics":
      return "Topics";
    case "media":
      return "Media";
    case "timeline":
      return "Timeline";
    case "questions":
      return "Open questions";
  }
}

function SearchTriageStrip({
  triage,
  total,
}: {
  triage: ReturnType<typeof buildSearchTriage>;
  total: number;
}) {
  const items = [
    {
      label: "OCR (this page)",
      value: `${triage.ocrCount}/${triage.visibleCount}`,
    },
    {
      label: "High confidence (this page)",
      value: `${triage.highConfidenceCount}`,
    },
    {
      label: "Top agencies (this page)",
      value:
        triage.agencies.length > 0
          ? triage.agencies.map(([agency, count]) => `${agency} ${count}`).join(" / ")
          : "Mixed",
    },
    {
      label: "Dense years (this page)",
      value:
        triage.years.length > 0
          ? triage.years.map(([year, count]) => `${year} ${count}`).join(" / ")
          : "Undated",
    },
  ];

  return (
    <section
      aria-label={`This page summary (${triage.visibleCount} of ${formatNumber(total)} matching records)`}
      className={styles.triage}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={`surface-card ${styles.triageCard}`}
        >
          <div className="eyebrow" style={{ fontSize: "0.62rem", marginBottom: 4 }}>
            {item.label}
          </div>
          <div className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.35 }}>
            {item.value}
          </div>
        </div>
      ))}
    </section>
  );
}

function ModeTabs({
  q,
  mode,
  filters,
  total,
  semanticDisabled,
  manifest,
}: {
  q: string;
  mode: "document" | "mention" | "semantic";
  filters: import("@/lib/search").ParsedSearch["filters"];
  total: number;
  semanticDisabled: boolean;
  manifest: import("@/lib/api-types").CorpusManifest;
}) {
  return (
    <div>
      <div className={styles.modeTabs}>
        <nav aria-label="Search mode" className={styles.modeTabsNav}>
          <TabLink
            label="Documents"
            active={mode === "document"}
            href={buildSearchUrl(q, "document", filters)}
          />
          <TabLink
            label="Mentions"
            active={mode === "mention"}
            href={buildSearchUrl(q, "mention", filters)}
          />
          {!semanticDisabled && (
            <TabLink
              label="Semantic"
              active={mode === "semantic"}
              href={buildSearchUrl(q, "semantic", filters)}
            />
          )}
        </nav>
        {q && (
          <span
            className={`muted ${styles.modeTotal}`}
            data-search-result-total="true"
          >
            {formatNumber(total)} {total === 1 ? "result" : "results"}
          </span>
        )}
      </div>
      <p
        className="muted"
        style={{
          margin: "8px 0 0",
          maxWidth: "72ch",
          fontSize: "0.8rem",
          lineHeight: 1.5,
        }}
      >
        {filters.phrase && mode === "document"
          ? "Literal phrase in " + (filters.phrase.field === "metadata" ? "titles or descriptions" : filters.phrase.field + "s") + " · OCR excluded"
          : searchModeCoverageSentence({ mode, manifest })}
      </p>
    </div>
  );
}

function TabLink({
  label,
  href,
  active,
}: {
  label: string;
  href: string;
  active: boolean;
}) {
  return (
    <Link
      prefetch={false}
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${styles.modeTab} ${active ? styles.modeTabActive : ""}`}
    >
      {label}
    </Link>
  );
}

function ResultHeading({
  q,
  mode,
  total,
  manifest,
  hasSearchCriteria,
}: {
  q: string;
  mode: "document" | "mention" | "semantic";
  total: number;
  manifest: import("@/lib/api-types").CorpusManifest;
  hasSearchCriteria: boolean;
}) {
  const query = q.trim();

  if (!hasSearchCriteria) {
    return (
      <div className={styles.emptyHeadingBlock}>
        <div
          className="eyebrow"
          style={{ marginBottom: 6 }}
        >
          Ready to search
        </div>
        <h2 className={styles.emptyTitle}>
          Search the release by person, agency, phrase, date, or record number.
        </h2>
        <p className={styles.resultScope}>
          {ocrCoverageSentence(manifest)} Passage and mention search only run
          against that OCR subset.
        </p>
        <div className={styles.archiveStatGrid}>
          <ArchiveStat label="OCR records" value={manifest.recordsWithOcr} />
          <ArchiveStat label="OCR passages" value={manifest.ocrPassages} />
          <ArchiveStat
            label="Metadata records"
            value={manifest.totalRecords - manifest.recordsWithOcr}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.headingBlock}>
      <div
        className="eyebrow"
        style={{ marginBottom: 6 }}
      >
        {mode === "document"
          ? "Document matches"
          : mode === "semantic"
            ? "Semantic matches"
            : "Mention matches"}{" "}
        | {formatNumber(total)}
      </div>
      <h1 className={styles.resultTitle}>
        {query ? (
          <>
            Results for <mark>{query}</mark>
          </>
        ) : (
          "Filtered search results"
        )}
      </h1>
      <p className={styles.resultScope}>
        {formatNumber(total)} {formatModeLabel(mode).toLowerCase()} matches
        within {formatNumber(manifest.totalRecords)} indexed records
        {" · "}
        {ocrCoverageSentence(manifest)}
      </p>
    </div>
  );
}

function ArchiveStat({ label, value }: { label: string; value: number }) {
  return (
    <div className={styles.archiveStat}>
      <div
        className={`num ${styles.archiveStatValue}`}
      >
        {formatNumber(value)}
      </div>
      <div
        className="eyebrow"
        style={{ color: "var(--text-muted)", fontSize: "0.66rem" }}
      >
        {label}
      </div>
    </div>
  );
}

function SearchEmptyPanel({
  q,
  mode,
  filters,
  topicLabels,
  entityLabels,
  semanticDisabled,
  manifest,
}: {
  q: string;
  mode: "document" | "mention" | "semantic";
  filters: import("@/lib/search").ParsedSearch["filters"];
  topicLabels: Record<string, string>;
  entityLabels: Record<string, string>;
  semanticDisabled: boolean;
  manifest: import("@/lib/api-types").CorpusManifest;
}) {
  const hasFilters = hasSelectedFilters(filters);
  const trimmedQuery = q.trim();
  const suggestions = buildEmptySuggestions({
    q: trimmedQuery,
    mode,
    filters,
    topicLabels,
    entityLabels,
    semanticDisabled,
  });

  return (
    <section
      aria-label="No search results"
      className={styles.emptyPanel}
    >
      <div style={{ minWidth: 0 }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          No matches
        </div>
        <h2
          style={{
            fontSize: "clamp(1.45rem, 1.2rem + 0.8vw, 2rem)",
            letterSpacing: 0,
            marginBottom: 10,
          }}
        >
          {trimmedQuery
            ? mode === "mention" || mode === "semantic"
              ? "No OCR mentions matched this search."
              : "No records matched this search."
            : "Start with a name, agency, phrase, or NAID."}
        </h2>
        <p
          className="muted"
          style={{
            maxWidth: "62ch",
            fontSize: "0.95rem",
            lineHeight: 1.6,
          }}
        >
          {searchEmptyBody({
            hasQuery: Boolean(trimmedQuery),
            mode,
            manifest,
          })}
        </p>

        {hasFilters && (
          <Link
            prefetch={false}
            href={buildSearchUrl(trimmedQuery, mode, {
              ...emptyFilters(),
              phrase: filters.phrase,
              sort: filters.sort,
            })}
            style={{
              display: "inline-flex",
              marginTop: 16,
              fontSize: "0.9rem",
              fontWeight: 600,
            }}
          >
            Clear filters
          </Link>
        )}
      </div>

      <aside
        aria-label="Suggested searches"
        className={styles.emptyAside}
      >
        <div className="eyebrow" style={{ marginBottom: 12 }}>
          Try next
        </div>
        <div className={styles.suggestionList}>
          {suggestions.map((item) => (
            <Link
              prefetch={false}
              key={`${item.label}-${item.href}`}
              href={item.href}
              className={styles.suggestionCard}
            >
              <span style={{ minWidth: 0 }}>
                <span className={styles.suggestionTitle}>
                  {item.label}
                </span>
                <span
                  className="muted"
                  style={{
                    display: "block",
                    marginTop: 2,
                    fontSize: "0.78rem",
                    lineHeight: 1.35,
                  }}
                >
                  {item.detail}
                </span>
              </span>
              <ArrowRightIcon />
            </Link>
          ))}
        </div>
      </aside>
    </section>
  );
}

function buildEmptySuggestions({
  q,
  mode,
  filters,
  topicLabels,
  entityLabels,
  semanticDisabled,
}: {
  q: string;
  mode: "document" | "mention" | "semantic";
  filters: import("@/lib/search").ParsedSearch["filters"];
  topicLabels: Record<string, string>;
  entityLabels: Record<string, string>;
  semanticDisabled: boolean;
}) {
  const fallbackQuery = q || "Oswald";
  const queryWithoutPunctuation = fallbackQuery
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const selectedTopic = filters.topic[0];
  const selectedEntity = filters.entity[0];

  return [
    semanticDisabled
      ? {
          label: "Use document search",
          detail: "Semantic search is paused while cost controls are active.",
          href: buildSearchUrl(fallbackQuery, "document", filters),
        }
      : {
          label: mode === "semantic" ? "Use document search" : "Try semantic search",
          detail:
            mode === "semantic"
              ? "Look for exact title and description matches."
              : "Search related passages in the OCR subset, even without exact words.",
          href: buildSearchUrl(
            fallbackQuery,
            mode === "semantic" ? "document" : "semantic",
            filters,
          ),
        },
    {
      label: "Search mentions",
      detail: "Search the ABBYY OCR subset for passages and entity hits.",
      href: buildSearchUrl(fallbackQuery, "mention", filters),
    },
    {
      label: "Search official media",
      detail: "Check rights-aware JFK Library media records.",
      href: buildSearchUrl(fallbackQuery, "document", filters, 1, "media"),
    },
    {
      label: "Broaden the query",
      detail: queryWithoutPunctuation
        ? `Search for ${queryWithoutPunctuation}.`
        : "Remove punctuation and quote marks.",
      href: buildSearchUrl(queryWithoutPunctuation || fallbackQuery, "document"),
    },
    selectedTopic
      ? {
          label: `Open ${topicLabels[selectedTopic] ?? "topic dossier"}`,
          detail: "Browse the topic lane instead of searching inside it.",
          href: `/topic/${encodeURIComponent(selectedTopic)}`,
        }
      : {
          label: "Browse topic dossiers",
          detail: "Use curated lanes for agencies, investigations, and evidence.",
          href: "/topics",
        },
    selectedEntity
      ? {
          label: `Open ${Object.hasOwn(entityLabels, selectedEntity) ? entityLabels[selectedEntity] : "entity dossier"}`,
          detail: "Review records connected to the selected entity.",
          href: `/entity/${encodeURIComponent(selectedEntity)}`,
        }
      : {
          label: "Browse entities",
          detail: "Start from people, organizations, places, and concepts.",
          href: "/entities",
        },
  ].slice(0, 5);
}

function hasSelectedFilters(filters: import("@/lib/search").ParsedSearch["filters"]) {
  return (
    filters.agency.length > 0 ||
    filters.entity.length > 0 ||
    filters.topic.length > 0 ||
    filters.releaseSet.length > 0 ||
    filters.documentType.length > 0 ||
    filters.confidence.length > 0 ||
    filters.yearFrom !== null ||
    filters.yearTo !== null
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M3 8h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m8.75 4.25 3.75 3.75-3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
