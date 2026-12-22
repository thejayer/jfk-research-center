"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MutableRefObject,
} from "react";
import { formatCitation, type CitationFormats, type CitationInput } from "@/lib/citations";
import { documentReaderHref } from "@/lib/document-reader";
import { useClickOutside } from "@/lib/use-click-outside";

type Style = keyof CitationFormats;

const STYLES: Array<{ key: Style; label: string }> = [
  { key: "bluebook", label: "Bluebook" },
  { key: "chicago", label: "Chicago" },
  { key: "apa", label: "APA" },
  { key: "bibtex", label: "BibTeX" },
];

// Archive identifiers and document route IDs can differ.
export function ChunkActions({
  naid,
  documentId = naid,
  chunkOrder,
  pageLabel,
  citationInput,
}: {
  naid: string;
  documentId?: string;
  chunkOrder: number;
  pageLabel?: string | null;
  /** Document metadata; chunkOrder and pageLabel are overridden inside this component. */
  citationInput: Omit<CitationInput, "chunkOrder" | "pageLabel" | "siteUrl">;
}) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<Style>("chicago");
  const [linkStatus, setLinkStatus] = useState("");
  const [citeStatus, setCiteStatus] = useState("");
  const [manual, setManual] = useState("");
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const linkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const citeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkRafRef = useRef<number | null>(null);
  const citeRafRef = useRef<number | null>(null);
  const lastLinkStatusRef = useRef("");
  const lastCiteStatusRef = useRef("");
  const linkCopyGenRef = useRef(0);
  const citeCopyGenRef = useRef(0);
  const tabRefs = useRef<Partial<Record<Style, HTMLButtonElement | null>>>({});
  const idBase = useId();

  const clearCiteStatus = () => {
    citeCopyGenRef.current += 1;
    if (citeTimerRef.current) clearTimeout(citeTimerRef.current);
    if (citeRafRef.current !== null) {
      cancelAnimationFrame(citeRafRef.current);
      citeRafRef.current = null;
    }
    setCiteStatus("");
  };

  const closePopover = () => {
    clearCiteStatus();
    setManual("");
    setOpen(false);
  };

  useClickOutside(wrapperRef, open, closePopover);

  useEffect(() => () => {
    linkCopyGenRef.current += 1;
    citeCopyGenRef.current += 1;
    if (linkTimerRef.current) clearTimeout(linkTimerRef.current);
    if (citeTimerRef.current) clearTimeout(citeTimerRef.current);
    if (linkRafRef.current !== null) cancelAnimationFrame(linkRafRef.current);
    if (citeRafRef.current !== null) cancelAnimationFrame(citeRafRef.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (e.key === "Escape") closePopover();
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
      pageLabel,
      siteUrl: `${origin}/document/${encodeURIComponent(documentId)}`,
    });
  }, [citationInput, chunkOrder, pageLabel, documentId]);

  const announce = (
    setter: (value: string) => void,
    timerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>,
    rafRef: MutableRefObject<number | null>,
    lastRef: MutableRefObject<string>,
    message: string,
  ) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const next = message === lastRef.current ? `${message}\u00A0` : message;
    lastRef.current = next;
    setter("");
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setter(next);
    });
    timerRef.current = setTimeout(() => setter(""), 2000);
  };

  const onCopyLink = async () => {
    const gen = ++linkCopyGenRef.current;
    const href =
      typeof window !== "undefined"
        ? `${window.location.origin}${documentReaderHref(documentId, chunkOrder)}`
        : "";
    try {
      setManual("");
      await navigator.clipboard.writeText(href);
      if (gen === linkCopyGenRef.current) {
        announce(setLinkStatus, linkTimerRef, linkRafRef, lastLinkStatusRef, "Copied");
      }
    } catch {
      if (gen === linkCopyGenRef.current) {
        setManual(href);
        announce(setLinkStatus, linkTimerRef, linkRafRef, lastLinkStatusRef, "Copy failed");
      }
    }
  };

  const onCopyCite = async () => {
    const gen = ++citeCopyGenRef.current;
    try {
      setManual("");
      await navigator.clipboard.writeText(citations[style]);
      if (gen === citeCopyGenRef.current) {
        announce(setCiteStatus, citeTimerRef, citeRafRef, lastCiteStatusRef, "Copied");
      }
    } catch {
      if (gen === citeCopyGenRef.current) {
        setManual(citations[style]);
        announce(setCiteStatus, citeTimerRef, citeRafRef, lastCiteStatusRef, "Copy failed");
      }
    }
  };

  const selectStyle = (nextStyle: Style) => {
    setManual("");
    clearCiteStatus();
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

  const activeTabId = `${idBase}-tab-${style}`;
  const panelId = `${idBase}-panel`;

  return (
    <span ref={wrapperRef} className="chunk-actions" style={{ opacity: 1, flexWrap: "wrap", maxWidth: "100%" }}>
      <button
        type="button"
        className="chunk-action-btn"
        aria-label={`Copy link to chunk ${chunkOrder}`}
        title="Copy link to this chunk"
        onClick={onCopyLink}
        style={{ minWidth: 24, minHeight: 24 }}
      >
        Copy link
      </button>
      <span
        role="status"
        style={{
          fontSize: "0.72rem",
          color: linkStatus.trim() === "Copy failed" ? "var(--accent)" : "var(--text-muted)",
          opacity: linkStatus ? 1 : 0,
        }}
      >
        {linkStatus}
      </span>
      <button
        type="button"
        className="chunk-action-btn"
        aria-label={`Cite chunk ${chunkOrder}`}
        aria-expanded={open}
        title="Cite this chunk"
        onClick={() => {
          if (open) {
            closePopover();
          } else {
            setManual("");
            setOpen(true);
          }
        }}
        style={{ minWidth: 24, minHeight: 24 }}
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
            style={{
              display: "flex",
              gap: 4,
              marginBottom: 8,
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
                    padding: "4px 8px 6px",
                    minHeight: 26,
                    fontSize: "0.72rem",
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
          </span>
          <span
            id={panelId}
            role="tabpanel"
            aria-labelledby={activeTabId}
            style={{ display: "block", marginBottom: 8 }}
          >
            {style === "bibtex" ? (
              <pre
                style={{
                  fontFamily: "var(--font-mono, monospace)",
                  fontSize: "0.75rem",
                  lineHeight: 1.45,
                  color: "var(--text)",
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {citations[style]}
              </pre>
            ) : (
              <span
                style={{
                  display: "block",
                  fontFamily: "var(--font-serif)",
                  fontSize: "0.85rem",
                  lineHeight: 1.5,
                  color: "var(--text)",
                }}
              >
                {citations[style]}
              </span>
            )}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={onCopyCite}
              aria-label={`Copy ${STYLES.find((s) => s.key === style)?.label ?? style} citation for chunk ${chunkOrder}`}
              style={{
                minWidth: 24,
                minHeight: 26,
                padding: "3px 10px",
                fontSize: "0.72rem",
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
                fontSize: "0.72rem",
                color: citeStatus.trim() === "Copy failed" ? "var(--accent)" : "var(--text-muted)",
                opacity: citeStatus ? 1 : 0,
              }}
            >
              {citeStatus}
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
