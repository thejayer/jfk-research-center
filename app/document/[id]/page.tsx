import { hasVisibleReleases } from "@/lib/release-visibility";
import { recordIdentifier } from "@/lib/record-identifier";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchCaseTimeline, fetchDocument, fetchMediaIndex } from "@/lib/api-client";
import { displayDocumentTitle, parseChunkParam } from "@/lib/document-reader";
import { DocumentHeader } from "@/components/documents/document-header";
import { MetadataPanel } from "@/components/documents/metadata-panel";
import { OcrPanel } from "@/components/documents/ocr-panel";
import { SourceLinks } from "@/components/documents/source-links";
import { ReleaseHistory } from "@/components/documents/release-history";
import { DocumentReadingGuide } from "@/components/documents/document-reading-guide";
import { DocumentAskPanel } from "@/components/documents/document-ask-panel";
import { DocumentLoginPreviewNotice } from "@/components/documents/document-login-preview";
import { DocumentResearchContext } from "@/components/documents/document-research-context";
import { DocumentTimelineBridge } from "@/components/documents/document-timeline-bridge";
import { RelatedEntities } from "@/components/entities/related-entities";
import { EntityDocumentList } from "@/components/entities/entity-document-list";
import { SectionHeading } from "@/components/ui/section-heading";
import { ReadingOptions } from "@/components/documents/reading-options";
import { ResearchHistoryTracker } from "@/components/research/research-history-tracker";
import { RelatedMediaPanel } from "@/components/media/related-media-panel";
import { DocumentReaderProvider } from "@/components/documents/document-reader-state";
import { buildDocumentReadingGuide } from "@/lib/document-reading-guide";
import type { SavedResearchInput } from "@/lib/saved-research";
import { findTimelineEventsForDocument } from "@/lib/timeline-source-bridge";
import { findRelatedMediaAssets } from "@/lib/media-assets";
import { ArchiveNotFound } from "@/components/layout/archive-not-found";
import {
  applyHtmlNotFoundResponse,
  applyHtmlPageCacheControl,
} from "@/lib/html-cache-control-apply";
import { decideDocumentHtmlCache } from "@/lib/html-cache-control";
import {
  readLoginDocumentAccess,
  type LoginDocumentAccess,
} from "@/lib/login-access";
import { isLoginGateEnabled } from "@/lib/login-flag";
import { documentChunkForPreview, toDocumentPreview } from "@/lib/login-gate";
import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbListJsonLd,
  documentJsonLd,
  documentSeoMetadata,
  notFoundMetadata,
} from "@/lib/seo";
import styles from "@/components/documents/document-reader.module.css";

// Public archival HTML. CDN may reuse the page for an hour; recrawls can
// keep a stale copy for a day. Shared caching is required so crawler
// recrawls do not re-origin every request. Cookie/auth routes stay uncached.
//
// No loading.tsx: a streaming shell would flush HTTP 200 / no-store before
// fetchDocument finishes, so notFound() and the public Cache-Control header
// could not be applied.
export const revalidate = 3600;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const access = await documentAccessForRequest();
  const data = await fetchDocument(
    id,
    documentChunkForPreview(
      access,
      parseChunkParam(resolvedSearchParams.chunk),
    ),
  );
  if (!data) return notFoundMetadata();
  return documentSeoMetadata(
    access === "preview" ? toDocumentPreview(data).document : data.document,
  );
}

