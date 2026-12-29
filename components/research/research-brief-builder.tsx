"use client";

import { downloadEvidence } from "@/lib/evidence-export";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  filterExistingIds,
  mergeOrderedIds,
  moveItem,
  orderItems,
  readDraft,
  toggleSelected,
  writeDraft,
} from "@/lib/research-brief-builder-state";
import {
  formatResearchBriefMarkdown,
  formatResearchBriefPlainText,
  normalizeResearchBriefItems,
} from "@/lib/research-brief";
import {
  buildStoryboardHashResultFromSavedItems,
  importStoryboardHashToSavedResearch,
} from "@/lib/jfk-storyboard";
import {
  listSavedResearchItems,
  removeSavedResearchItem,
  savedResearchTypeLabel,
  type SavedResearchItem,
} from "@/lib/saved-research";
import styles from "./research-brief-builder.module.css";

export function ResearchBriefBuilder() {
  const [mounted, setMounted] = useState(false);
  const [items, setItems] = useState<SavedResearchItem[]>([]);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState("JFK research brief");
  const [question, setQuestion] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [shareInput, setShareInput] = useState("");
  const [hashNotice, setHashNotice] = useState("");

  useEffect(() => {
    setMounted(true);
    const saved = listSavedResearchItems();
    const draft = readDraft();
    setItems(saved);
    setOrderedIds(mergeOrderedIds(saved, draft?.orderedIds ?? []));
    const draftSelectedIds =
      draft?.selectedIds !== undefined
        ? draft.selectedIds
        : saved.map((item) => item.id);
    setSelectedIds(new Set(filterExistingIds(saved, draftSelectedIds)));
    if (draft) {
      setTitle(draft.title || "JFK research brief");
      setQuestion(draft.question);
      setNotes(draft.notes);
    }

    if (window.location.hash.startsWith("#sb=v1.")) {
      setHashNotice(window.location.hash);
    }

    const sync = () => {
      const next = listSavedResearchItems();
      setItems(next);
      setOrderedIds((current) => mergeOrderedIds(next, current));
      setSelectedIds((current) => {
        const nextIds = new Set(next.map((item) => item.id));
        return new Set([...current].filter((id) => nextIds.has(id)));
      });
    };
    window.addEventListener("jfkrc:saved-research-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("jfkrc:saved-research-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const orderedItems = useMemo(
    () => orderItems(items, orderedIds),
    [items, orderedIds],
  );
  const selectedItems = useMemo(
    () => orderedItems.filter((item) => selectedIds.has(item.id)),
    [orderedItems, selectedIds],
  );
  const briefItems = useMemo(
    () => normalizeResearchBriefItems(selectedItems),
    [selectedItems],
  );
  const markdown = useMemo(
    () =>
      formatResearchBriefMarkdown({
        title,
        question,
        notes,
        items: selectedItems,
      }),
    [title, question, notes, selectedItems],
  );
  const plainText = useMemo(
    () =>
      formatResearchBriefPlainText({
        title,
        question,
        notes,
        items: selectedItems,
      }),
    [title, question, notes, selectedItems],
  );

  useEffect(() => {
    if (!mounted) return;
    writeDraft({
      title,
      question,
      notes,
      orderedIds,
      selectedIds: [...selectedIds],
    });
  }, [mounted, title, question, notes, orderedIds, selectedIds]);

  const handleCopyShareLink = async () => {
    const { hash, truncatedCount } = buildStoryboardHashResultFromSavedItems(
      title,
      selectedItems,
    );
    const url = `${window.location.origin}/research/brief${hash}`;
    const msg =
      truncatedCount > 0
        ? `Shareable #sb=v1 link copied (truncated ${truncatedCount} item(s) to fit link limit).`
        : "Shareable #sb=v1 link copied.";
    await copyText(url, msg, setStatus);
  };

  const handleImportHash = (rawValue: string) => {
    const hashIdx = rawValue.indexOf("#sb=v1.");
    const candidate = hashIdx >= 0 ? rawValue.slice(hashIdx) : rawValue.trim();
    const result = importStoryboardHashToSavedResearch(candidate);
    if (!result) {
      setStatus("Invalid or unsafe #sb=v1 link. Nothing was imported.");
      return;
    }
    const nextSaved = listSavedResearchItems();
    setItems(nextSaved);
    const importedTitle = result.state.title.trim();
    const hasCustomLocalTitle =
      title.trim().length > 0 && title.trim() !== "JFK research brief";
    if (
      importedTitle &&
      (importedTitle !== "JFK research brief" || !hasCustomLocalTitle)
    ) {
      setTitle(importedTitle);
    }
    setOrderedIds(mergeOrderedIds(nextSaved, orderedIds));
    setSelectedIds(new Set(nextSaved.map((item) => item.id)));
    setShareInput("");
    setHashNotice("");
    if (window.location.hash.startsWith("#sb=v1.")) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    const preservedNote =
      question.trim() || notes.trim()
        ? " Local question and notes were preserved."
        : "";
    setStatus(
      `Imported ${result.state.items.length} item(s) (${result.importedCount} new) from #sb=v1 link.${preservedNote}`,
    );
  };

  const hasItems = mounted && orderedItems.length > 0;

  return (
    <div className={`container ${styles.shell}`}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link prefetch={false} href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Research brief</span>
      </nav>

      <header className={styles.header}>
        <div>
          <div className="eyebrow">Research workspace</div>
          <h1 className={styles.title}>Build a source-backed brief.</h1>
          <p className={styles.lede}>
            Turn saved tray items into an ordered working brief with source
            links, notes, and export-ready references.
          </p>
        </div>
        <aside className={styles.stats} aria-label="Brief source counts">
          <div className={styles.stat}>
            <strong>{mounted ? orderedItems.length : 0}</strong>
            <span>Saved</span>
          </div>
          <div className={styles.stat}>
            <strong>{mounted ? briefItems.length : 0}</strong>
            <span>Selected</span>
          </div>
        </aside>
      </header>

      {hashNotice && (
        <section
          aria-label="Incoming shareable brief link"
          style={{
            marginBottom: 20,
            padding: "14px 16px",
            border: "1px solid var(--accent)",
            borderRadius: "var(--radius-sm)",
            background: "var(--accent-soft)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span style={{ fontSize: "0.88rem" }}>
            A shareable <code>#sb=v1</code> storyboard link was detected in the URL.
          </span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={styles.button}
              onClick={() => handleImportHash(hashNotice)}
            >
              Import shared brief
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setHashNotice("");
                window.history.replaceState(null, "", window.location.pathname + window.location.search);
              }}
            >
              Dismiss
            </button>
          </div>
        </section>
      )}

      {!hasItems ? (
        <EmptyState
          shareInput={shareInput}
          onShareInputChange={setShareInput}
          onImport={() => handleImportHash(shareInput)}
          status={status}
        />
      ) : (
        <div className={styles.workspace}>
          <section className={styles.panel} aria-labelledby="brief-setup-title">
            <div className={styles.panelHeader}>
              <div>
                <div className="eyebrow">Draft</div>
                <h2 id="brief-setup-title">Brief setup</h2>
              </div>
            </div>
            <div className={styles.fields}>
              <label className={styles.field}>
                <span>Title</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span>Question</span>
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="What does this source stack help answer?"
                />
              </label>
              <label className={styles.field}>
                <span>Working notes</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Add scope, cautions, or next checks."
                />
              </label>
            </div>

            <div style={{ marginTop: 22 }}>
              <div className={styles.panelHeader}>
                <div>
                  <div className={styles.listLabel}>Sources</div>
                </div>
                <div className={styles.sourceToolbar}>
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() =>
                      setSelectedIds(new Set(orderedItems.map((item) => item.id)))
                    }
                  >
                    Include all
                  </button>
                  <button
                    type="button"
                    className={styles.ghostButton}
                    onClick={() => setSelectedIds(new Set())}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <ul className={styles.sourceList}>
                {orderedItems.map((item, index) => {
                  const selected = selectedIds.has(item.id);
                  return (
                    <li
                      key={item.id}
                      className={styles.sourceItem}
                      data-selected={String(selected)}
                    >
                      <input
                        className={styles.checkbox}
                        type="checkbox"
                        aria-label={`Include ${item.title}`}
                        checked={selected}
                        onChange={() => toggleSelected(item.id, setSelectedIds)}
                      />
                      <div className={styles.sourceBody}>
                        <div className={styles.sourceMeta}>
                          <span className={styles.sourceType}>
                            {savedResearchTypeLabel(item.type)}
                          </span>
                          <span>{formatSavedAt(item.savedAt)}</span>
                        </div>
                        <Link prefetch={false} href={item.href} className={styles.sourceTitle}>
                          {item.title}
                        </Link>
                        {item.context ? (
                          <div className={styles.sourceContext}>{item.context}</div>
                        ) : null}
                        <div className={styles.sourceActions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => moveItem(item.id, -1, setOrderedIds)}
                            disabled={index === 0}
                          >
                            Move up
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => moveItem(item.id, 1, setOrderedIds)}
                            disabled={index === orderedItems.length - 1}
                          >
                            Move down
                          </button>
                          <button
                            type="button"
                            className={styles.dangerButton}
                            aria-label={`Remove from tray: ${item.title}`}
                            onClick={() => removeSavedResearchItem(item.id)}
                          >
                            Remove from tray
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <section className={styles.previewPanel} aria-labelledby="brief-preview-title">
            <div className={styles.previewHeader}>
              <div>
                <div className="eyebrow">Export</div>
                <h2 id="brief-preview-title">Markdown preview</h2>
              </div>
              <div className={styles.exportToolbar}>
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => copyText(markdown, "Markdown copied.", setStatus)}
                  disabled={briefItems.length === 0}
                >
                  Copy Markdown
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => copyText(plainText, "Plain text copied.", setStatus)}
                  disabled={briefItems.length === 0}
                >
                  Copy text
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => downloadMarkdown(title, markdown)}
                  disabled={briefItems.length === 0}
                >
                  Download Markdown
                </button>
                <button type="button" className={styles.secondaryButton}
                  onClick={() => setStatus(downloadEvidence({ title, question, notes, items: selectedItems })
                    ? "JSON download started." : "No valid references to export.")}
                  disabled={briefItems.length === 0}>
                  Download JSON
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => void handleCopyShareLink()}
                  disabled={briefItems.length === 0}
                >
                  Copy share link
                </button>
              </div>
            </div>
            <p className="muted">JSON includes your question, notes, and numbered source links in the order shown. Shareable <code>#sb=v1</code> links carry only normalized item references in the URL fragment with zero server upload.</p>
            <textarea
              className={styles.preview}
              value={markdown}
              readOnly
              aria-label="Generated Markdown brief"
            />
            <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
              <label className={styles.field}>
                <span>Import shared #sb=v1 link</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    value={shareInput}
                    onChange={(event) => setShareInput(event.target.value)}
                    placeholder="Paste a /research/brief#sb=v1... URL or fragment"
                    style={{ flex: "1 1 220px", minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => handleImportHash(shareInput)}
                    disabled={!shareInput.trim()}
                  >
                    Import link
                  </button>
                </div>
              </label>
            </div>
            <div className={styles.status} aria-live="polite" aria-atomic="true">
              {status}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function EmptyState({
  shareInput,
  onShareInputChange,
  onImport,
  status,
}: {
  shareInput: string;
  onShareInputChange: (value: string) => void;
  onImport: () => void;
  status: string;
}) {
  return (
    <section className={styles.empty} aria-labelledby="empty-brief-title">
      <div className="eyebrow">No saved sources</div>
      <h2 id="empty-brief-title">Save a few records first.</h2>
      <p>
        The brief builder reads from the local research tray, so documents,
        media, entities, evidence, topics, timeline events, and questions can
        become source entries here.
      </p>
      <div className={styles.trayActions}>
        <Link prefetch={false} href="/search" className={styles.button}>
          Search records
        </Link>
        <Link prefetch={false} href="/stories" className={styles.secondaryButton}>
          Guided stories
        </Link>
        <Link prefetch={false} href="/research-paths" className={styles.secondaryButton}>
          Open research paths
        </Link>
      </div>
      <div style={{ marginTop: 18, maxWidth: "56ch", display: "grid", gap: 8 }}>
        <label className={styles.field}>
          <span>Or import a shared #sb=v1 storyboard link</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              value={shareInput}
              onChange={(event) => onShareInputChange(event.target.value)}
              placeholder="Paste #sb=v1... URL or fragment"
              style={{ flex: "1 1 220px", minWidth: 0 }}
            />
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onImport}
              disabled={!shareInput.trim()}
            >
              Import link
            </button>
          </div>
        </label>
        {status && (
          <div className={styles.status} aria-live="polite" aria-atomic="true">
            {status}
          </div>
        )}
      </div>
    </section>
  );
}

async function copyText(
  text: string,
  successMessage: string,
  setStatus: (value: string) => void,
) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus(successMessage);
  } catch {
    setStatus("Copy failed. Select the preview text instead.");
  }
}

function downloadMarkdown(title: string, markdown: string) {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slugify(title || "research-brief")}.md`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function formatSavedAt(savedAt: number): string {
  const date = new Date(savedAt);
  if (Number.isNaN(date.valueOf())) return "Saved source";
  return date.toISOString().slice(0, 10);
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "research-brief";
}
