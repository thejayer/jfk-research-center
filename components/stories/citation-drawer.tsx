"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  addStoryboardItem,
  isItemInStoryboard,
  STORYBOARD_CHANGE_EVENT,
} from "@/lib/jfk-storyboard";
import {
  JFK_SITE_ORIGIN,
  isDocumentRefResolvable,
  isOfficialSourceUrl,
  type ArchiveDataMode,
  type CitationFormatKey,
  type DocumentPreviewRef,
} from "@/lib/story-contracts";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

const FORMAT_TABS: ReadonlyArray<{ key: CitationFormatKey; label: string }> = [
  { key: "bluebook", label: "Bluebook" },
  { key: "chicago", label: "Chicago" },
  { key: "apa", label: "APA" },
];

function buildCitations(
  doc: DocumentPreviewRef,
  resolvable: boolean,
): Record<CitationFormatKey, string> {
  const year = doc.date?.slice(0, 4) || "n.d.";
  const author = doc.agency || "National Archives";
  const collection = doc.collectionName || "JFK Assassination Records Collection";
  const officialUrl =
    doc.sourceUrl && isOfficialSourceUrl(doc.sourceUrl) ? doc.sourceUrl : null;
  const url =
    officialUrl ??
    (resolvable
      ? `${JFK_SITE_ORIGIN}/document/${encodeURIComponent(doc.id)}`
      : null);
  const urlSuffix = url ? `, ${url}` : "";
  const urlSentence = url ? ` ${url}.` : "";
  const urlApa = url ? ` ${url}` : "";
  const dateLabel = doc.dateLabel || (doc.date ? formatDate(doc.date) : null) || year;
  return {
    bluebook: `${doc.title}, ${doc.id} (${author} ${dateLabel}), ${collection}${urlSuffix}.`,
    chicago: `${author}. "${doc.title}." ${doc.id}, ${dateLabel}. ${collection}.${urlSentence}`,
    apa: `${author}. (${year}). ${doc.title} [${doc.id}]. ${collection}.${urlApa}`,
  };
}

/**
 * Native modal <dialog> citation preview drawer.
 * Uses showModal(), closedby="any", native Escape/backdrop dismissal,
 * pointerdown/pointerup bounds fallback, and overscroll-behavior: contain
 * (no body scroll lock, no role="dialog", no aria-modal).
 */