export default async function DocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const resolvedSearchParams = await searchParams;
  const access = await documentAccessForRequest();
  const preview = access === "preview";
  const requestedChunk = documentChunkForPreview(
    access,
    parseChunkParam(resolvedSearchParams.chunk),
  );
  const [documentResult, timelineResult, mediaResult] = await Promise.allSettled([
    fetchDocument(id, requestedChunk),
    fetchCaseTimeline(),
    fetchMediaIndex(),
  ]);
  const cache = decideDocumentHtmlCache({
    fetchStatus: documentResult.status,
    document:
      documentResult.status === "fulfilled" ? documentResult.value : null,
  });
  if (documentResult.status === "rejected") {
    applyHtmlPageCacheControl("error");
    throw documentResult.reason;
  }
  const raw = documentResult.value;
  const data = raw && preview ? toDocumentPreview(raw) : raw;
  const timeline = timelineResult.status === "fulfilled" ? timelineResult.value : null;
  const media = mediaResult.status === "fulfilled" ? mediaResult.value : null;
  if (!data) {
    if (!applyHtmlNotFoundResponse()) notFound();
    return <ArchiveNotFound />;
  }
  // Flag on: session-varying HTML must not be publicly cached. Flag off:
  // keep the existing complete/public ISR header (do not call headers()).
  applyHtmlPageCacheControl(access === "off" ? cache.kind : "error");
  const timelineEvents = timeline
    ? findTimelineEventsForDocument(timeline.events, data.document)
    : [];
  const returnHref = parseReturnHref(resolvedSearchParams.from);
  const releaseHistory = data.document.releaseHistory ?? [];
  const hasReleaseHistory = hasVisibleReleases(releaseHistory);
  const hasRelatedEntities = data.relatedEntities.length > 0;
  const hasRelatedDocuments = data.relatedDocuments.length > 0;
  const researchItem: SavedResearchInput = {
    type: "document",
    sourceId: data.document.id,
    title: displayDocumentTitle(data.document),
    href: data.document.href,
    context: recordIdentifier(data.document.naid),
  };
  const readingGuide = buildDocumentReadingGuide({
    mentions: data.mentions,
    topics: data.relatedTopics,
    entities: data.relatedEntities,
    timelineEvents,
    relatedDocuments: data.relatedDocuments,
  });
  const relatedMedia = media
    ? findRelatedMediaAssets(media.assets, {
        entities: data.relatedEntities.map((entity) => entity.slug),
        topics: data.relatedTopics.map((topic) => topic.slug),
        limit: 4,
      })
    : [];

  return (
    <div className={`container ${styles.page}`}>
      <JsonLd
        data={[
          breadcrumbListJsonLd([
            { name: "Home", path: "/" },
            { name: displayDocumentTitle(data.document), path: data.document.href },
          ]),
          documentJsonLd(data.document),
        ]}
      />
      <ResearchHistoryTracker
        item={researchItem}
      />
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        {returnHref ? (
          <Link href={returnHref} prefetch={false}>
            Back to results
          </Link>
        ) : (
          <Link prefetch={false} href="/">Home</Link>
        )}
        <span aria-hidden="true">/</span>
        <Link prefetch={false} href="/search">Records</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className={styles.breadcrumbCurrent}>
          {recordIdentifier(data.document.naid)}
        </span>
      </nav>

      <DocumentHeader doc={data.document} />

      <nav aria-label="On this record" className={styles.recordNav}>
        <a href="#reader">{data.document.hasOcr ? "Transcript" : "Text availability"}</a>
        <a href="#source">Sources</a>
        <a href="#metadata">Metadata</a>
        {hasReleaseHistory && <a href="#release-history">Release history</a>}
        <a href="#research-context">Related research</a>
      </nav>

      {hasReleaseHistory && (
        <div className={styles.supportStack}>
          <ReleaseHistory entries={releaseHistory} />
        </div>
      )}

      <DocumentReaderProvider
        key={`${data.document.id}:${data.document.ocrPages?.[0]?.chunkOrder ?? "preview"}`}
        initialPage={data.document.ocrPages?.[0] ?? null}
        record={{ id: data.document.id, title: data.document.title }}
        entities={data.relatedEntities}
      >
      <div className={styles.workspaceGrid}>
        <div className={styles.readerStack}>
          {preview ? (
            <DocumentLoginPreviewNotice documentId={data.document.id} />
          ) : null}
          <ReadingOptions hasText={Boolean(data.document.ocrPages?.length || data.document.ocrExcerpt || data.mentions.some(m => m.source === "ocr"))}>
            <OcrPanel doc={data.document} mentions={data.mentions} />
          </ReadingOptions>
        </div>

        <aside className={styles.readerAside}>
          <div id="source">
            <SourceLinks doc={data.document} />
          </div>
          <div id="metadata">
            <MetadataPanel doc={data.document} />
          </div>
          <DocumentReadingGuide guide={readingGuide} />
        </aside>
      </div>

      <div
        id="research-context"
        className={styles.secondaryStack}
        role="region"
        aria-label="Research beyond this record"
      >
        <div className={styles.secondaryIntro}>
          <div className="eyebrow">Research beyond this record</div>
          <p className="muted">
            Explore related people, events, and documents. Check each connection against its source.
          </p>
        </div>

        {preview ? null : (
          <DocumentAskPanel doc={data.document} mentions={data.mentions} />
        )}

        <DocumentResearchContext
          doc={data.document}
          topics={data.relatedTopics}
          entities={data.relatedEntities}
          mentions={data.mentions}
          relatedDocuments={data.relatedDocuments}
        />

        <DocumentTimelineBridge doc={data.document} events={timelineEvents} />

        <RelatedMediaPanel
          assets={relatedMedia}
          title="Official media tied to this record"
          description="JFK Library media records connected through the same topic or entity relationships as this document."
        />

        {hasRelatedEntities && (
          <section id="related-entities" aria-label="Related entities">
            <SectionHeading
              eyebrow="Entities"
              title="Mentioned in this record"
            />
            <RelatedEntities entities={data.relatedEntities} />
          </section>
        )}

        {hasRelatedDocuments && (
          <section id="related-records" aria-label="Related documents">
            <SectionHeading
              eyebrow="Related records"
              title="Appear in the same topics or entities"
            />
            <EntityDocumentList documents={data.relatedDocuments} />
          </section>
        )}
      </div>
      </DocumentReaderProvider>
    </div>
  );
}

async function documentAccessForRequest(): Promise<LoginDocumentAccess> {
  // Do not call headers() while the flag is off: that would opt the
  // archival document page out of ISR.
  if (!isLoginGateEnabled()) return "off";
  return readLoginDocumentAccess(await headers());
}

function parseReturnHref(
  from: string | string[] | undefined,
): string | null {
  const value = Array.isArray(from) ? from[0] : from;
  // Navigation-safety guard: only canonical internal search paths can
  // become document-page return links.
  if (!value || !/^\/search(?:[?#]|$)/.test(value)) return null;
  if (value.startsWith("//") || value.includes("://")) return null;
  return value;
}
