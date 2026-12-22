"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { CryptonymEntry } from "@/lib/api-types";
import {
  ARCHIVAL_ABBREVIATIONS,
  CRYPTONYM_DIGRAPH_LABELS,
  cryptonymDigraph,
  filterArchivalTerms,
  filterCryptonyms,
} from "@/lib/glossary";

type StatusFilter = "all" | CryptonymEntry["status"];

const STATUS_OPTIONS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All statuses" },
  { key: "declassified", label: "Declassified" },
  { key: "partial", label: "Partial" },
  { key: "unresolved", label: "Unresolved" },
];

export function GlossaryExplorer({
  cryptonyms,
}: {
  cryptonyms: CryptonymEntry[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [digraph, setDigraph] = useState<string>("all");

  const digraphCodes = useMemo(() => {
    const present = new Set<string>();
    for (const entry of cryptonyms) {
      const code = entry.cryptonym.slice(0, 2).toUpperCase();
      if (Object.hasOwn(CRYPTONYM_DIGRAPH_LABELS, code)) present.add(code);
    }
    return Array.from(present).sort();
  }, [cryptonyms]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: cryptonyms.length,
      declassified: 0,
      partial: 0,
      unresolved: 0,
    };
    for (const entry of cryptonyms) {
      counts[entry.status] += 1;
    }
    return counts;
  }, [cryptonyms]);

  const filteredCryptonyms = useMemo(
    () => filterCryptonyms(cryptonyms, { query, status, digraph }),
    [cryptonyms, query, status, digraph],
  );

  const filteredTerms = useMemo(
    () => filterArchivalTerms(ARCHIVAL_ABBREVIATIONS, query),
    [query],
  );

  const hasFilters = query.trim() !== "" || status !== "all" || digraph !== "all";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <section aria-label="Glossary filters">
        <div
          className="entity-explorer-search"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-md)",
            background: "var(--surface)",
            padding: "0 14px",
            height: 48,
            boxShadow: "var(--shadow-sm)",
            maxWidth: 640,
          }}
        >
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter cryptonyms, meanings, sources, or abbreviations"
            aria-label="Filter cryptonyms and archival terms"
            style={{
              flex: 1,
              minWidth: 0,
              border: "none",
              background: "transparent",
              color: "var(--text)",
              font: "inherit",
              fontSize: "0.96rem",
            }}
          />
          {query && (
            <button
              type="button"
              className="input-clear-button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear glossary filter"
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 14,
            alignItems: "center",
          }}
          role="group"
          aria-label="Filter by declassification status"
        >
          {STATUS_OPTIONS.filter(
            (opt) => opt.key === "all" || statusCounts[opt.key] > 0,
          ).map((opt) => {
            const active = status === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(opt.key)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: `1px solid ${active ? "var(--text)" : "var(--border-strong)"}`,
                  background: active ? "var(--text)" : "var(--surface)",
                  color: active ? "var(--bg)" : "var(--text)",
                  fontSize: "0.84rem",
                  cursor: "pointer",
                }}
              >
                <span>{opt.label}</span>
                <span
                  className="num"
                  style={{ opacity: 0.72, fontSize: "0.78rem" }}
                >
                  {statusCounts[opt.key]}
                </span>
              </button>
            );
          })}
        </div>

        {digraphCodes.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              marginTop: 10,
              alignItems: "center",
            }}
            role="group"
            aria-label="Filter by CIA digraph prefix"
          >
            <span
              className="eyebrow"
              style={{ color: "var(--text-muted)", marginRight: 4 }}
            >
              Prefix
            </span>
            <button
              type="button"
              aria-pressed={digraph === "all"}
              onClick={() => setDigraph("all")}
              style={prefixChipStyle(digraph === "all")}
            >
              All
            </button>
            {digraphCodes.map((code) => {
              const active = digraph === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  title={CRYPTONYM_DIGRAPH_LABELS[code]}
                  onClick={() => setDigraph(code)}
                  style={prefixChipStyle(active)}
                >
                  {code}
                </button>
              );
            })}
          </div>
        )}

        <div
          aria-live="polite"
          className="muted"
          style={{
            marginTop: 12,
            fontSize: "0.86rem",
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "center",
          }}
        >
          <span>
            Showing {filteredCryptonyms.length} of {cryptonyms.length} CIA
            cryptonyms and {filteredTerms.length} of{" "}
            {ARCHIVAL_ABBREVIATIONS.length} archival abbreviations.
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatus("all");
                setDigraph("all");
                inputRef.current?.focus();
              }}
              style={{
                background: "transparent",
                border: "none",
                padding: 0,
                color: "var(--accent)",
                font: "inherit",
                textDecoration: "underline",
                textUnderlineOffset: 3,
                cursor: "pointer",
              }}
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="cryptonyms-heading">
        <h2
          id="cryptonyms-heading"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(1.35rem, 1.1rem + 0.8vw, 1.7rem)",
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: 8,
          }}
        >
          CIA cryptonyms
        </h2>
        <p
          className="muted"
          style={{ maxWidth: "68ch", fontSize: "0.94rem", marginBottom: 20 }}
        >
          CIA operational code names typically pair a two-letter digraph prefix
          indicating an area or program with a second identifier word.
          Meanings below are drawn strictly from declassified public releases.
        </p>

        {filteredCryptonyms.length === 0 ? (
          <div
            style={{
              padding: "24px 20px",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              background: "var(--surface)",
            }}
          >
            <p className="muted" style={{ margin: 0 }}>
              {cryptonyms.length === 0
                ? "No cryptonym entries are loaded in this environment yet."
                : "No CIA cryptonyms matched the current filter."}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
              gap: 16,
            }}
          >
            {filteredCryptonyms.map((entry) => {
              const info = cryptonymDigraph(entry.cryptonym);
              const statusLabel =
                entry.status === "declassified"
                  ? "Declassified"
                  : entry.status === "partial"
                    ? "Partial"
                    : "Unresolved";
              return (
                <article
                  key={entry.cryptonym}
                  id={entry.cryptonym}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                    background: "var(--surface)",
                    padding: "18px 20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    scrollMarginTop: 88,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <h3
                      style={{
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, monospace",
                        fontSize: "1rem",
                        fontWeight: 600,
                        letterSpacing: "0.04em",
                        margin: 0,
                      }}
                    >
                      {entry.cryptonym}
                    </h3>
                    <span
                      className={`cryptonym-status cryptonym-status-${entry.status}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {info && (
                    <div
                      className="muted"
                      style={{ fontSize: "0.78rem", letterSpacing: "0.01em" }}
                    >
                      Digraph {info.code}: {info.label}
                    </div>
                  )}

                  <p style={{ margin: 0, fontSize: "0.94rem", lineHeight: 1.55 }}>
                    {entry.meaning}
                  </p>

                  {entry.firstPublicSource && (
                    <p
                      className="muted"
                      style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.45 }}
                    >
                      First publicly identified in: {entry.firstPublicSource}
                    </p>
                  )}

                  {entry.notes && (
                    <p
                      className="muted"
                      style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.45 }}
                    >
                      {entry.notes}
                    </p>
                  )}

                  <div
                    style={{
                      marginTop: "auto",
                      paddingTop: 10,
                      borderTop: "1px solid var(--border)",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px 14px",
                      fontSize: "0.82rem",
                    }}
                  >
                    <Link
                      prefetch={false}
                      href={`/search?q=${encodeURIComponent(entry.cryptonym)}`}
                      style={{ color: "var(--accent)" }}
                    >
                      Search records mentioning {entry.cryptonym}
                    </Link>
                    {entry.relatedEntityIds.map((id) => (
                      <Link
                        key={id}
                        prefetch={false}
                        href={`/entity/${encodeURIComponent(id)}`}
                        style={{ color: "var(--text-muted)" }}
                      >
                        Entity: {id}
                      </Link>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="abbreviations-heading">
        <h2
          id="abbreviations-heading"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(1.35rem, 1.1rem + 0.8vw, 1.7rem)",
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: 8,
          }}
        >
          Archival abbreviations &amp; record terms
        </h2>
        <p
          className="muted"
          style={{ maxWidth: "68ch", fontSize: "0.94rem", marginBottom: 20 }}
        >
          Plain-language explanations for catalog prefixes, record groups, and
          investigative shorthand that appear across National Archives metadata
          and commission documents.
        </p>

        {filteredTerms.length === 0 ? (
          <p className="muted">No archival abbreviations matched your filter.</p>
        ) : (
          <dl
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
              gap: 14,
              margin: 0,
            }}
          >
            {filteredTerms.map((item) => (
              <div
                key={item.term}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--surface)",
                  padding: "16px 18px",
                }}
              >
                <dt
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "baseline",
                    gap: "4px 10px",
                    marginBottom: 6,
                  }}
                >
                  <span
                    style={{
                      fontFamily:
                        "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: "0.94rem",
                      fontWeight: 600,
                    }}
                  >
                    {item.term}
                  </span>
                  <span className="muted" style={{ fontSize: "0.86rem" }}>
                    {item.expansion}
                  </span>
                </dt>
                <dd
                  style={{
                    margin: 0,
                    fontSize: "0.9rem",
                    lineHeight: 1.55,
                    color: "var(--text)",
                  }}
                >
                  {item.summary}
                  {item.example && (
                    <span
                      className="muted"
                      style={{
                        display: "block",
                        fontSize: "0.78rem",
                        marginTop: 6,
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, monospace",
                      }}
                    >
                      Example: {item.example}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}

function prefixChipStyle(active: boolean) {
  return {
    padding: "4px 10px",
    borderRadius: 6,
    border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
    background: active ? "var(--accent-soft)" : "var(--surface)",
    color: active ? "var(--accent)" : "var(--text-muted)",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: "0.78rem",
    cursor: "pointer",
  } as const;
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10.5 10.5 14 14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
