import { ProfileRecords } from "@/components/research/profile-records";
import styles from "@/components/research/profile.module.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { TopicDetail } from "@/lib/api-types";
import { fetchMediaIndex, fetchTopic } from "@/lib/api-client";
import { TopicHero } from "@/components/topics/topic-hero";
import { TopicEvidenceTrail } from "@/components/topics/topic-evidence-trail";
import { TopicBody } from "@/components/topics/topic-body";
import { ReleaseAddendum } from "@/components/topics/release-addendum";
import { RelatedEntities } from "@/components/entities/related-entities";
import { MentionSnippet } from "@/components/search/mention-snippet";
import { SectionHeading } from "@/components/ui/section-heading";
import { LinkButton } from "@/components/ui/button";
import { ReportErrorLink } from "@/components/corrections/report-error-link";
import layout from "@/components/ui/two-column.module.css";
import { ResearchHistoryTracker } from "@/components/research/research-history-tracker";
import { RelatedMediaPanel } from "@/components/media/related-media-panel";
import { findRelatedMediaAssets } from "@/lib/media-assets";
import { ArchiveNotFound } from "@/components/layout/archive-not-found";
import {
  applyHtmlNotFoundResponse,
  applyHtmlPageCacheControl,
} from "@/lib/html-cache-control-apply";
import { decideTopicHtmlCache } from "@/lib/html-cache-control";
import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbListJsonLd,
  notFoundMetadata,
  publicPageMetadata,
} from "@/lib/seo";
import { getJfkDossier } from "@/lib/jfk-stories";
import { DossierReader } from "@/components/stories/dossier-reader";
import { Badge } from "@/components/ui/badge";

// Public archival HTML. CDN may reuse the page for an hour; recrawls can
// keep a stale copy for a day. Shared caching is required so crawler
// recrawls do not re-origin every request.
//
// No loading.tsx: a streaming shell would flush HTTP 200 / no-store before
// fetchTopic finishes, so notFound() and the public Cache-Control header
// could not be applied.
export const revalidate = 3600;

function hasTopicBody(topic: TopicDetail): boolean {
  return Boolean(topic.aiSummary || topic.aiArticle || topic.description);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "physical-evidence") {
    return publicPageMetadata({
      path: "/evidence",
      title: "Physical Evidence",
      description:
        "Curated catalog of physical evidence in the JFK assassination case; see /evidence.",
    });
  }
  const data = await fetchTopic(slug);
  if (data) {
    return publicPageMetadata({
      path: data.topic.href,
      title: data.topic.title,
      description: data.topic.summary,
    });
  }
  const dossier = getJfkDossier(slug);
  if (dossier) {
    return publicPageMetadata({
      path: `/topic/${encodeURIComponent(dossier.slug)}`,
      title: dossier.title,
      description: dossier.summary,
    });
  }
  return notFoundMetadata();
}

