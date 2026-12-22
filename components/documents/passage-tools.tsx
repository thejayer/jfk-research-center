"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HighlightedText } from "@/components/ui/highlighted-text";
import {
  extractQueryFromReturnSearch,
  maxMatches,
  maxQuote,
  passageMatches,
  passageReference,
} from "@/lib/passage-search";
import { SaveResearchButton } from "@/components/research/save-research-button";
import styles from "./document-reader.module.css";

export function PassageTools({ id, title, text, order, label, terms }: {
  id: string; title: string; text: string; order: number; label: string; terms: string[];
}) {
  const body = useRef<HTMLParagraphElement>(null);
  const editedRef = useRef(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const hits = useMemo(() => passageMatches(text, query), [text, query]);
  const count = Math.min(hits.length, maxMatches);
  const length = query.trim().length;

  useEffect(() => {
    if (editedRef.current) return;
    const initialQuery = extractQueryFromReturnSearch(window.location.search);
    if (initialQuery) setQuery(initialQuery);
  }, []);

  useEffect(() => {
    const capture = () => {
      const el = body.current;
      const selected = window.getSelection();
      if (!el || !selected || selected.isCollapsed || selected.rangeCount !== 1) return;
      const range = selected.getRangeAt(0);
      if (!el.contains(range.startContainer) || !el.contains(range.endContainer)) return;
      const before = range.cloneRange();
      before.selectNodeContents(el);
      before.setEnd(range.startContainer, range.startOffset);
      const start = before.toString().length;
      const value = range.toString();
      if (value.trim() && text.slice(start, start + value.length) === value) {
        setSelection([start, start + value.length]);
      }
    };
    document.addEventListener("selectionchange", capture);
    return () => document.removeEventListener("selectionchange", capture);
  }, [text]);

  function move(delta: number) {
    if (!count) return;
    const next = (index + count + delta) % count;
    setIndex(next);
    body.current?.querySelectorAll("mark")[next]?.scrollIntoView({ block: "center" });
  }

  const tooLong = selection && selection[1] - selection[0] > maxQuote;
  const item = useMemo(() => passageReference(id, title, order, label, text, tooLong ? null : selection),
    [id, title, order, label, text, selection, tooLong]);

  return (
    <>
      <div className={styles.find} role="search" aria-label="Transcript chunk">
        <input type="search" aria-label="Find in this chunk" placeholder="Find in this chunk"
          maxLength={160} value={query} onChange={e => {
            editedRef.current = true;
            setQuery(e.target.value);
            setIndex(0);
            setSelection(null);
          }} onKeyDown={e => {
            if (e.key === "Enter") { e.preventDefault(); move(e.shiftKey ? -1 : 1); }
          }} />
        <span role="status">{length ? count ? (index + 1) + " of " + count +
          (hits.length > maxMatches ? "+" : "") : "No matches" : ""}</span>
        <button type="button" disabled={!count} aria-label="Previous match" onClick={() => move(-1)}>↑</button>
        <button type="button" disabled={!count} aria-label="Next match" onClick={() => move(1)}>↓</button>
      </div>
      {length && count > 0 ? (
        <p ref={body} className={styles.ocrFullPageText}>
          {hits.slice(0, count).map((start, i) => [
            text.slice(i ? hits[i - 1] + length : 0, start),
            <mark key={start} aria-current={index === i ? "true" : undefined}>{text.slice(start, start + length)}</mark>,
          ])}
          {text.slice(count ? hits[count - 1] + length : 0)}
        </p>
      ) : (
        <p ref={body} className={styles.ocrFullPageText}>
          <HighlightedText text={text} terms={terms} />
        </p>
      )}
      <div className={styles.clip} role="group" aria-label="Transcript evidence">
        <div>
          <strong>{selection ? "Selected passage" : "Save this chunk"}</strong>
          {selection && !tooLong && <blockquote>{text.slice(...selection)}</blockquote>}
          <div className="muted" role="status">
            {tooLong ? "Select up to " + maxQuote + " characters." : selection
              ? "This excerpt and its source link will be included in your exports."
              : "Save a link or select up to " + maxQuote + " characters above to include an excerpt."}
          </div>
        </div>
        {selection && <button type="button" onClick={() => {
          window.getSelection()?.removeAllRanges();
          setSelection(null);
        }}>Clear selection</button>}
        {!tooLong && <SaveResearchButton key={item.sourceId} item={item} compact />}
      </div>
    </>
  );
}
