"use client";

import Link from "next/link";
import {
  parseCitationTokens,
  type DocumentPreviewRef,
} from "@/lib/story-contracts";

/**
 * Renders neutral archival prose splitting `[doc:<id>]` and `[event:<id>]`
 * tokens into accessible inline buttons/links using pure React elements.
 */
export function CitedProse({
  paragraphs,
  documentRefs,
  onSelectDocument,
  eventTitleById,
}: {
  paragraphs: readonly string[];
  documentRefs: Record<string, DocumentPreviewRef>;
  onSelectDocument: (doc: DocumentPreviewRef) => void;
  eventTitleById?: Record<string, string>;
}) {
  return (
    <div style={{ display: "grid", gap: 12, maxWidth: "70ch" }}>
      {paragraphs.map((paragraph, pIndex) => {
        const tokens = parseCitationTokens(paragraph);
        return (
          <p
            key={pIndex}
            style={{
              fontSize: "0.96rem",
              lineHeight: 1.65,
              color: "var(--text)",
              overflowWrap: "anywhere",
              margin: 0,
            }}
          >
            {tokens.map((token, tIndex) => {
              if (token.kind === "text") {
                return <span key={tIndex}>{token.value}</span>;
              }
              if (token.kind === "doc") {
                const ref = Object.hasOwn(documentRefs, token.id)
                  ? documentRefs[token.id]
                  : undefined;
                if (!ref) {
                  return (
                    <span key={tIndex} className="cite-chip">
                      {token.id}
                    </span>
                  );
                }
                return (
                  <button
                    key={tIndex}
                    type="button"
                    className="cite-chip cite-token-btn"
                    onClick={() => onSelectDocument(ref)}
                    aria-label={`Doc: ${token.id} — open citation preview for ${ref.title}`}
                  >
                    <span>Doc:</span> <span>{token.id}</span>
                  </button>
                );
              }
              const eventLabel =
                eventTitleById && Object.hasOwn(eventTitleById, token.id)
                  ? eventTitleById[token.id]!
                  : token.id;
              return (
                <Link
                  key={tIndex}
                  prefetch={false}
                  href={`/timeline?view=list#${encodeURIComponent(token.id)}`}
                  className="cite-chip cite-chip--event"
                  aria-label={`Event: ${token.id} — ${eventLabel}`}
                >
                  <span>Event:</span> <span>{token.id}</span>
                </Link>
              );
            })}
          </p>
        );
      })}
    </div>
  );
}
