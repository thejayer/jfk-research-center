"use client";

import { Fragment, useMemo } from "react";
import type { ReactNode } from "react";
import type { OpenQuestionsArticle } from "@/lib/api-types";
import { formatNumber } from "@/lib/format";

export function OpenQuestionsArticleBody({
  article,
  label = "AI-generated analysis",
}: {
  article: OpenQuestionsArticle;
  label?: string;
}) {
  const { paragraphs, citationMap } = useMemo(
    () => parseArticle(article.text),
    [article.text],
  );
  const generated = toISODate(article.generatedAt);

  return (
    <div style={{ maxWidth: "68ch", overflowWrap: "anywhere" }}>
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

      <div
        className="muted"
        style={{
          fontSize: "0.78rem",
          marginTop: 14,
          letterSpacing: "0.01em",
          lineHeight: 1.5,
        }}
      >
        Synthesized by {article.model} from {formatNumber(article.sourceDocCount)}{" "}
        cited records on {generated}. May contain inaccuracies; cross-check
        with the primary documents. {citationMap.size} inline{" "}
        {citationMap.size === 1 ? "citation" : "citations"} linked to
        documents. <a href="/about/methodology">Methodology</a>
      </div>
    </div>
  );
}

function toISODate(raw: string): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * Parse article text into paragraphs of ReactNodes, replacing
 * [doc:<id>] tokens with numbered superscript links. Mirrors the
 * logic in components/topics/topic-body.tsx. Kept local to avoid a
 * shared client-component dependency.
 */
function parseArticle(text: string): {
  paragraphs: ReactNode[][];
  citationMap: Map<string, number>;
} {
  const citationMap = new Map<string, number>();
  const paragraphs: ReactNode[][] = [];
  const paraTexts = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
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
      nodes.push(
        <Fragment key={`c-${key++}`}>
          <sup style={{ fontSize: "0.7em", lineHeight: 0 }}>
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
                whiteSpace: "nowrap",
              }}
            >
              [{n}]
            </a>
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
