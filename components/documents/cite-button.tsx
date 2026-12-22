"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { CitationFormats } from "@/lib/citations";

type Style = keyof CitationFormats;

const STYLES: Array<{ key: Style; label: string }> = [
  { key: "bluebook", label: "Bluebook" },
  { key: "chicago", label: "Chicago" },
  { key: "apa", label: "APA" },
  { key: "bibtex", label: "BibTeX" },
];

export function CiteButton({ citations }: { citations: CitationFormats }) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<Style>("chicago");
  const [copyStatus, setCopyStatus] = useState("");
  const lastStatusRef = useRef("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const copyGenRef = useRef(0);
  const tabRefs = useRef<Partial<Record<Style, HTMLButtonElement | null>>>({});
  const idBase = useId();

  useEffect(() => () => {
    copyGenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const current = citations[style];
  const activeTabId = `${idBase}-tab-${style}`;
  const panelId = `${idBase}-panel`;

  const clearStatus = () => {
    copyGenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setCopyStatus("");
  };

  const announce = (message: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const next = message === lastStatusRef.current ? `${message}\u00A0` : message;
    lastStatusRef.current = next;
    setCopyStatus("");
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setCopyStatus(next);
    });
    timerRef.current = setTimeout(() => {
      setCopyStatus("");
    }, 2000);
  };

  const onCopy = async () => {
    const gen = ++copyGenRef.current;
    try {
      await navigator.clipboard.writeText(current);
      if (gen === copyGenRef.current) announce("Copied");
    } catch {
      if (gen === copyGenRef.current) announce("Copy failed");
    }
  };

  const selectStyle = (nextStyle: Style) => {
    clearStatus();
    setStyle(nextStyle);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % STYLES.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + STYLES.length) % STYLES.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = STYLES.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    event.stopPropagation();
    const nextStyle = STYLES[nextIndex]!.key;
    selectStyle(nextStyle);
    tabRefs.current[nextStyle]?.focus();
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (open) clearStatus();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 14px",
          border: "1px solid var(--border-strong)",
          borderRadius: 999,
          background: open ? "var(--surface)" : "transparent",
          color: "var(--text)",
          fontSize: "0.85rem",
          fontWeight: 500,
          cursor: "pointer",
        }}
      >
        <span aria-hidden>❞</span>
        {open ? "Hide citation" : "Cite"}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Citation formats"
          style={{
            marginTop: 12,
            padding: "16px 18px",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            background: "var(--surface)",
            maxWidth: "min(72ch, calc(100vw - 32px))",
          }}
        >
          <div
            role="tablist"
            aria-label="Citation style"
            style={{
              display: "flex",
              gap: 6,
              marginBottom: 12,
              overflowX: "auto",
              borderBottom: "1px solid var(--border)",
            }}
          >
            {STYLES.map((s, index) => {
              const active = s.key === style;
              return (
                <button
                  key={s.key}
                  ref={(el) => {
                    tabRefs.current[s.key] = el;
                  }}
                  id={`${idBase}-tab-${s.key}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={panelId}
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectStyle(s.key)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  style={{
                    flex: "none",
                    padding: "6px 10px 8px",
                    minHeight: 32,
                    fontSize: "0.8rem",
                    border: "none",
                    borderBottom: active
                      ? "2px solid var(--accent)"
                      : "2px solid transparent",
                    background: "transparent",
                    color: active ? "var(--text)" : "var(--text-muted)",
                    cursor: "pointer",
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={activeTabId}
          >
            {style === "bibtex" ? (
              <pre
                style={{
                  fontFamily: "var(--font-mono, monospace)",
                  fontSize: "0.78rem",
                  lineHeight: 1.5,
                  color: "var(--text)",
                  margin: 0,
                  marginBottom: 12,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {current}
              </pre>
            ) : (
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "0.95rem",
                  lineHeight: 1.55,
                  color: "var(--text)",
                  margin: 0,
                  marginBottom: 12,
                  overflowWrap: "anywhere",
                }}
              >
                {current}
              </p>
            )}
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={onCopy}
              aria-label={`Copy ${STYLES.find((s) => s.key === style)?.label ?? style} citation`}
              style={{
                minWidth: 24,
                minHeight: 28,
                padding: "4px 12px",
                fontSize: "0.8rem",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "var(--bg)",
                color: "var(--text)",
                cursor: "pointer",
              }}
            >
              Copy
            </button>
            <span
              role="status"
              style={{
                fontSize: "0.78rem",
                color: copyStatus.trim() === "Copy failed" ? "var(--accent)" : "var(--text-muted)",
                opacity: copyStatus ? 1 : 0,
              }}
            >
              {copyStatus}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
