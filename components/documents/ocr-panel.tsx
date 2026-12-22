"use client";

import { useEffect } from "react";
import { useDocumentReaderState } from "./document-reader-state";
import type { DocumentDetail, MentionExcerpt } from "@/lib/api-types";
import { archivalPageCount, documentReaderHref, formatOcrReaderStatus, recoverCitationUrl } from "@/lib/document-reader";
import { formatNumber } from "@/lib/format";
import { HighlightedText } from "@/components/ui/highlighted-text";
import { ChunkActions } from "./chunk-actions";
import { OcrPageReader } from "./ocr-page-reader";
import { TrustStatusStrip } from "@/components/research/trust-status-strip";
import styles from "./document-reader.module.css";

export function OcrPanel({
  doc,
  mentions,
}: {
  doc: DocumentDetail;
  mentions: MentionExcerpt[];
}) {
  const reader = useDocumentReaderState();
  const firstOcrPage = doc.ocrPages?.[0];
  const report = doc.releaseHistory?.some((e) => e.releaseSet === "primary-source");

  const unavailable = doc.hasOcr && doc.ocrBodyUnavailable && !firstOcrPage;
  useEffect(() => {
    if (!unavailable) return;
    const recover = () => {
      document.documentElement.removeAttribute("data-ocr-deeplink");
      const target = recoverCitationUrl(new URL(window.location.href));
      if (target) window.location.replace(target);
    };
    recover();
    window.addEventListener("hashchange", recover);
    return () => window.removeEventListener("hashchange", recover);
  }, [unavailable, doc.id]);

  if (!doc.hasOcr) {
    return (
      <section
        className={`${styles.ocrPanel} ${styles.ocrEmpty}`}
        id="ocr-text"
        aria-labelledby="ocr-text-title"
      >
        <div className="eyebrow">Document transcript</div>
        <h2 id="ocr-text-title" className={styles.ocrTitle}>
          OCR / Extracted text
        </h2>
        <p className="muted" style={{ fontSize: "0.95rem", maxWidth: "56ch" }}>
          This record does not have OCR text available. It may be a
          photograph, still image, or unprocessed holding; consult the
          linked digital object for visual inspection. Machine text covers
          only a fraction of the indexed collection.
        </p>
      </section>
    );
  }

  // An excerpt carries no verified page or chunk. Keep it out of the interactive reader.
  if (!firstOcrPage && doc.ocrExcerpt) {
    return (
      <section className={styles.ocrPanel} id="ocr-text" aria-labelledby="ocr-text-title">
        <h2 id="ocr-text-title" className={styles.ocrTitle}>OCR excerpt</h2>
        <p className={styles.ocrFullPageText}>{doc.ocrExcerpt}</p>
      </section>
    );
  }

  const ocrMentions = reader?.pageMentions ?? mentions.filter(
    (mention) => mention.source === "ocr" && mention.chunkOrder != null,
  );
  const terms = Array.from(new Set(ocrMentions.flatMap((m) => m.matchedTerms)));
  const lastPageLabel = doc.ocrLastPageLabel ?? null;
  const pages = archivalPageCount({
    pageCount: doc.pageCount,
    lastPageLabel,
  });

  return (
    <section
      className={`${styles.ocrPanel} ocr-panel-section`}
      id="ocr-text"
      aria-labelledby="ocr-text-title"
    >
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){try{var h=location.hash;var q=location.search;if(/^#chunk--?\\d+$/.test(h)&&!/[?&]chunk=/.test(q)){document.documentElement.setAttribute("data-ocr-deeplink","1");}}catch(e){}})();`,
        }}
      />
      <div className={styles.ocrHeader}>
        <div>
          <div className="eyebrow">Document transcript</div>
          <h2 id="ocr-text-title" className={styles.ocrTitle}>
            {report ? "Report reader" : "OCR reader"}
          </h2>
          <div className="muted" style={{ fontSize: "0.84rem" }}>
            {report
              ? "The report is divided into searchable sections. Chunk numbers identify passages within this edition."
              : "Machine text is shown one chunk at a time. The first page is often a cover sheet."}
          </div>
        </div>
        <span className={`muted num ${styles.ocrHeaderCount}`}>
          {formatOcrReaderStatus({
            pageLabel: reader?.currentPage?.pageLabel ?? firstOcrPage?.pageLabel,
            lastPageLabel,
            chunkCount: doc.chunkCount,
          })}
        </span>
      </div>

      <TrustStatusStrip
        doc={doc}
        statuses={[
          {
            label: report ? "Report" : "OCR",
            value: report && firstOcrPage ? "Report text available" : doc.hasOcr ? "Machine text available" : "Metadata only",
            tone: doc.hasOcr ? "good" : "warn",
          },
          {
            label: "This file",
            value: pages
              ? `${pages.estimated ? "~" : ""}${formatNumber(pages.count)} archival pages`
              : "Page count unknown",
            tone: "neutral",
          },
          {
            label: "On this page",
            value:
              ocrMentions.length > 0
                ? `${formatNumber(ocrMentions.length)} loaded-page anchors`
                : "No entity anchors on this page",
            tone: ocrMentions.length > 0 ? "good" : "neutral",
          },
        ]}
        compact
      />

      {unavailable && (
        <p className="muted" style={{ fontSize: "0.95rem", maxWidth: "62ch" }}>
          The requested passage is unavailable.{" "}
          <a href={documentReaderHref(doc.id)}>Open current transcript</a>
        </p>
      )}

      {firstOcrPage && (
        <OcrPageReader
          key={`${doc.id}-${firstOcrPage.chunkOrder ?? "first"}`}
          doc={doc}
          initialPage={firstOcrPage}
          chunkCount={doc.chunkCount ?? 1}
          firstChunkOrder={doc.ocrFirstChunkOrder ?? firstOcrPage.chunkOrder ?? null}
          lastChunkOrder={doc.ocrLastChunkOrder ?? firstOcrPage.chunkOrder ?? null}
          prevChunkOrder={doc.ocrPrevChunkOrder ?? null}
          nextChunkOrder={doc.ocrNextChunkOrder ?? null}
          lastPageLabel={lastPageLabel}
          terms={terms}
        />
      )}

      {ocrMentions.length > 0 && (
        <div>
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            Entity anchors on this loaded page
          </div>
          <p className="muted" style={{ fontSize: "0.84rem", marginBottom: 12 }}>
            These names appear on the page currently loaded. This is not a
            search of every page in the file.
          </p>
          <div className={styles.chunkList}>
            {ocrMentions.map((mention) => {
              const anchorId =
                mention.chunkOrder != null
                  ? `mention-chunk-${mention.chunkOrder}`
                  : `chunk-${mention.id}`;
              return (
                <div
                  key={mention.id}
                  id={anchorId}
                  className={`ocr-chunk ${styles.ocrChunk}`}
                >
                  <p className={styles.ocrChunkText}>
                    &ldquo;<HighlightedText text={mention.excerpt} terms={mention.matchedTerms} />&rdquo;
                  </p>
                  <div className={`muted ${styles.ocrChunkMeta}`}>
                    <span>
                      {formatPassageMeta(mention)}
                      {formatPassageMeta(mention) ? " · " : ""}
                      source: {mention.source}
                    </span>
                    {mention.chunkOrder != null && (
                      <ChunkActions
                        documentId={doc.id}
                        naid={doc.naid}
                        chunkOrder={mention.chunkOrder}
                        pageLabel={mention.pageLabel}
                        citationInput={{
                          title: doc.title,
                          naid: doc.naid,
                          agency: doc.agency,
                          recordGroup: doc.recordGroup,
                          collectionName: doc.collectionName,
                          startDate: doc.startDate,
                          endDate: doc.endDate,
                          sourceUrl: doc.sourceUrl,
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function formatPassageMeta(mention: MentionExcerpt): string {
  const parts = [];
  if (mention.chunkOrder != null) parts.push(`chunk ${mention.chunkOrder}`);
  if (mention.pageLabel) parts.push(mention.pageLabel);
  return parts.join(" · ");
}
