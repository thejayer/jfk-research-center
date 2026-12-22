"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import type { CryptonymEntry } from "@/lib/api-types";
import { useClickOutside } from "@/lib/use-click-outside";

const CLOSE_DELAY_MS = 150;
const VIEWPORT_MARGIN_PX = 16;

/**
 * Detects cryptonym tokens in `text` and wraps each one in a small
 * popover that, on hover, focus, or click, surfaces the canonical meaning,
 * status, and first public source from jfk_curated.cryptonym_glossary.
 *
 * Tokens are detected with the prefix-anchored CIA cryptonym shape
 * (AM, LI, ZR, LC, KU, OD, PB, MH, HT, GP) followed by 3+ uppercase
 * letters and an optional `-N` suffix. The match is intersected with
 * the supplied glossary so unknown tokens are left as plain text.
 *
 * Rendered inline. Safe to use anywhere a string of curated prose
 * appears (Open Questions thread cards, AI summary panels, etc.).
 */
export function CryptonymMention({
  text,
  glossary,
}: {
  text: string;
  glossary: CryptonymEntry[];
}) {
  const lookup = useMemo(() => {
    const m = new Map<string, CryptonymEntry>();
    for (const c of glossary) m.set(c.cryptonym.toUpperCase(), c);
    return m;
  }, [glossary]);

  const segments = useMemo(
    () => (lookup.size === 0 ? [] : splitOnCryptonyms(text, lookup)),
    [text, lookup],
  );

  if (lookup.size === 0) return <>{text}</>;

  return (
    <>
      {segments.map((seg, i) =>
        seg.kind === "text" ? (
          <span key={i}>{seg.value}</span>
        ) : (
          <CryptonymPopover key={i} entry={seg.entry} token={seg.value} />
        ),
      )}
    </>
  );
}

type Segment =
  | { kind: "text"; value: string }
  | { kind: "crypto"; value: string; entry: CryptonymEntry };

const TOKEN_RE = /\b(AM|LI|ZR|LC|KU|OD|PB|MH|HT|GP)[A-Z]{3,}(?:-\d+)?\b/g;

function splitOnCryptonyms(
  text: string,
  lookup: Map<string, CryptonymEntry>,
): Segment[] {
  const out: Segment[] = [];
  let lastIndex = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const tok = m[0];
    const entry = lookup.get(tok.toUpperCase());
    if (!entry) continue;
    const start = m.index ?? 0;
    if (start > lastIndex) {
      out.push({ kind: "text", value: text.slice(lastIndex, start) });
    }
    out.push({ kind: "crypto", value: tok, entry });
    lastIndex = start + tok.length;
  }
  if (lastIndex < text.length) {
    out.push({ kind: "text", value: text.slice(lastIndex) });
  }
  return out;
}

function CryptonymPopover({
  entry,
  token,
}: {
  entry: CryptonymEntry;
  token: string;
}) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const openedAtRef = useRef(0);
  const openRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openPopover = useCallback(() => {
    if (suppressFocusOpenRef.current) return;
    clearCloseTimer();
    if (!openRef.current) {
      openedAtRef.current = Date.now();
      openRef.current = true;
      setOpen(true);
    }
  }, [clearCloseTimer]);

  const closeNow = useCallback(() => {
    clearCloseTimer();
    openRef.current = false;
    setOpen(false);
  }, [clearCloseTimer]);

  const closeAndRestoreFocus = useCallback(() => {
    suppressFocusOpenRef.current = true;
    closeNow();
    try {
      triggerRef.current?.focus();
    } finally {
      suppressFocusOpenRef.current = false;
    }
  }, [closeNow]);

  const scheduleClose = useCallback(() => {
    if (wrapperRef.current?.contains(document.activeElement)) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (wrapperRef.current?.contains(document.activeElement)) return;
      openRef.current = false;
      setOpen(false);
    }, CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  useClickOutside(wrapperRef, open, closeNow);

  useLayoutEffect(() => {
    if (!open) return;
    const clampToViewport = () => {
      const el = popoverRef.current;
      if (!el) return;
      el.style.setProperty("--popover-shift-x", "0px");
      const rect = el.getBoundingClientRect();
      const maxRight = window.innerWidth - VIEWPORT_MARGIN_PX;
      let shiftX = 0;
      if (rect.right > maxRight) shiftX -= rect.right - maxRight;
      if (rect.left + shiftX < VIEWPORT_MARGIN_PX) {
        shiftX += VIEWPORT_MARGIN_PX - (rect.left + shiftX);
      }
      el.style.setProperty("--popover-shift-x", `${Math.round(shiftX)}px`);
    };
    clampToViewport();
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, [open]);

  const statusLabel =
    entry.status === "declassified"
      ? "Declassified"
      : entry.status === "partial"
        ? "Partial"
        : "Unresolved";

  return (
    <span
      ref={wrapperRef}
      className="cryptonym"
      onMouseEnter={openPopover}
      onMouseLeave={scheduleClose}
      onFocus={openPopover}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          closeNow();
        }
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeAndRestoreFocus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="cryptonym-trigger"
        aria-controls={open ? popoverId : undefined}
        aria-expanded={open}
        onClick={() => {
          clearCloseTimer();
          if (openRef.current && Date.now() - openedAtRef.current < 400) {
            return;
          }
          if (openRef.current) closeNow();
          else openPopover();
        }}
      >
        {token}
      </button>
      {open && (
        <span
          ref={popoverRef}
          id={popoverId}
          role="region"
          aria-label={`${entry.cryptonym} definition`}
          className="cryptonym-popover"
        >
          <span className="cryptonym-popover-head">
            <span className="cryptonym-popover-token">{entry.cryptonym}</span>
            <span
              className={`cryptonym-status cryptonym-status-${entry.status}`}
            >
              {statusLabel}
            </span>
            <button
              type="button"
              className="cryptonym-popover-close"
              aria-label={`Close ${entry.cryptonym} definition`}
              onClick={closeAndRestoreFocus}
            >
              <span aria-hidden="true">×</span>
            </button>
          </span>
          <span className="cryptonym-popover-body">{entry.meaning}</span>
          {entry.firstPublicSource && (
            <span className="cryptonym-popover-source">
              First publicly identified in: {entry.firstPublicSource}
            </span>
          )}
          {entry.relatedEntityIds.length > 0 && (
            <span className="cryptonym-popover-related">
              Related:&nbsp;
              {entry.relatedEntityIds.map((id, i) => (
                <span key={id}>
                  {i > 0 && ", "}
                  <Link prefetch={false} href={`/entity/${encodeURIComponent(id)}`}>
                    {id}
                  </Link>
                </span>
              ))}
            </span>
          )}
          <Link
            prefetch={false}
            href={`/glossary#${encodeURIComponent(entry.cryptonym)}`}
            className="cryptonym-popover-glossary"
          >
            View in glossary →
          </Link>
        </span>
      )}
    </span>
  );
}