export default async function TopicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "physical-evidence") redirect("/evidence");

  const dataMode =
    process.env.JFK_DATA_SOURCE?.toLowerCase() === "mock"
      ? "mock"
      : "warehouse";

  let data: Awaited<ReturnType<typeof fetchTopic>>;
  try {
    data = await fetchTopic(slug);
  } catch (error) {
    applyHtmlPageCacheControl("error");
    throw error;
  }
  const dossier = getJfkDossier(slug);
  if (!data) {
    if (dossier) {
      applyHtmlPageCacheControl("complete");
      const dossierHref = `/topic/${encodeURIComponent(dossier.slug)}`;
      return (
        <div className={`container ${styles.dossier}`} style={{ paddingBottom: 96 }}>
          <JsonLd
            data={breadcrumbListJsonLd([
              { name: "Home", path: "/" },
              { name: "Topics", path: "/topics" },
              { name: dossier.title, path: dossierHref },
            ])}
          />
          <ResearchHistoryTracker
            item={{
              type: "topic",
              sourceId: dossier.slug,
              title: dossier.title,
              href: dossierHref,
              context: `${dossier.chapters.length} dossier chapters`,
            }}
          />
          <nav
            aria-label="Breadcrumb"
            style={{
              paddingTop: 20,
              color: "var(--text-muted)",
              fontSize: "0.85rem",
            }}
          >
            <Link prefetch={false} href="/" style={{ color: "var(--text-muted)" }}>
              Home
            </Link>
            <span aria-hidden="true" style={{ margin: "0 6px" }}>
              /
            </span>
            <Link prefetch={false} href="/topics" style={{ color: "var(--text-muted)" }}>
              Topics
            </Link>
            <span aria-hidden="true" style={{ margin: "0 6px" }}>
              /
            </span>
            <span aria-current="page" style={{ color: "var(--text)" }}>
              {dossier.title}
            </span>
          </nav>

          <header
            style={{
              paddingTop: 30,
              paddingBottom: 24,
              borderBottom: "1px solid var(--border)",
              display: "grid",
              gap: 12,
              maxWidth: "74ch",
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span className="eyebrow">{dossier.eyebrow}</span>
              <Badge tone="neutral" size="sm">
                {dossier.group}
              </Badge>
              <Badge tone="accent" size="sm">
                Curated dossier · Zero live queries
              </Badge>
            </div>
            <h1
              style={{
                fontFamily: "var(--font-serif)",
                fontWeight: 500,
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              {dossier.title}
            </h1>
            <p className="muted" style={{ fontSize: "1rem", lineHeight: 1.6, margin: 0 }}>
              {dossier.summary}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <LinkButton
                href={`/search?q=${encodeURIComponent(dossier.title)}&mode=document`}
                variant="secondary"
                size="sm"
              >
                Search related records
              </LinkButton>
              {dossier.featuredStorySlug && (
                <LinkButton
                  href={`/stories/${encodeURIComponent(dossier.featuredStorySlug)}`}
                  variant="primary"
                  size="sm"
                >
                  Open guided walkthrough →
                </LinkButton>
              )}
            </div>
          </header>

          <DossierReader dossier={dossier} dataMode={dataMode} />

          {dossier.relatedTopicSlugs.length > 0 && (
            <section aria-label="Related topic dossiers" style={{ marginTop: 40 }}>
              <SectionHeading
                eyebrow="Keep reading"
                title="Related dossiers"
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {dossier.relatedTopicSlugs.map((relSlug) => (
                  <Link
                    key={relSlug}
                    prefetch={false}
                    href={`/topic/${encodeURIComponent(relSlug)}`}
                    className="cite-chip"
                  >
                    {relSlug}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {dossier.relatedEntitySlugs.length > 0 && (
            <section aria-label="Related entities" style={{ marginTop: 28 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Connected entities
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {dossier.relatedEntitySlugs.map((entSlug) => (
                  <Link
                    key={entSlug}
                    prefetch={false}
                    href={`/entity/${encodeURIComponent(entSlug)}`}
                    style={{
                      padding: "4px 10px",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "var(--radius-sm)",
                      color: "var(--text)",
                      textDecoration: "none",
                      fontSize: "0.82rem",
                      background: "var(--surface)",
                    }}
                  >
                    {entSlug}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div style={{ marginTop: 28, textAlign: "right" }}>
            <ReportErrorLink surface="topic_summary" targetId={dossier.slug} />
          </div>
        </div>
      );
    }
    if (!applyHtmlNotFoundResponse()) notFound();
    return <ArchiveNotFound />;
  }
  const media = await fetchMediaIndex().catch(() => null);
  const cache = decideTopicHtmlCache({
    fetchStatus: "fulfilled",
    topic: data,
  });
  applyHtmlPageCacheControl(cache.kind);

  const topicSearchHref = `/search?topic=${encodeURIComponent(data.topic.slug)}`;
  const archiveSearchHref = `/search?q=${encodeURIComponent(data.topic.title)}&mode=document`;
  const relatedMedia = media
    ? findRelatedMediaAssets(media.assets, {
        topics: [data.topic.slug],
        entities: data.relatedEntities.map((entity) => entity.slug),
        limit: 4,
      })
    : [];

  return (
    <div className={`container ${styles.dossier}`} style={{ paddingBottom: 96 }}>
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Topics", path: "/topics" },
          { name: data.topic.title, path: data.topic.href },
        ])}
      />
      <ResearchHistoryTracker
        item={{
          type: "topic",
          sourceId: data.topic.slug,
          title: data.topic.title,
          href: data.topic.href,
          context: `${data.topic.documentCount.toLocaleString()} documents`,
        }}
      />
      <nav
        aria-label="Breadcrumb"
        style={{
          paddingTop: 20,
          color: "var(--text-muted)",
          fontSize: "0.85rem",
        }}
      >
        <Link prefetch={false} href="/" style={{ color: "var(--text-muted)" }}>
          Home
        </Link>
        <span aria-hidden="true" style={{ margin: "0 6px" }}>
          /
        </span>
        <Link prefetch={false} href="/topics" style={{ color: "var(--text-muted)" }}>
          Topics
        </Link>
        <span aria-hidden="true" style={{ margin: "0 6px" }}>
          /
        </span>
        <span aria-current="page" style={{ color: "var(--text)" }}>{data.topic.title}</span>
      </nav>

      <TopicHero
        topic={data.topic}
        searchHref={topicSearchHref}
        documentsHref={data.topDocuments.length ? "#documents" : archiveSearchHref}
        entityCount={data.relatedEntities.length}
        passageCount={data.mentionExcerpts.length}
      />

      <nav className={styles.jump} aria-label="On this topic">
        {data.topDocuments.length > 0 && <a href="#documents">Records ({data.topDocuments.length})</a>}
        {data.relatedEntities.length > 0 && <a href="#entities">People and organizations</a>}
        {(hasTopicBody(data.topic) || data.mentionExcerpts.length > 0) && <a href="#analysis">Analysis and evidence</a>}
      </nav>

      {data.topDocuments.length > 0 && (
        <section
          id="documents"
          aria-label="Top documents"
          style={{ marginTop: 30, scrollMarginTop: 84 }}
        >
          <SectionHeading
            eyebrow="Documents"
            title="Important records in this topic"
            description="These records appear in editorial order. Save individual records to your research tray."
          />
          <ProfileRecords documents={data.topDocuments} />
        </section>
      )}

      <TopicEvidenceTrail
        documents={data.topDocuments}
        mentions={data.mentionExcerpts}
        documentsHref={data.topDocuments.length ? "#documents" : archiveSearchHref}
      />

      <RelatedMediaPanel
        assets={relatedMedia}
        title={`Official media for ${data.topic.title}`}
        description="JFK Library media records connected by this topic or its strongest related entities."
      />

      {data.relatedEntities.length > 0 && (
        <section
          id="entities"
          aria-label="Related entities"
          style={{ marginTop: 44, scrollMarginTop: "calc(var(--header-height) + 20px)" }}
        >
          <SectionHeading
            eyebrow="Entities"
            title="People and organizations in this topic"
          />
          <RelatedEntities entities={data.relatedEntities} />
        </section>
      )}

      {(hasTopicBody(data.topic) || data.mentionExcerpts.length > 0) && (
        <section id="analysis" aria-label="Analysis and evidence" style={{ marginTop: 44 }}>
          <div className={layout.grid}>
            {hasTopicBody(data.topic) && (
              <div className={layout.main}>
                <SectionHeading
                  eyebrow="Analysis"
                  title="AI-generated reading"
                  description="A synthesized view of this topic, with inline citations to the underlying records."
                />
                <TopicBody
                  topic={data.topic}
                  documentRefs={dossier?.documentRefs}
                  dataMode={dataMode}
                />
                {data.releaseAddenda.map((addendum) => (
                  <ReleaseAddendum key={addendum.releaseSet} addendum={addendum} />
                ))}
              </div>
            )}
            {data.mentionExcerpts.length > 0 && (
              <aside className={layout.aside}>
                <SectionHeading
                  eyebrow="Evidence"
                  title="Relevant passages"
                  description="Short passages from OCR text and descriptions that characterize this topic."
                />
                <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                  {data.mentionExcerpts.map((mention) => (
                    <MentionSnippet key={mention.id} mention={mention} />
                  ))}
                </div>
              </aside>
            )}
          </div>
        </section>
      )}

      {dossier && <DossierReader dossier={dossier} dataMode={dataMode} />}

      <section
        style={{
          marginTop: 44,
          padding: "28px 30px",
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--border-strong)",
          background: "var(--surface)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ minWidth: 0, maxWidth: "60ch" }}>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.25rem",
              letterSpacing: 0,
              marginBottom: 6,
            }}
          >
            Search across the full archive
          </div>
          <p className="muted" style={{ fontSize: "0.92rem" }}>
            Drop the topic filter and search the entire collection by keyword.
            To stay scoped to {data.topic.title}, use the topic search at the
            top of this page.
          </p>
        </div>
        <LinkButton href={archiveSearchHref} variant="primary">
          Search across archive
          <ArrowRightIcon />
        </LinkButton>
      </section>

      <div style={{ marginTop: 28, textAlign: "right" }}>
        <ReportErrorLink surface="topic_summary" targetId={data.topic.slug} />
      </div>
    </div>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
