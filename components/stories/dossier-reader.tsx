"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  addStoryboardItem,
  isItemInStoryboard,
  STORYBOARD_CHANGE_EVENT,
} from "@/lib/jfk-storyboard";
import {
  JFK_TIMELINE_EVENTS,
  JFK_TRACK_BY_ID,
  type JfkTrackId,
} from "@/lib/jfk-timeline-tracks";
import type {
  ArchiveDataMode,
  DocumentPreviewRef,
  TopicDossier,
} from "@/lib/story-contracts";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { CitationDrawer } from "./citation-drawer";
import { CitedProse } from "./cited-prose";
import { TrackMarker } from "./track-marker";

export function DossierReader({
  dossier,
  dataMode = "warehouse",
}: {
  dossier: TopicDossier<JfkTrackId>;
  dataMode?: ArchiveDataMode;
}) {
  const [activeDoc, setActiveDoc] = useState<DocumentPreviewRef | null>(null);
  const [saved, setSaved] = useState(false);

  const eventTitleById = useMemo(
    () =>
      Object.fromEntries(
        JFK_TIMELINE_EVENTS.map((ev) => [ev.id, ev.title]),
      ),
    [],
  );

  const linkedEvents = useMemo(
    () =>
      JFK_TIMELINE_EVENTS.filter((ev) => dossier.eventIds.includes(ev.id)),
    [dossier.eventIds],
  );

  useEffect(() => {
    const sync = () => setSaved(isItemInStoryboard("topic", dossier.slug));
    sync();
    window.addEventListener(STORYBOARD_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STORYBOARD_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [dossier.slug]);

  const primaryTrack = JFK_TRACK_BY_ID[dossier.primaryTrackId];

  const handleSaveDossier = () => {
    addStoryboardItem({
      kind: "topic",
      sourceId: dossier.slug,
      title: dossier.title,
      href: `/topic/${encodeURIComponent(dossier.slug)}`,
      date: dossier.updatedAt,
      context: `Dossier · ${dossier.chapters.length} chapters`,
    });
    setSaved(true);
  };

  return (
    <section aria-label="Curated topic dossier" style={{ marginTop: 44 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 16,
          paddingBottom: 18,
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ maxWidth: "70ch", display: "grid", gap: 10 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Badge tone="accent" size="sm">
              Chaptered dossier · {dossier.chapters.length} chapters
            </Badge>
            <Badge tone="outline" size="sm">
              <TrackMarker
                shape={primaryTrack.markerShape}
                color={`var(${primaryTrack.cssVar})`}
                size={9}
              />
              {primaryTrack.shortLabel} track
            </Badge>
          </div>
          <h2
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(1.35rem, 1.1rem + 0.7vw, 1.85rem)",
            }}
          >
            Editorial reading guide
          </h2>
          <p style={{ fontSize: "0.98rem", lineHeight: 1.6, color: "var(--text)", margin: 0 }}>
            {dossier.lead}
          </p>
          <p className="muted" style={{ fontSize: "0.82rem", lineHeight: 1.5, margin: 0 }}>
            {dossier.scopeNote}
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            aria-pressed={saved}
            onClick={handleSaveDossier}
            style={{
              padding: "8px 13px",
              border: saved ? "1px solid var(--accent)" : "1px solid var(--border-strong)",
              borderRadius: "var(--radius-sm)",
              background: saved ? "var(--accent-soft)" : "var(--surface)",
              color: "var(--text)",
              fontSize: "0.83rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {saved ? "Saved to brief" : "Save dossier to brief"}
          </button>
          {dossier.featuredStorySlug && (
            <Link
              prefetch={false}
              href={`/stories/${encodeURIComponent(dossier.featuredStorySlug)}`}
              style={{
                padding: "8px 13px",
                border: "1px solid var(--text)",
                borderRadius: "var(--radius-sm)",
                background: "var(--text)",
                color: "var(--bg)",
                fontSize: "0.83rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Open guided story →
            </Link>
          )}
        </div>
      </div>

      <div className="dossier-shell">
        <nav aria-label="Dossier chapters" className="dossier-rail">
          <div className="eyebrow">Chapters</div>
          <ol className="dossier-rail-list">
            {dossier.chapters.map((chapter) => (
              <li key={chapter.id}>
                <a href={`#${encodeURIComponent(chapter.id)}`} className="dossier-rail-link">
                  {chapter.number}. {chapter.title}
                </a>
              </li>
            ))}
            {dossier.openTensions.length > 0 && (
              <li>
                <a href="#dossier-open-tensions" className="dossier-rail-link">
                  Open tensions ({dossier.openTensions.length})
                </a>
              </li>
            )}
            {linkedEvents.length > 0 && (
              <li>
                <a href="#dossier-timeline" className="dossier-rail-link">
                  Timeline anchors ({linkedEvents.length})
                </a>
              </li>
            )}
          </ol>
          <div style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}>
            <Link
              prefetch={false}
              href="/research/brief"
              style={{ fontSize: "0.8rem", fontWeight: 600 }}
            >
              Open research brief →
            </Link>
          </div>
        </nav>

        <div style={{ display: "grid", gap: 20, minWidth: 0 }}>
          {dossier.chapters.map((chapter) => (
            <article
              key={chapter.id}
              id={chapter.id}
              className="dossier-chapter"
            >
              <div style={{ display: "grid", gap: 6 }}>
                <span className="eyebrow">Chapter {chapter.number}</span>
                <h3
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "1.28rem",
                    lineHeight: 1.25,
                    margin: 0,
                  }}
                >
                  {chapter.title}
                </h3>
                <p className="muted" style={{ fontSize: "0.88rem", margin: 0 }}>
                  {chapter.summary}
                </p>
              </div>

              <CitedProse
                paragraphs={chapter.prose}
                documentRefs={dossier.documentRefs}
                onSelectDocument={setActiveDoc}
                eventTitleById={eventTitleById}
              />

              {chapter.keyTakeaways && chapter.keyTakeaways.length > 0 && (
                <div
                  style={{
                    borderTop: "1px dashed var(--border)",
                    paddingTop: 10,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <span className="eyebrow">Key archival takeaways</span>
                  <CitedProse
                    paragraphs={chapter.keyTakeaways}
                    documentRefs={dossier.documentRefs}
                    onSelectDocument={setActiveDoc}
                    eventTitleById={eventTitleById}
                  />
                </div>
              )}

              {chapter.documentIds.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                    paddingTop: 10,
                    borderTop: "1px solid var(--border)",
                    alignItems: "center",
                  }}
                >
                  <span className="eyebrow" style={{ marginRight: 4 }}>
                    Inspect records:
                  </span>
                  {chapter.documentIds.map((docId) => {
                    const ref = Object.hasOwn(dossier.documentRefs, docId)
                      ? dossier.documentRefs[docId]
                      : undefined;
                    if (!ref) return null;
                    return (
                      <button
                        key={docId}
                        type="button"
                        className="cite-chip cite-token-btn"
                        onClick={() => setActiveDoc(ref)}
                      >
                        {docId}
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          ))}

          {dossier.openTensions.length > 0 && (
            <section
              id="dossier-open-tensions"
              aria-label="Open tensions and coverage notes"
              className="dossier-chapter"
            >
              <span className="eyebrow">Open tensions</span>
              <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", margin: 0 }}>
                What remains incomplete or contested
              </h3>
              <div style={{ display: "grid", gap: 12 }}>
                {dossier.openTensions.map((tension) => (
                  <div
                    key={tension.id}
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-sm)",
                      padding: "12px 14px",
                      background: "var(--bg)",
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        gap: 8,
                        alignItems: "center",
                      }}
                    >
                      <strong style={{ fontSize: "0.92rem" }}>{tension.title}</strong>
                      <Badge
                        tone={tension.status === "documented" ? "neutral" : "muted"}
                        size="sm"
                      >
                        {tension.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <CitedProse
                      paragraphs={[tension.summary]}
                      documentRefs={dossier.documentRefs}
                      onSelectDocument={setActiveDoc}
                      eventTitleById={eventTitleById}
                    />
                    {tension.documentIds.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                        {tension.documentIds.map((docId) => {
                          const ref = Object.hasOwn(dossier.documentRefs, docId)
                            ? dossier.documentRefs[docId]
                            : undefined;
                          if (!ref) return null;
                          return (
                            <button
                              key={docId}
                              type="button"
                              className="cite-chip cite-token-btn"
                              onClick={() => setActiveDoc(ref)}
                            >
                              {docId}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {linkedEvents.length > 0 && (
            <section
              id="dossier-timeline"
              aria-label="Linked timeline anchors"
              className="dossier-chapter"
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 10,
                  alignItems: "center",
                }}
              >
                <div>
                  <span className="eyebrow">Chronology</span>
                  <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
                    Timeline anchors in this dossier
                  </h3>
                </div>
                <Link
                  prefetch={false}
                  href="/timeline"
                  style={{ fontSize: "0.82rem", fontWeight: 600 }}
                >
                  Open 5-track timeline →
                </Link>
              </div>
              <ol
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "grid",
                  gap: 8,
                }}
              >
                {linkedEvents.map((ev) => {
                  const track = JFK_TRACK_BY_ID[ev.trackId];
                  return (
                    <li
                      key={ev.id}
                      style={{
                        display: "grid",
                        gap: 4,
                        padding: "10px 12px",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg)",
                      }}
                    >
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <TrackMarker
                          shape={track.markerShape}
                          color={`var(${track.cssVar})`}
                          size={9}
                        />
                        <span className="muted num" style={{ fontSize: "0.78rem" }}>
                          {formatDate(ev.date)}
                          {ev.timeLocal ? ` · ${ev.timeLocal}` : ""}
                        </span>
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 600,
                            color: `var(${track.cssVar})`,
                          }}
                        >
                          {track.shortLabel}
                        </span>
                      </div>
                      <Link
                        prefetch={false}
                        href={`/timeline?view=list#${encodeURIComponent(ev.id)}`}
                        style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--text)" }}
                      >
                        {ev.title}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </div>
      </div>

      <CitationDrawer
        doc={activeDoc}
        onClose={() => setActiveDoc(null)}
        dataMode={dataMode}
      />
    </section>
  );
}
