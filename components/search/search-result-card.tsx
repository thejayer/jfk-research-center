import { resultMatches } from "@/lib/result-matches";
import Link from "next/link";
import type { DocumentCard, ConfidenceLevel } from "@/lib/api-types";
import { Badge, ConfidenceBadge, OcrBadge } from "@/components/ui/badge";
import { HighlightedText } from "@/components/ui/highlighted-text";
import { SaveResearchButton } from "@/components/research/save-research-button";
import { canonicalizeAgencyLabel } from "@/lib/agency-aliases";
import { recordIdentifier } from "@/lib/record-identifier";
import { resultAnchor, resultHref } from "@/lib/result-links";
import { SourceReliabilityBadge } from "@/components/research/source-reliability-badge";
import { sourceReliabilityForDocument } from "@/lib/source-reliability";
import { LinkPendingIndicator } from "./link-pending-indicator";
import styles from "./search-workspace.module.css";

export function SearchResultCard({
  document,
  mentionCount,
  confidence,
  query,
  returnHref,
}: {
  document: DocumentCard;
  mentionCount: number;
  confidence: ConfidenceLevel;
  query: string;
  returnHref?: string;
}) {
  const terms = query.trim() ? [query.trim()] : [];
  const href = resultHref(document.href, document.id, returnHref);
  const identifier = document.naid ? recordIdentifier(document.naid) : document.id;
  const agencyLabel = document.agency ? canonicalizeAgencyLabel(document.agency) : "";
  const matchReasons = buildMatchReasons({
    document,
    mentionCount,
    query: query.trim(),
  });

  return (
    <article
      id={resultAnchor(document.id)}
      data-search-result="true"
      tabIndex={-1}
      className={`search-result-focusable surface-card ${styles.resultCard}`}
    >
      <div className={styles.resultMeta}>
        <span className={styles.identifier}>{identifier}</span>
        {agencyLabel && <span>{agencyLabel}</span>}
        {document.dateLabel && <span>{document.dateLabel}</span>}
        {document.documentType && <span>{document.documentType}</span>}
      </div>

      <h2
        className={styles.resultCardTitle}
      >
        <Link href={href} prefetch={false}>
          <HighlightedText text={document.title} terms={terms} />
          <LinkPendingIndicator />
        </Link>
      </h2>

      {document.snippet && (
        <p className={`muted search-result-snippet ${styles.resultSnippet}`}>
          <HighlightedText text={document.snippet} terms={terms} />
        </p>
      )}

      <div className={styles.resultActions}>
        <div className={styles.resultBadgeRow}>
          {document.hasOcr ? <OcrBadge /> : <Badge tone="muted" size="sm">Metadata only</Badge>}
          <SourceReliabilityBadge kind={sourceReliabilityForDocument(document)} />
        </div>
        <SaveResearchButton compact item={{
          type: "document", sourceId: document.id, title: document.title,
          href: document.href, context: identifier,
        }} />
      </div>
      <details className={styles.resultDetails}>
        <summary>Match and source details</summary>
        <div role="group" aria-label="Why this result matched" className={styles.reasonGrid}>
          {matchReasons.map(reason => (
            <div key={reason.label} className={styles.reasonCard}>
              <strong>{reason.label}</strong>
              <div>{reason.detail}</div>
            </div>
          ))}
        </div>
        <div className={styles.resultBadgeRow}>
          <ConfidenceBadge level={confidence} />
          {document.tags.slice(0, 4).map(t => <Badge key={t} tone="muted" size="sm">{t}</Badge>)}
        </div>
      </details>
    </article>
  );
}

function buildMatchReasons({ document, mentionCount, query }: {
  document: DocumentCard;
  mentionCount: number;
  query: string;
}) {
  const reasons = [];
  if (query) {
    const fields = resultMatches(document, query);
    reasons.push({
      label: "Search text",
      detail: fields.length ? "Found in " + fields.join(", ") + "." : "The index can include details beyond this summary.",
    });
  }
  reasons.push({
    label: "Text coverage",
    detail: document.hasOcr ? "OCR is available. Check wording against the scan." : "Only record information is indexed.",
  });
  if (mentionCount > 0) reasons.push({ label: "Indexed mentions", detail: String(mentionCount) });
  return reasons;
}
