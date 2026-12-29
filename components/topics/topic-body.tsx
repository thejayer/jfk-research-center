"use client";

import { Fragment, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { TopicDetail } from "@/lib/api-types";
import { formatNumber } from "@/lib/format";
import type {
  ArchiveDataMode,
  DocumentPreviewRef,
} from "@/lib/story-contracts";
import { CitationDrawer } from "@/components/stories/citation-drawer";

type Ai = NonNullable<TopicDetail["aiSummary"]>;

export function TopicBody({
  topic,
  documentRefs,
  dataMode = "warehouse",
}: {
  topic: TopicDetail;
  documentRefs?: Record<string, DocumentPreviewRef>;
  dataMode?: ArchiveDataMode;
}) {
  const summary = topic.aiSummary;
  const article = topic.aiArticle;
  const [mode, setMode] = useState<"summary" | "article">("summary");
  const [activeDoc, setActiveDoc] = useState<DocumentPreviewRef | null>(null);
  const baseId = useId();

  if (!summary && !article) {
    return (
      <p
        className="muted"
        style={{ maxWidth: "68ch", fontSize: "1rem", lineHeight: 1.65 }}
      >
        {topic.description}
      </p>
    );
  }

  const panelId = `${baseId}-panel`;

  return (
    <div style={{ maxWidth: "68ch" }}>
      {summary && article && (
        <SplitPill
          baseId={baseId}
          panelId={panelId}
          mode={mode}
          onChange={setMode}
          labels={{ summary: "Short summary", article: "Long-form analysis" }}
        />
      )}

      {summary && article ? (
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={`${baseId}-tab-${mode}`}
          tabIndex={0}
        >
          {mode === "summary" ? (
            <SummaryBlock ai={summary} />
          ) : (
            <ArticleBlock
              ai={article}
              documentRefs={documentRefs}
              onSelectDocument={setActiveDoc}
            />
          )}
        </div>
      ) : summary ? (
        <SummaryBlock ai={summary} />
      ) : article ? (
        <ArticleBlock
          ai={article}
          documentRefs={documentRefs}
          onSelectDocument={setActiveDoc}
        />
      ) : null}

      {documentRefs && Object.keys(documentRefs).length > 0 && (
        <CitationDrawer
          doc={activeDoc}
          onClose={() => setActiveDoc(null)}
          dataMode={dataMode}
        />
      )}
    </div>
  );
}

function SplitPill({
  baseId,
  panelId,
  mode,
  onChange,
  labels,
}: {
  baseId: string;
  panelId: string;
  mode: "summary" | "article";
  onChange: (m: "summary" | "article") => void;
  labels: { summary: string; article: string };
}) {
  const opts: Array<"summary" | "article"> = ["summary", "article"];
  const tabRefs = useRef<Record<"summary" | "article", HTMLButtonElement | null>>({
    summary: null,
    article: null,
  });

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % opts.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + opts.length) % opts.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = opts.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const next = opts[nextIndex]!;
    onChange(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Content depth"
      style={{
        display: "inline-flex",
        padding: 3,
        border: "1px solid var(--border-strong)",
        borderRadius: 999,
        background: "var(--surface)",
        marginBottom: 18,
      }}
    >
      {opts.map((o, index) => {
        const active = o === mode;
        return (
          <button
            key={o}
            ref={(el) => {
              tabRefs.current[o] = el;
            }}
            id={`${baseId}-tab-${o}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              border: "none",
              cursor: "pointer",
              fontSize: "0.82rem",
              fontWeight: active ? 500 : 400,
              letterSpacing: "0.01em",
              background: active ? "var(--text)" : "transparent",
              color: active ? "var(--bg)" : "var(--text-muted)",
              transition: "all var(--motion)",
            }}
          >
            {labels[o]}
          </button>
        );
      })}
    </div>
  );
}

function SummaryBlock({ ai }: { ai: Ai }) {
  const paragraphs = splitParagraphs(ai.text);
  const generated = toISODate(ai.generatedAt);
  return (
    <div>
      <AiChip label="AI-generated summary" />
      {paragraphs.map((p, i) => (
        <p
          key={i}
          style={{
            fontSize: "1rem",
            lineHeight: 1.65,
            color: "var(--text)",
            marginBottom: 12,
          }}
        >
          {p}
        </p>
      ))}
      <AiFooter
        model={ai.model}
        docCount={ai.sourceDocCount}
        date={generated}
      />
    </div>
  );
}

function ArticleBlock({
  ai,
  documentRefs,
  onSelectDocument,
}: {
  ai: Ai;
  documentRefs?: Record<string, DocumentPreviewRef>;
  onSelectDocument?: (doc: DocumentPreviewRef) => void;
}) {
  const { paragraphs, citationMap } = useMemo(
    () => parseArticle(ai.text, documentRefs, onSelectDocument),
    [ai.text, documentRefs, onSelectDocument],
  );
  const generated = toISODate(ai.generatedAt);
  return (
    <div>
      <AiChip label="AI-generated analysis" />
      {paragraphs.map((nodes, i) => (
        <p
          key={i}
          style={{
            fontSize: "1rem",
            lineHeight: 1.7,
            color: "var(--text)",
            marginBottom: 14,
          }}
        >
          {nodes}
        </p>
      ))}
      <AiFooter
        model={ai.model}
        docCount={ai.sourceDocCount}
        date={generated}
        extra={`${citationMap.size} inline citations linked to documents`}
      />
    </div>
  );
}

function AiChip({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: "0.72rem",
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: "var(--text-muted)",
        padding: "3px 9px",
        border: "1px solid var(--border-strong)",
        borderRadius: 999,
        marginBottom: 14,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: "var(--text-muted)",
        }}
      />
      {label}
    </div>
  );
}

function AiFooter({
  model,
  docCount,
  date,
  extra,
}: {
  model: string;
  docCount: number;
  date: string;
  extra?: string;
}) {
  return (
    <div
      className="muted"
      style={{
        fontSize: "0.78rem",
        marginTop: 14,
        letterSpacing: "0.01em",
        lineHeight: 1.5,
      }}
    >
      Synthesized by {model} from {formatNumber(docCount)} records on {date}.
      May contain inaccuracies; cross-check with the primary documents below.
      {extra && <> | {extra}</>}
      {" | "}
      <a href="/about/methodology">Methodology</a>
    </div>
  );
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function toISODate(raw: string): string {
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * Parse article text into paragraphs of ReactNodes, replacing
 * [doc:<id>] tokens with numbered citation drawer buttons (when a verified
 * DocumentPreviewRef is provided) or fallback document links. Citation numbers
 * are assigned in order of first appearance and deduped per doc_id.
 */
function parseArticle(
  text: string,
  documentRefs?: Record<string, DocumentPreviewRef>,
  onSelectDocument?: (doc: DocumentPreviewRef) => void,
): {
  paragraphs: ReactNode[][];
  citationMap: Map<string, number>;
} {
  const citationMap = new Map<string, number>();
  const paragraphs: ReactNode[][] = [];
  const paraTexts = splitParagraphs(text);
  const tokenRe = /\[doc:([^\]]+)\]/g;

  for (const p of paraTexts) {
    const nodes: ReactNode[] = [];
    let lastIdx = 0;
    let key = 0;
    let m: RegExpExecArray | null;
    tokenRe.lastIndex = 0;
    while ((m = tokenRe.exec(p)) !== null) {
      const before = p.slice(lastIdx, m.index);
      if (before) nodes.push(before);
      const rawId = m[1]!.trim();
      let n = citationMap.get(rawId);
      if (!n) {
        n = citationMap.size + 1;
        citationMap.set(rawId, n);
      }
      const ref =
        documentRefs && Object.hasOwn(documentRefs, rawId)
          ? documentRefs[rawId]
          : undefined;
      nodes.push(
        <Fragment key={`c-${key++}`}>
          <sup style={{ fontSize: "0.7em", lineHeight: 0 }}>
            {ref && onSelectDocument ? (
              <button
                type="button"
                className="cite-token-btn"
                onClick={() => onSelectDocument(ref)}
                aria-label={`[${n}] Open citation preview for ${ref.title}`}
                style={{
                  padding: "0 3px",
                  border: 0,
                  background: "transparent",
                  color: "var(--link, var(--text))",
                  borderBottom: "1px dotted currentColor",
                  cursor: "pointer",
                  font: "inherit",
                }}
              >
                [{n}]
              </button>
            ) : (
              <a
                href={`/document/${encodeURIComponent(rawId)}`}
                target="_blank"
                rel="noopener noreferrer"
                title={`Source: ${rawId} (opens in new tab)`}
                style={{
                  padding: "0 3px",
                  color: "var(--link, var(--text))",
                  textDecoration: "none",
                  borderBottom: "1px dotted currentColor",
                }}
              >
                [{n}]
              </a>
            )}
          </sup>
        </Fragment>,
      );
      lastIdx = m.index + m[0].length;
    }
    const tail = p.slice(lastIdx);
    if (tail) nodes.push(tail);
    paragraphs.push(nodes);
  }

  return { paragraphs, citationMap };
}
