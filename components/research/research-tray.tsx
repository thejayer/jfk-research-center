"use client";

import { createPortal } from "react-dom";
import { downloadEvidence } from "@/lib/evidence-export";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  clearSavedResearchItems,
  listSavedResearchItems,
  removeSavedResearchItem,
  savedResearchTypeLabel,
  type SavedResearchItem,
} from "@/lib/saved-research";

export function ResearchTray() {
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SavedResearchItem[]>([]);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    const sync = () => setItems(listSavedResearchItems());
    sync();
    window.addEventListener("jfkrc:saved-research-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("jfkrc:saved-research-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        triggerButtonRef.current?.focus();
        setFilter("");
        setMessage("");
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    closeButtonRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!panelRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const counts = useMemo(() => {
    const next = new Map<SavedResearchItem["type"], number>();
    for (const item of items) {
      next.set(item.type, (next.get(item.type) ?? 0) + 1);
    }
    return next;
  }, [items]);

  const active = Array.from(counts.keys()).find(type => type === filter);
  const visible = active ? items.filter(item => item.type === active) : items;
  const savedItemLabel = `${items.length} saved ${items.length === 1 ? "item" : "items"}`;

  return (
    <>
      <button
        ref={triggerButtonRef}
        type="button"
        className="research-tray-trigger"
        aria-label={`Research tray, ${savedItemLabel}`}
        aria-controls={open ? "research-tray-dialog" : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <BookmarkIcon />
        <span>Research tray </span>
        <strong aria-hidden="true">{mounted ? items.length : 0}</strong>
      </button>

      {open && createPortal(
        <div
          className="research-tray-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <aside
            id="research-tray-dialog"
            ref={panelRef}
            className="research-tray-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="research-tray-title"
          >
            <div className="research-tray-header">
              <div>
                <div className="eyebrow">Saved work</div>
                <h2 id="research-tray-title">Research tray</h2>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                className="research-tray-icon-button"
                aria-label="Close research tray"
                onClick={() => setOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>

            {items.length > 0 ? (
              <>
                <div className="research-tray-summary" role="group" aria-label="Filter saved items">
                  <button type="button" aria-pressed={!active} onClick={() => setFilter("")}>All ({items.length})</button>
                  {Array.from(counts.entries()).map(([type, count]) => (
                    <button key={type} type="button" aria-pressed={active === type}
                      onClick={() => setFilter(type)}>
                      {savedResearchTypeLabel(type)} ({count})
                    </button>
                  ))}
                </div>
                <ul className="research-tray-list">
                  {visible.map((item) => (
                    <li key={item.id} className="research-tray-item">
                      <Link prefetch={false} href={item.href} onClick={() => setOpen(false)}>
                        <span className="research-tray-item-type">
                          {savedResearchTypeLabel(item.type)}
                        </span>
                        <span className="research-tray-item-title">{item.title}</span>
                        {item.context && (
                          <span className="research-tray-item-context">
                            {item.context}
                          </span>
                        )}
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove saved item: ${item.title}`}
                        onClick={() => removeSavedResearchItem(item.id)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="research-tray-export">
                  <button type="button" className="research-tray-brief-link"
                    onClick={() => setMessage(downloadEvidence({ items: visible,
                      title: active ? "JFK " + savedResearchTypeLabel(active) + " collection" : "JFK research collection",
                    }) ? "" : "No valid references to export.")}>
                    Download JSON ({visible.length})
                  </button>
                  <p>Includes the references shown, links and any selected excerpts. Build a brief to select and reorder sources from the full tray.</p>
                  {message && <p role="alert">{message}</p>}
                </div>
                <div className="research-tray-actions">
                  <Link
                    prefetch={false}
                    href="/research/brief"
                    className="research-tray-brief-link"
                    onClick={() => setOpen(false)}
                  >
                    Build brief
                  </Link>
                  <button
                    type="button"
                    className="research-tray-clear"
                    onClick={() => { if (window.confirm("Remove all saved items from this browser?")) clearSavedResearchItems(); }}
                  >
                    Clear all
                  </button>
                </div>
              </>
            ) : (
              <div className="research-tray-empty">
                <h3>No saved items yet</h3>
                <p>
                  Save documents, evidence, entities, topics, timeline events,
                  and open questions while you move through the archive.
                </p>
                <Link prefetch={false} href="/search" onClick={() => setOpen(false)}>
                  Start with search
                </Link>
              </div>
            )}
          </aside>
        </div>, document.body
      )}
    </>
  );
}

function BookmarkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.75 2.75h6.5v10.5L8 11.1l-3.25 2.15V2.75Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 5l10 10M15 5 5 15"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
