"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCitation, type CitationFormats, type CitationInput } from "@/lib/citations";
import { documentReaderHref } from "@/lib/document-reader";
import { useClickOutside } from "@/lib/use-click-outside";

type Style = keyof CitationFormats;

const STYLES: Array<{ key: Style; label: string }> = [
  { key: "bluebook", label: "Bluebook" },
  { key: "chicago", label: "Chicago" },
  { key: "apa", label: "APA" },
];

// Archive identifiers and document route IDs can differ.
export function ChunkActions({
  naid,
  documentId = naid,
  chunkOrder,
  citationInput,
}: {
  naid: string;
  documentId?: string;
  chunkOrder: number;
  /** Document metadata; chunkOrder is overridden inside this component. */
  citationInput: Omit<CitationInput, "chunkOrder" | "siteUrl">;
}) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<Style>("chicago");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCite, setCopiedCite] = useState(false);
  const [manual, setManual] = useState("");
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useClickOutside(wrapperRef, open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const citations = useMemo<CitationFormats>(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return formatCitation({
      ...citationInput,
      chunkOrder,
      siteUrl: `${origin}/document/${encodeURIComponent(documentId)}`,
    });
  }, [citationInput, chunkOrder, documentId]);

  const onCopyLink = async () => {
    const href =
      typeof window !== "undefined"
        ? `${window.location.origin}${documentReaderHref(documentId, chunkOrder)}`
        : "";
    try {
      setManual("");
      await navigator.clipboard.writeText(href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1400);
    } catch {
      setManual(href);
    }
  };

  const onCopyCite = async () => {
    try {
      setManual("");
      await navigator.clipboard.writeText(citations[style]);
      setCopiedCite(true);
      setTimeout(() => setCopiedCite(false), 1400);
    } catch {
      setManual(citations[style]);
    }
  };

  return (
    <span ref={wrapperRef} className="chunk-actions" style={{ opacity: 1, flexWrap: "wrap", maxWidth: "100%" }}>
      <button
        type="button"
        className="chunk-action-btn"
        aria-label={`Copy link to chunk ${chunkOrder}`}
        title={copiedLink ? "Link copied" : "Copy link to this chunk"}
        onClick={onCopyLink}
      >
        {copiedLink ? "Copied" : "Copy link"}
      </button>
      <button
        type="button"
        className="chunk-action-btn"
        aria-label={`Cite chunk ${chunkOrder}`}
        aria-expanded={open}
        title="Cite this chunk"
        onClick={() => { setManual(""); setOpen((v) => !v); }}
      >
        Cite
      </button>
      {manual && (
        <label>Copy manually
          <textarea readOnly value={manual} onFocus={e => e.currentTarget.select()}
            style={{ display: "block", width: "100%", maxWidth: "100%" }} />
        </label>
      )}
      {open && (
        <span
          role="region"
          aria-label="Chunk citation formats"
          className="chunk-cite-popover"
          style={{ position: "static", flexBasis: "100%", overflowWrap: "anywhere" }}
        >
          <span
            role="tablist"
            aria-label="Citation style"
            style={{ display: "flex", gap: 4, marginBottom: 8 }}
          >
            {STYLES.map((s) => {
              const active = s.key === style;
              return (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => { setManual(""); setCopiedCite(false); setStyle(s.key); }}
                  style={{
                    padding: "3px 8px",
                    borderRadius: 999,
                    fontSize: "0.72rem",
                    border: "1px solid",
                    borderColor: active
                      ? "var(--border-strong)"
                      : "transparent",
                    background: active ? "var(--bg)" : "transparent",
                    color: active ? "var(--text)" : "var(--text-muted)",
                    cursor: "pointer",
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </span>
          <span
            style={{
              display: "block",
              fontFamily: "var(--font-serif)",
              fontSize: "0.85rem",
              lineHeight: 1.5,
              color: "var(--text)",
              marginBottom: 8,
            }}
          >
            {citations[style]}
          </span>
          <button
            type="button"
            onClick={onCopyCite}
            style={{
              padding: "3px 10px",
              fontSize: "0.72rem",
              border: "1px solid var(--border)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              cursor: "pointer",
            }}
          >
            {copiedCite ? "Copied ✓" : "Copy"}
          </button>
        </span>
      )}
    </span>
  );
}
