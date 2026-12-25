import type { Metadata } from "next";
import Link from "next/link";
import { fetchTensionMapTopics } from "@/lib/api-client";
import {
  buildTensionMap,
  filterAndPaginateTensions,
} from "@/lib/tension-map";
import type { TensionMapThread } from "@/lib/tension-map";
import type { OpenQuestionStatus } from "@/lib/api-types";
import { formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  tensionAnchorId,
  tensionLabel,
} from "@/components/open-questions/tension-labels";
import { SourceReliabilityBadge } from "@/components/research/source-reliability-badge";
import { ResearchHistoryTracker } from "@/components/research/research-history-tracker";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  path: "/tensions",
  title: "Tension Map",
  description:
    "A neutral map of contradictions, timing issues, record gaps, and unresolved research leads in the JFK Research Center archive.",
});

export const dynamic = "force-dynamic";

const statusLabel = {
  open: "Open",
  partially_resolved: "Partial",
  resolved: "Resolved",
} as const;

type TensionsSearchParams = Record<string, string | string[] | undefined>;

function oneParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function buildTensionsHref(next: {
  type?: string | null;
  status?: OpenQuestionStatus | null;
  q?: string | null;
  page?: number | null;
}): string {
  const sp = new URLSearchParams();
  if (next.type) sp.set("type", next.type);
  if (next.status) sp.set("status", next.status);
  if (next.q?.trim()) sp.set("q", next.q.trim());
  if (next.page && next.page > 1) sp.set("page", String(next.page));
  const qs = sp.toString();
  return qs ? `/tensions?${qs}` : "/tensions";
}