export function CitationDrawer({
  doc,
  onClose,
  dataMode = "warehouse",
}: {
  doc: DocumentPreviewRef | null;
  onClose: () => void;
  dataMode?: ArchiveDataMode;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const tabRefs = useRef<Partial<Record<CitationFormatKey, HTMLButtonElement | null>>>({});
  const panelRefs = useRef<Partial<Record<CitationFormatKey, HTMLDivElement | null>>>({});
  const pointerDownOutsideRef = useRef(false);
  const titleId = useId();
  const idBase = useId();

  const [activeFormat, setActiveFormat] = useState<CitationFormatKey>("bluebook");
  const [copied, setCopied] = useState<string>("");
  const [saved, setSaved] = useState(false);

  const isResolvable = doc ? isDocumentRefResolvable(doc, dataMode) : false;
  const citations = useMemo(
    () => (doc ? buildCitations(doc, isResolvable) : null),
    [doc, isResolvable],
  );
  const safeExternalUrl = useMemo(
    () => (doc?.sourceUrl && isOfficialSourceUrl(doc.sourceUrl) ? doc.sourceUrl : null),
    [doc?.sourceUrl],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (doc) {
      setCopied("");
      setActiveFormat("bluebook");
      setSaved(isItemInStoryboard("document", doc.id));
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const syncSaved = () => setSaved(isItemInStoryboard("document", doc.id));
    window.addEventListener(STORYBOARD_CHANGE_EVENT, syncSaved);
    window.addEventListener("storage", syncSaved);
    return () => {
      window.removeEventListener(STORYBOARD_CHANGE_EVENT, syncSaved);
      window.removeEventListener("storage", syncSaved);
    };
  }, [doc]);

  // Progressive-enhancement light dismiss for browsers lacking closedBy.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (
      typeof HTMLDialogElement === "undefined" ||
      "closedBy" in HTMLDialogElement.prototype
    ) {
      return;
    }

    const isOutside = (ev: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        ev.clientX < rect.left ||
        ev.clientX > rect.right ||
        ev.clientY < rect.top ||
        ev.clientY > rect.bottom
      );
    };

    const onDown = (ev: PointerEvent) => {
      pointerDownOutsideRef.current = isOutside(ev);
    };
    const onUp = (ev: PointerEvent) => {
      if (pointerDownOutsideRef.current && isOutside(ev) && dialog.open) {
        dialog.close();
      }
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  // Sync hidden="until-found" and beforematch events on non-active panels.
  useEffect(() => {
    if (!doc) return;
    const cleanups: Array<() => void> = [];
    for (const tab of FORMAT_TABS) {
      const panel = panelRefs.current[tab.key];
      if (!panel) continue;
      if (tab.key === activeFormat) {
        panel.removeAttribute("hidden");
      } else {
        panel.setAttribute("hidden", "until-found");
      }
      const onBeforeMatch = () => {
        setActiveFormat(tab.key);
      };
      panel.addEventListener("beforematch", onBeforeMatch);
      cleanups.push(() => panel.removeEventListener("beforematch", onBeforeMatch));
    }
    return () => {
      for (const fn of cleanups) fn();
    };
  }, [activeFormat, doc]);

  const onTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % FORMAT_TABS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + FORMAT_TABS.length) % FORMAT_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = FORMAT_TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const nextKey = FORMAT_TABS[nextIndex]!.key;
    setActiveFormat(nextKey);
    setCopied("");
    tabRefs.current[nextKey]?.focus();
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${label} citation copied`);
    } catch {
      setCopied("Clipboard unavailable — select text to copy");
    }
  };

  const handleSave = () => {
    if (!doc) return;
    addStoryboardItem({
      kind: "document",
      sourceId: doc.id,
      title: doc.title,
      href: `/document/${encodeURIComponent(doc.id)}`,
      date: doc.date,
      context: doc.collectionName ?? doc.agency,
    });
    setSaved(true);
  };

  const dialogProps = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      className="citation-drawer"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      {...dialogProps}
    >
      {doc && citations && (
        <>
          <div className="citation-drawer-head">
            <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
              <span className="eyebrow">{doc.id}</span>
              <h2 id={titleId} className="dialog-title">
                {doc.title}
              </h2>
            </div>
            <button
              type="button"
              className="citation-drawer-close"
              aria-label="Close citation preview"
              onClick={() => dialogRef.current?.close()}
            >
              ✕
            </button>
          </div>

          <div className="citation-drawer-body">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Badge tone={doc.hasExtractedText ? "high" : "muted"} size="sm">
                {doc.hasExtractedText ? "Extracted text" : "Metadata only"}
              </Badge>
              {doc.documentType && (
                <Badge tone="neutral" size="sm">
                  {doc.documentType}
                </Badge>
              )}
              {doc.agency && (
                <Badge tone="outline" size="sm">
                  {doc.agency}
                </Badge>
              )}
            </div>

            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto minmax(0, 1fr)",
                columnGap: 14,
                rowGap: 6,
                margin: 0,
                fontSize: "0.84rem",
              }}
            >
              {doc.collectionName && (
                <>
                  <dt className="muted">Collection</dt>
                  <dd style={{ margin: 0 }}>{doc.collectionName}</dd>
                </>
              )}
              {(doc.dateLabel || doc.date) && (
                <>
                  <dt className="muted">Date</dt>
                  <dd style={{ margin: 0 }} className="num">
                    {doc.dateLabel || formatDate(doc.date)}
                  </dd>
                </>
              )}
              {doc.citationNote && (
                <>
                  <dt className="muted">Provenance</dt>
                  <dd style={{ margin: 0 }}>{doc.citationNote}</dd>
                </>
              )}
            </dl>

            <section aria-label="Bounded preview excerpt">
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                Preview ({doc.previewExcerpt.length} / 320 chars)
              </div>
              <p
                style={{
                  padding: "12px 14px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--surface)",
                  fontSize: "0.88rem",
                  lineHeight: 1.55,
                  color: "var(--text)",
                }}
              >
                {doc.previewExcerpt}
              </p>
              <p className="muted" style={{ fontSize: "0.76rem", marginTop: 6 }}>
                Preview served from checked-in metadata with zero live warehouse query.
                Appearance in a record is not an accusation.
              </p>
            </section>

            <section aria-label="Formatted citations">
              <div
                role="tablist"
                aria-label="Citation style"
                className="mwg-tablist"
              >
                {FORMAT_TABS.map((tab, index) => {
                  const selected = activeFormat === tab.key;
                  return (
                    <button
                      key={tab.key}
                      ref={(el) => {
                        tabRefs.current[tab.key] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`${idBase}-tab-${tab.key}`}
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      className="mwg-tab"
                      onClick={() => {
                        setActiveFormat(tab.key);
                        setCopied("");
                      }}
                      onKeyDown={(e) => onTabKeyDown(e, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {FORMAT_TABS.map((tab) => {
                const selected = activeFormat === tab.key;
                const citationText = citations[tab.key];
                return (
                  <div
                    key={tab.key}
                    ref={(el) => {
                      panelRefs.current[tab.key] = el;
                    }}
                    role="tabpanel"
                    aria-labelledby={`${idBase}-tab-${tab.key}`}
                    tabIndex={selected ? 0 : undefined}
                  >
                    <div className="mwg-tabpanel-inner">
                      <p
                        style={{
                          padding: "10px 12px",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--surface)",
                          fontFamily: "var(--font-mono)",
                          fontSize: "0.76rem",
                          lineHeight: 1.5,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {citationText}
                      </p>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          marginTop: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleCopy(citationText, tab.label)}
                          style={{
                            padding: "6px 12px",
                            border: "1px solid var(--border-strong)",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Copy {tab.label}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div
                role="status"
                aria-live="polite"
                className="muted"
                style={{ fontSize: "0.76rem", minHeight: "1.1em", marginTop: 6 }}
              >
                {copied}
              </div>
            </section>

            <div
              style={{
                display: "grid",
                gap: 8,
                paddingTop: 8,
                borderTop: "1px solid var(--border)",
              }}
            >
              {!isResolvable && (
                <p
                  className="muted"
                  style={{ fontSize: "0.78rem", lineHeight: 1.45, margin: 0 }}
                >
                  Full record page unavailable in this data mode
                  {safeExternalUrl
                    ? " — use the official external source link below."
                    : " (archived seed reference)."}
                </p>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  aria-pressed={saved}
                  onClick={handleSave}
                  style={{
                    padding: "8px 14px",
                    border: saved ? "1px solid var(--accent)" : "1px solid var(--border-strong)",
                    borderRadius: "var(--radius-sm)",
                    background: saved ? "var(--accent-soft)" : "var(--surface)",
                    color: "var(--text)",
                    fontSize: "0.84rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {saved ? "Saved to brief & tray" : "Save to brief"}
                </button>
                {isResolvable && (
                  <Link
                    prefetch={false}
                    href={`/document/${encodeURIComponent(doc.id)}`}
                    style={{
                      padding: "8px 14px",
                      border: "1px solid var(--text)",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--text)",
                      color: "var(--bg)",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    Open full record →
                  </Link>
                )}
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "8px 12px",
                      border: isResolvable
                        ? "1px solid var(--border-strong)"
                        : "1px solid var(--text)",
                      borderRadius: "var(--radius-sm)",
                      background: isResolvable ? "var(--surface)" : "var(--text)",
                      color: isResolvable ? "var(--link)" : "var(--bg)",
                      fontSize: "0.82rem",
                      fontWeight: isResolvable ? 500 : 600,
                      textDecoration: "none",
                    }}
                  >
                    Official source ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