export default async function TensionMapPage({
  searchParams,
}: {
  searchParams?: Promise<TensionsSearchParams>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const rawType = oneParam(resolvedParams.type) || null;
  const rawStatus = oneParam(resolvedParams.status);
  const parsedStatus: OpenQuestionStatus | null =
    rawStatus === "open" ||
    rawStatus === "partially_resolved" ||
    rawStatus === "resolved"
      ? rawStatus
      : null;
  const rawQuery = oneParam(resolvedParams.q);
  const rawPage = Number(oneParam(resolvedParams.page));

  const topics = await fetchTensionMapTopics();
  const groups = buildTensionMap(topics);
  const paged = filterAndPaginateTensions(groups, {
    type: rawType,
    status: parsedStatus,
    query: rawQuery,
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1,
  });
  const totalThreads = groups.reduce((sum, group) => sum + group.threadCount, 0);
  const totalDocuments = new Set(
    groups.flatMap((group) =>
      group.threads.flatMap((thread) => thread.supportingDocIds),
    ),
  ).size;
  const openThreads = groups.reduce(
    (sum, group) => sum + group.statusCounts.open,
    0,
  );
  const hasFilters = Boolean(paged.activeType || paged.activeStatus || paged.query);

  return (
    <div className="container" style={{ paddingTop: 20, paddingBottom: 96 }}>
      <ResearchHistoryTracker
        item={{
          type: "question",
          sourceId: "tension-map",
          title: "Tension map",
          href: "/tensions",
          context: `${formatNumber(totalThreads)} unresolved research threads`,
        }}
      />

      <nav
        aria-label="Breadcrumb"
        style={{
          color: "var(--text-muted)",
          fontSize: "0.85rem",
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <Link prefetch={false} href="/" style={{ color: "var(--text-muted)" }}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" style={{ color: "var(--text)" }}>Tension Map</span>
      </nav>

      <header
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
          gap: 28,
          alignItems: "start",
          paddingTop: 42,
          paddingBottom: 38,
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ maxWidth: "72ch" }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            Research leads
          </div>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              letterSpacing: 0,
              fontWeight: 500,
              marginBottom: 16,
            }}
          >
            Contradiction and Tension Map
          </h1>
          <p
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(1.05rem, 0.9rem + 0.4vw, 1.22rem)",
              lineHeight: 1.5,
              color: "var(--text)",
              marginBottom: 16,
            }}
          >
            A scan-first map of where the indexed record is unsettled:
            contradictions, timing oddities, unexplained references, redaction
            patterns, and gaps that still require source review.
          </p>
          <p
            className="muted"
            style={{ fontSize: "0.95rem", lineHeight: 1.65, margin: 0 }}
          >
            These entries are drawn from the open-questions layer and remain
            research leads. They are not findings, and each item points back to
            supporting records before it asks readers to infer anything.
          </p>
          <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <LinkButton href="/open-questions" variant="secondary" size="sm">
              Open questions
            </LinkButton>
            <LinkButton href="/established-facts" variant="secondary" size="sm">
              Established facts
            </LinkButton>
          </div>
        </div>

        <aside
          aria-label="Tension map profile"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            background: "var(--surface)",
            padding: 18,
            display: "grid",
            gap: 14,
          }}
        >
          <div className="eyebrow" style={{ color: "var(--text-muted)" }}>
            Map profile
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 8,
            }}
          >
            <Metric label="Types" value={groups.length} />
            <Metric label="Threads" value={totalThreads} />
            <Metric label="Docs" value={totalDocuments} />
          </div>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            {formatNumber(openThreads)} threads remain open. Resolved or partial
            entries stay visible so the trail of interpretation is auditable.
          </p>
        </aside>
      </header>

      {groups.length > 0 ? (
        <>
          <nav
            aria-label="Filter by tension type"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
              gap: 10,
              marginTop: 26,
            }}
          >
            {groups.map((group) => {
              const isActive = paged.activeType === group.tensionType;
              return (
                <Link
                  prefetch={false}
                  key={group.tensionType}
                  href={buildTensionsHref({
                    type: isActive ? null : group.tensionType,
                    status: paged.activeStatus,
                    q: paged.query,
                    page: 1,
                  })}
                  aria-current={isActive ? "true" : undefined}
                  style={{
                    border: `1px solid ${isActive ? "var(--accent)" : "var(--border)"}`,
                    borderRadius: 8,
                    background: isActive ? "var(--accent-soft)" : "var(--surface)",
                    color: "var(--text)",
                    textDecoration: "none",
                    padding: "12px 14px",
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: "0.9rem", fontWeight: isActive ? 600 : 400 }}>
                    {tensionLabel(group.tensionType)}
                  </span>
                  <span className="muted num" style={{ fontSize: "0.78rem" }}>
                    {formatNumber(group.threadCount)} threads /{" "}
                    {formatNumber(group.documentCount)} sources
                  </span>
                </Link>
              );
            })}
          </nav>

          <section
            aria-label="Tension filters"
            style={{
              marginTop: 24,
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              background: "var(--surface)",
              padding: 16,
              display: "grid",
              gap: 14,
            }}
          >
            <form
              method="GET"
              action="/tensions"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "center",
              }}
            >
              {paged.activeType && (
                <input type="hidden" name="type" value={paged.activeType} />
              )}
              {paged.activeStatus && (
                <input type="hidden" name="status" value={paged.activeStatus} />
              )}
              <label htmlFor="tensions-q" className="sr-only">
                Search tension threads
              </label>
              <input
                key={paged.query}
                id="tensions-q"
                type="search"
                name="q"
                defaultValue={paged.query}
                placeholder="Filter by keyword, topic, or record ID..."
                style={{
                  flex: "1 1 240px",
                  minWidth: 0,
                  minHeight: 40,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid var(--border-strong)",
                  background: "var(--bg)",
                  color: "var(--text)",
                  font: "inherit",
                  fontSize: "0.92rem",
                }}
              />
              <button
                type="submit"
                style={{
                  minHeight: 40,
                  padding: "8px 16px",
                  borderRadius: 6,
                  border: "1px solid var(--accent)",
                  background: "var(--accent)",
                  color: "var(--surface)",
                  font: "inherit",
                  fontSize: "0.9rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Filter
              </button>
              {hasFilters && (
                <LinkButton href="/tensions" variant="secondary" size="sm">
                  Clear filters
                </LinkButton>
              )}
            </form>

            <div
              role="group"
              aria-label="Filter by thread status"
              style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}
            >
              <span className="muted" style={{ fontSize: "0.78rem", marginRight: 4 }}>
                Status:
              </span>
              {([
                [null, "All"],
                ["open", "Open"],
                ["partially_resolved", "Partial"],
                ["resolved", "Resolved"],
              ] as const).map(([value, label]) => {
                const active = paged.activeStatus === value;
                return (
                  <Link
                    prefetch={false}
                    key={label}
                    href={buildTensionsHref({
                      type: paged.activeType,
                      status: value,
                      q: paged.query,
                      page: 1,
                    })}
                    aria-current={active ? "true" : undefined}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      minHeight: 34,
                      padding: "4px 12px",
                      borderRadius: 999,
                      fontSize: "0.82rem",
                      textDecoration: "none",
                      border: `1px solid ${active ? "var(--text)" : "var(--border)"}`,
                      background: active ? "var(--text)" : "var(--bg)",
                      color: active ? "var(--bg)" : "var(--text)",
                    }}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label="Mapped tensions" style={{ marginTop: 34 }}>
            <SectionHeading
              eyebrow={paged.activeType ? tensionLabel(paged.activeType) : "Mapped tensions"}
              title={
                paged.total === 0
                  ? "No matching threads"
                  : `Showing ${formatNumber(paged.startIndex)}–${formatNumber(paged.endIndex)} of ${formatNumber(paged.total)} threads`
              }
              description={
                hasFilters
                  ? "Filtered results across open-question research leads. Each card links back to supporting records."
                  : "Browse paginated research leads across tension types. Use the type cards or keyword filter to narrow the list."
              }
            />
            {paged.items.length > 0 ? (
              <>
                <div
                  data-tensions-list="true"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
                    gap: 14,
                  }}
                >
                  {paged.items.map((thread) => (
                    <TensionThreadCard key={thread.id} thread={thread} />
                  ))}
                </div>
                {paged.pageCount > 1 && (
                  <nav
                    aria-label="Pagination"
                    style={{
                      marginTop: 28,
                      paddingTop: 18,
                      borderTop: "1px solid var(--border)",
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <div className="muted num" style={{ fontSize: "0.86rem" }}>
                      Page {formatNumber(paged.page)} of {formatNumber(paged.pageCount)}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {paged.page > 1 ? (
                        <LinkButton
                          href={buildTensionsHref({
                            type: paged.activeType,
                            status: paged.activeStatus,
                            q: paged.query,
                            page: paged.page - 1,
                          })}
                          variant="secondary"
                          size="sm"
                        >
                          Previous
                        </LinkButton>
                      ) : (
                        <button
                          type="button"
                          disabled
                          style={{
                            padding: "6px 12px",
                            border: "1px solid var(--border)",
                            borderRadius: 6,
                            background: "var(--surface)",
                            color: "var(--text-muted)",
                            font: "inherit",
                            fontSize: "0.85rem",
                            cursor: "not-allowed",
                          }}
                        >
                          Previous
                        </button>
                      )}
                      {paged.page < paged.pageCount ? (
                        <LinkButton
                          href={buildTensionsHref({
                            type: paged.activeType,
                            status: paged.activeStatus,
                            q: paged.query,
                            page: paged.page + 1,
                          })}
                          variant="secondary"
                          size="sm"
                        >
                          Next
                        </LinkButton>
                      ) : (
                        <button
                          type="button"
                          disabled
                          style={{
                            padding: "6px 12px",
                            border: "1px solid var(--border)",
                            borderRadius: 6,
                            background: "var(--surface)",
                            color: "var(--text-muted)",
                            font: "inherit",
                            fontSize: "0.85rem",
                            cursor: "not-allowed",
                          }}
                        >
                          Next
                        </button>
                      )}
                    </div>
                  </nav>
                )}
              </>
            ) : (
              <div
                style={{
                  border: "1px dashed var(--border-strong)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--surface)",
                  padding: 24,
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                }}
              >
                No threads match the active filters. Clear filters to view all{" "}
                {formatNumber(totalThreads)} tension threads.
              </div>
            )}
          </section>
        </>
      ) : (
        <section
          aria-label="No tensions available"
          style={{
            marginTop: 42,
            border: "1px dashed var(--border-strong)",
            borderRadius: "var(--radius-md)",
            background: "var(--surface)",
            padding: 24,
            color: "var(--text-muted)",
            lineHeight: 1.6,
          }}
        >
          No open-question threads are available in this index snapshot yet.
        </section>
      )}
    </div>
  );
}

function TensionThreadCard({ thread }: { thread: TensionMapThread }) {
  return (
    <article
      style={{
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        background: "var(--surface)",
        padding: 18,
        display: "grid",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "start",
          gap: 12,
        }}
      >
        <Link
          prefetch={false}
          href={`${thread.topicHref}#${tensionAnchorId(thread.tensionType)}`}
          style={{
            color: "var(--text-muted)",
            textDecoration: "none",
            fontSize: "0.78rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          {thread.topicTitle}
        </Link>
        <StatusBadge status={thread.status} />
      </div>
      <h3
        style={{
          fontFamily: "var(--font-serif)",
          letterSpacing: 0,
          fontSize: "1.06rem",
          lineHeight: 1.35,
          fontWeight: 500,
          margin: 0,
        }}
      >
        {thread.question}
      </h3>
      {thread.summary && (
        <p
          className="muted"
          style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.55 }}
        >
          {thread.summary}
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <SourceReliabilityBadge kind="research_lead" />
        {thread.supportingDocIds.length > 0 ? (
          thread.supportingDocIds.map((id) => (
            <Link
              prefetch={false}
              key={id}
              href={`/document/${encodeURIComponent(id)}`}
              style={{
                padding: "4px 8px",
                fontSize: "0.72rem",
                letterSpacing: "0.02em",
                color: "var(--text-muted)",
                border: "1px solid var(--border-strong)",
                borderRadius: 999,
                textDecoration: "none",
                background: "var(--bg)",
              }}
              title={`Open supporting document ${id}`}
            >
              {id}
            </Link>
          ))
        ) : (
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            No supporting document ids attached
          </span>
        )}
      </div>
    </article>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: "10px 8px",
        textAlign: "center",
      }}
    >
      <div className="num" style={{ fontSize: "1.18rem" }}>
        {formatNumber(value)}
      </div>
      <div
        className="muted"
        style={{
          fontSize: "0.62rem",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          marginTop: 2,
        }}
      >
        {label}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: TensionMapThread["status"] }) {
  const tone =
    status === "open" ? "low" : status === "partially_resolved" ? "medium" : "high";
  return (
    <Badge tone={tone} size="sm">
      {statusLabel[status]}
    </Badge>
  );
}

