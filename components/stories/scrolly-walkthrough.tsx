"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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
  DealeySchematicLine,
  DocumentPreviewRef,
  StageFrame,
  StoryWalkthrough,
} from "@/lib/story-contracts";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { CitationDrawer } from "./citation-drawer";
import { CitedProse } from "./cited-prose";
import { TrackMarker } from "./track-marker";

const BUNDLE_LABELS: ReadonlyArray<{
  id: DealeySchematicLine["bundleId"];
  label: string;
}> = [
  { id: "official-baseline", label: "Official baseline" },
  { id: "files-outfit", label: "Files / Outfit" },
  { id: "fiester-plumlee", label: "Fiester / Plumlee" },
  { id: "three-team-crossfire", label: "3-team crossfire" },
];

export function ScrollyWalkthrough({
  story,
  dataMode = "warehouse",
}: {
  story: StoryWalkthrough<JfkTrackId>;
  dataMode?: ArchiveDataMode;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeDoc, setActiveDoc] = useState<DocumentPreviewRef | null>(null);
  const [saved, setSaved] = useState(false);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);

  const eventTitleById = useMemo(
    () =>
      Object.fromEntries(
        JFK_TIMELINE_EVENTS.map((ev) => [ev.id, ev.title]),
      ),
    [],
  );

  useEffect(() => {
    const sync = () => setSaved(isItemInStoryboard("story", story.slug));
    sync();
    window.addEventListener(STORYBOARD_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STORYBOARD_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [story.slug]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visible[0];
        if (!top) return;
        const idx = Number((top.target as HTMLElement).dataset.stepIndex);
        if (Number.isInteger(idx) && idx >= 0 && idx < story.steps.length) {
          setActiveIndex(idx);
        }
      },
      {
        rootMargin: "-25% 0px -45% 0px",
        threshold: [0.25, 0.5, 0.75],
      },
    );
    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [story.steps.length]);

  const jumpToStep = (index: number) => {
    const clamped = Math.max(0, Math.min(story.steps.length - 1, index));
    setActiveIndex(clamped);
    const el = stepRefs.current[clamped];
    if (el) {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
  };

  const handleSaveStory = () => {
    addStoryboardItem({
      kind: "story",
      sourceId: story.slug,
      title: story.title,
      href: `/stories/${encodeURIComponent(story.slug)}`,
      date: story.updatedAt,
      context: `Guided walkthrough · ${story.steps.length} steps`,
    });
    setSaved(true);
  };

  const activeStep = story.steps[activeIndex] ?? story.steps[0];
  if (!activeStep) {
    return (
      <p className="muted" style={{ fontSize: "0.92rem", margin: 0 }}>
        This guided walkthrough has no published steps yet.
      </p>
    );
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div className="story-scroll-progress" aria-hidden="true" />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          padding: "12px 14px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--surface)",
        }}
      >
        <nav
          aria-label="Walkthrough steps"
          style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}
        >
          {story.steps.map((step, index) => {
            const current = index === activeIndex;
            return (
              <button
                key={step.id}
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => jumpToStep(index)}
                style={{
                  padding: "5px 10px",
                  borderRadius: 999,
                  border: `1px solid ${current ? "var(--accent)" : "var(--border-strong)"}`,
                  background: current ? "var(--accent)" : "var(--bg)",
                  color: current ? "var(--bg)" : "var(--text)",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {step.stepNumber}
              </button>
            );
          })}
        </nav>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => jumpToStep(activeIndex - 1)}
            style={{
              padding: "6px 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: "0.8rem",
              opacity: activeIndex === 0 ? 0.5 : 1,
              cursor: activeIndex === 0 ? "not-allowed" : "pointer",
            }}
          >
            Previous step
          </button>
          <button
            type="button"
            disabled={activeIndex === story.steps.length - 1}
            onClick={() => jumpToStep(activeIndex + 1)}
            style={{
              padding: "6px 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: "0.8rem",
              opacity: activeIndex === story.steps.length - 1 ? 0.5 : 1,
              cursor: activeIndex === story.steps.length - 1 ? "not-allowed" : "pointer",
            }}
          >
            Next step
          </button>
          <button
            type="button"
            aria-pressed={saved}
            onClick={handleSaveStory}
            style={{
              padding: "6px 12px",
              border: saved ? "1px solid var(--accent)" : "1px solid var(--border-strong)",
              borderRadius: "var(--radius-sm)",
              background: saved ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {saved ? "Saved to brief" : "Save story"}
          </button>
        </div>
      </div>

      <div className="scrolly-grid">
        <div className="scrolly-steps">
          {story.steps.map((step, index) => {
            const isActive = index === activeIndex;
            return (
              <article
                key={step.id}
                ref={(el) => {
                  stepRefs.current[index] = el;
                }}
                data-step-index={index}
                data-active={isActive ? "true" : "false"}
                className="scrolly-step"
              >
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <Badge tone={isActive ? "accent" : "muted"} size="sm">
                    Step {step.stepNumber} of {story.steps.length}
                  </Badge>
                  <span className="eyebrow">{step.kicker}</span>
                </div>
                <h2
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: "1.28rem",
                    lineHeight: 1.25,
                    margin: 0,
                  }}
                >
                  {step.title}
                </h2>
                <CitedProse
                  paragraphs={step.prose}
                  documentRefs={story.documentRefs}
                  onSelectDocument={setActiveDoc}
                  eventTitleById={eventTitleById}
                />

                {step.citationIds.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {step.citationIds.map((docId) => {
                      const ref = Object.hasOwn(story.documentRefs, docId)
                        ? story.documentRefs[docId]
                        : undefined;
                      if (!ref) return null;
                      return (
                        <button
                          key={docId}
                          type="button"
                          className="cite-chip cite-token-btn"
                          onClick={() => setActiveDoc(ref)}
                        >
                          Inspect {docId}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="scrolly-stage-inline">
                  <StageFrameView
                    stage={step.stage}
                    documentRefs={story.documentRefs}
                    onSelectDocument={setActiveDoc}
                    eventTitleById={eventTitleById}
                  />
                </div>
              </article>
            );
          })}
        </div>

        <aside className="scrolly-stage-desktop" aria-label="Active visual stage">
          <StageFrameView
            stage={activeStep.stage}
            documentRefs={story.documentRefs}
            onSelectDocument={setActiveDoc}
            eventTitleById={eventTitleById}
          />
        </aside>
      </div>

      <CitationDrawer
        doc={activeDoc}
        onClose={() => setActiveDoc(null)}
        dataMode={dataMode}
      />
    </div>
  );
}

function DealeyPlazaSchematicView({
  stage,
}: {
  stage: Extract<StageFrame<JfkTrackId>, { kind: "dealey-plaza-schematic" }>;
}) {
  const svgTitleId = useId();
  const [selectedBundle, setSelectedBundle] = useState<
    DealeySchematicLine["bundleId"] | "all"
  >(stage.activeBundleId);

  useEffect(() => {
    setSelectedBundle(stage.activeBundleId);
  }, [stage.activeBundleId, stage.title]);

  const availableBundles = useMemo(
    () => new Set(stage.lines.map((line) => line.bundleId)),
    [stage.lines],
  );
  const unavailableBundleLabels = BUNDLE_LABELS.filter(
    (b) => !availableBundles.has(b.id),
  ).map((b) => b.label);

  const visibleLines =
    selectedBundle === "all"
      ? stage.lines
      : stage.lines.filter(
          (line) =>
            line.bundleId === "official-baseline" ||
            line.bundleId === selectedBundle,
        );

  return (
    <div className="stage-card">
      <div style={{ display: "grid", gap: 4 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span className="eyebrow">2D Schematic · Zero WebGL</span>
          <Badge tone="neutral" size="sm">
            {stage.timestampLabel}
          </Badge>
        </div>
        <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", margin: 0 }}>
          {stage.title}
        </h3>
        <p className="muted" style={{ fontSize: "0.84rem", margin: 0 }}>
          {stage.caption}
        </p>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <div
          role="group"
          aria-label="Filter Dealey Plaza hypothesis lines"
          style={{ display: "flex", flexWrap: "wrap", gap: 6 }}
        >
          {BUNDLE_LABELS.map((b) => {
            const available = availableBundles.has(b.id);
            const active = available && selectedBundle === b.id;
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={active}
                disabled={!available}
                onClick={() => {
                  if (available) setSelectedBundle(b.id);
                }}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  border: `1px ${available ? "solid" : "dashed"} ${active ? "var(--accent)" : "var(--border-strong)"}`,
                  background: active ? "var(--accent-soft)" : "var(--bg)",
                  color: "var(--text)",
                  opacity: available ? 1 : 0.6,
                  fontSize: "0.74rem",
                  fontWeight: active ? 650 : 500,
                  cursor: available ? "pointer" : "not-allowed",
                }}
              >
                {available ? b.label : `${b.label} (not plotted)`}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={selectedBundle === "all"}
            onClick={() => setSelectedBundle("all")}
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              border: `1px solid ${selectedBundle === "all" ? "var(--accent)" : "var(--border-strong)"}`,
              background: selectedBundle === "all" ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
              fontSize: "0.74rem",
              fontWeight: selectedBundle === "all" ? 650 : 500,
              cursor: "pointer",
            }}
          >
            Show all lines
          </button>
        </div>
        {unavailableBundleLabels.length > 0 && (
          <p className="muted" style={{ fontSize: "0.74rem", margin: 0 }}>
            Not plotted in this step&apos;s focused schematic:{" "}
            {unavailableBundleLabels.join(", ")}. Compare all four bundles in Step 2 or the 3D sandbox.
          </p>
        )}
      </div>

      <svg
        role="group"
        aria-labelledby={svgTitleId}
        viewBox="0 0 540 310"
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-sm)",
          background: "var(--bg)",
        }}
      >
        <title id={svgTitleId}>{stage.ariaTitle}</title>
        <desc>{stage.ariaDesc}</desc>

        {/* Schematic roads */}
        <path
          d="M 20 296 L 348 168 L 520 168"
          stroke="var(--border-strong)"
          strokeWidth={28}
          fill="none"
          strokeLinecap="round"
        />
        <line
          x1={348}
          y1={20}
          x2={348}
          y2={290}
          stroke="var(--border-strong)"
          strokeWidth={24}
        />
        <text
          x={44}
          y={270}
          fill="var(--text-muted)"
          fontSize={10}
          style={{ fontFamily: "var(--font-mono)" }}
        >
          Elm St → Triple Underpass
        </text>
        <text
          x={354}
          y={42}
          fill="var(--text-muted)"
          fontSize={10}
          style={{ fontFamily: "var(--font-mono)" }}
        >
          Houston St
        </text>

        {/* Schematic landmarks */}
        <rect
          x={196}
          y={46}
          width={106}
          height={52}
          rx={4}
          fill="var(--surface)"
          stroke="var(--text)"
          strokeWidth={1.5}
        />
        <text
          x={249}
          y={68}
          textAnchor="middle"
          fill="var(--text)"
          fontSize={11}
          fontWeight={600}
        >
          TSBD
        </text>
        <text
          x={249}
          y={84}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize={9}
        >
          6F SE Window
        </text>

        <rect
          x={404}
          y={76}
          width={96}
          height={52}
          rx={4}
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth={1.5}
        />
        <text
          x={452}
          y={100}
          textAnchor="middle"
          fill="var(--text)"
          fontSize={10.5}
          fontWeight={600}
        >
          Dal-Tex Bldg
        </text>
        <text
          x={452}
          y={114}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize={8.5}
        >
          2F alternate
        </text>

        <rect
          x={404}
          y={212}
          width={108}
          height={52}
          rx={4}
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth={1.5}
        />
        <text
          x={458}
          y={236}
          textAnchor="middle"
          fill="var(--text)"
          fontSize={10}
          fontWeight={600}
        >
          Records Bldg
        </text>
        <text
          x={458}
          y={250}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize={8.5}
        >
          Roof alternate
        </text>

        <path
          d="M 54 148 Q 112 118 176 124"
          stroke="var(--cat-operational)"
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
        <text
          x={114}
          y={112}
          textAnchor="middle"
          fill="var(--text)"
          fontSize={10}
          fontWeight={600}
        >
          Grassy Knoll Fence
        </text>

        {/* Station markers */}
        <circle cx={266} cy={222} r={6} fill="var(--surface)" stroke="var(--text)" strokeWidth={2} />
        <text x={276} y={240} fill="var(--text)" fontSize={9.5} fontWeight={600}>
          Z225
        </text>
        <circle cx={196} cy={256} r={6} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2} />
        <text x={182} y={276} fill="var(--accent)" fontSize={9.5} fontWeight={600}>
          Z313
        </text>

        {/* Sightlines */}
        {visibleLines.map((line) => (
          <g key={line.id}>
            <line
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={`var(${line.colorVar})`}
              strokeWidth={line.bundleId === "official-baseline" ? 2.6 : 2}
              strokeDasharray={line.dashed ? "6 4" : undefined}
              opacity={0.92}
            />
            <circle cx={line.x1} cy={line.y1} r={4} fill={`var(${line.colorVar})`} />
          </g>
        ))}
      </svg>

      <ul
        style={{
          margin: 0,
          padding: 0,
          listStyle: "none",
          display: "grid",
          gap: 6,
          fontSize: "0.78rem",
        }}
      >
        {visibleLines.map((line) => (
          <li
            key={line.id}
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 6,
              padding: "6px 10px",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
              background: "var(--bg)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 3,
                  background: `var(${line.colorVar})`,
                  display: "inline-block",
                }}
              />
              <strong style={{ color: "var(--text)" }}>{line.label}</strong>
            </span>
            <span className="muted">
              {line.statusNote} · {line.attribution}
            </span>
          </li>
        ))}
      </ul>

      <p className="muted" style={{ fontSize: "0.74rem", margin: 0, lineHeight: 1.45 }}>
        {stage.attributionNote}
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Link
          prefetch={false}
          href="/dealey-plaza"
          style={{
            padding: "6px 12px",
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg)",
            color: "var(--text)",
            fontSize: "0.78rem",
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Witness map →
        </Link>
        <Link
          prefetch={false}
          href={`/dealey-plaza/trajectory?preset=${encodeURIComponent(stage.activePresetId)}`}
          style={{
            padding: "6px 12px",
            border: "1px solid var(--text)",
            borderRadius: "var(--radius-sm)",
            background: "var(--text)",
            color: "var(--bg)",
            fontSize: "0.78rem",
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Open 3D sandbox ({stage.activePresetId}) →
        </Link>
      </div>
    </div>
  );
}

function StageFrameView({
  stage,
  documentRefs,
  onSelectDocument,
  eventTitleById,
}: {
  stage: StageFrame<JfkTrackId>;
  documentRefs: Record<string, DocumentPreviewRef>;
  onSelectDocument: (doc: DocumentPreviewRef) => void;
  eventTitleById?: Record<string, string>;
}) {
  const svgTitleId = useId();

  if (stage.kind === "dealey-plaza-schematic") {
    return <DealeyPlazaSchematicView stage={stage} />;
  }

  if (stage.kind === "timeline-focus") {
    return (
      <div className="stage-card">
        <div>
          <div className="eyebrow">Timeline focus</div>
          <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
            {stage.title}
          </h3>
          <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 0 }}>
            {stage.caption}
          </p>
        </div>
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: 10,
            borderInlineStart: "2px solid var(--border-strong)",
            paddingInlineStart: 14,
          }}
        >
          {stage.events.map((ev) => {
            const track = JFK_TRACK_BY_ID[ev.trackId];
            return (
              <li key={ev.id} style={{ display: "grid", gap: 3 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <TrackMarker
                    shape={track.markerShape}
                    color={`var(${track.cssVar})`}
                    size={9}
                  />
                  <span className="num muted" style={{ fontSize: "0.76rem" }}>
                    {formatDate(ev.date)}
                    {ev.timeLabel ? ` · ${ev.timeLabel}` : ""}
                  </span>
                  <span style={{ fontSize: "0.72rem", fontWeight: 600, color: `var(${track.cssVar})` }}>
                    {track.shortLabel}
                  </span>
                </div>
                <Link
                  prefetch={false}
                  href={`/timeline?view=list#${encodeURIComponent(ev.id)}`}
                  style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--text)" }}
                >
                  {ev.title}
                </Link>
                <span className="muted" style={{ fontSize: "0.76rem" }}>
                  {ev.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (stage.kind === "document-excerpt") {
    const docRef = Object.hasOwn(documentRefs, stage.documentId)
      ? documentRefs[stage.documentId]
      : undefined;
    return (
      <div className="stage-card">
        <div>
          <div className="eyebrow">Document preview</div>
          <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
            {stage.title}
          </h3>
          <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 0 }}>
            {stage.caption}
          </p>
        </div>
        <blockquote
          style={{
            margin: 0,
            padding: "14px 16px",
            borderInlineStart: "3px solid var(--accent)",
            background: "var(--bg)",
            fontFamily: "var(--font-serif)",
            fontSize: "0.98rem",
            lineHeight: 1.55,
          }}
        >
          {stage.excerpt}
        </blockquote>
        <div className="muted" style={{ fontSize: "0.78rem" }}>
          {stage.attribution}
        </div>
        {docRef && (
          <div>
            <button
              type="button"
              className="cite-chip cite-token-btn"
              onClick={() => onSelectDocument(docRef)}
            >
              Open citation drawer ({docRef.id})
            </button>
          </div>
        )}
      </div>
    );
  }

  if (stage.kind === "entity-network") {
    return (
      <div className="stage-card">
        <div>
          <div className="eyebrow">Connected entities</div>
          <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
            {stage.title}
          </h3>
          <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 0 }}>
            {stage.caption}
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))",
            gap: 8,
          }}
        >
          {stage.nodes.map((node) => (
            <div
              key={node.id}
              style={{
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-sm)",
                padding: "10px 12px",
                background: "var(--bg)",
                display: "grid",
                gap: 4,
              }}
            >
              {node.href ? (
                <Link
                  prefetch={false}
                  href={node.href}
                  style={{ fontWeight: 600, fontSize: "0.86rem", color: "var(--text)" }}
                >
                  {node.label}
                </Link>
              ) : (
                <strong style={{ fontSize: "0.86rem" }}>{node.label}</strong>
              )}
              <span className="muted" style={{ fontSize: "0.74rem" }}>
                {node.role}
              </span>
            </div>
          ))}
        </div>
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: "none",
            display: "grid",
            gap: 6,
            fontSize: "0.8rem",
          }}
        >
          {stage.edges.map((edge, idx) => (
            <li
              key={idx}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                padding: "6px 10px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                flexWrap: "wrap",
              }}
            >
              <span>
                {edge.from} → {edge.to}
              </span>
              <span className="muted">{edge.label}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (stage.kind === "spatial-diagram") {
    const laneHeight = 56;
    const svgHeight = stage.lanes.length * laneHeight + 70;
    return (
      <div className="stage-card">
        <div>
          <div className="eyebrow">Custody schematic</div>
          <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
            {stage.title}
          </h3>
          <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 0 }}>
            {stage.caption}
          </p>
        </div>
        <svg
          role="group"
          aria-labelledby={svgTitleId}
          viewBox={`0 0 600 ${svgHeight}`}
          style={{ width: "100%", height: "auto", display: "block" }}
        >
          <title id={svgTitleId}>{stage.ariaTitle}</title>
          <desc>{stage.ariaDesc}</desc>
          {stage.lanes.map((lane, index) => {
            const y = 14 + index * laneHeight;
            const track = JFK_TRACK_BY_ID[lane.tone];
            const color = `var(${track.cssVar})`;
            return (
              <g key={lane.id}>
                <rect
                  x={10}
                  y={y}
                  width={360}
                  height={44}
                  rx={6}
                  fill="var(--bg)"
                  stroke={color}
                  strokeWidth={2}
                />
                <text
                  x={22}
                  y={y + 18}
                  fill="var(--text)"
                  fontSize={12.5}
                  fontWeight={600}
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {lane.label}
                </text>
                <text
                  x={22}
                  y={y + 34}
                  fill="var(--text-muted)"
                  fontSize={10.5}
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {lane.host}
                </text>
                <line
                  x1={370}
                  y1={y + 22}
                  x2={426}
                  y2={svgHeight / 2}
                  stroke={color}
                  strokeWidth={1.6}
                />
                <circle cx={426} cy={svgHeight / 2} r={3.5} fill={color} />
              </g>
            );
          })}
          <rect
            x={430}
            y={Math.max(16, svgHeight / 2 - 42)}
            width={160}
            height={84}
            rx={8}
            fill="var(--bg)"
            stroke="var(--accent)"
            strokeWidth={2}
          />
          <text
            x={510}
            y={svgHeight / 2 - 12}
            textAnchor="middle"
            fill="var(--text)"
            fontSize={12}
            fontWeight={600}
            style={{ fontFamily: "var(--font-serif)" }}
          >
            JFK Collection
          </text>
          <text
            x={510}
            y={svgHeight / 2 + 8}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize={10}
            style={{ fontFamily: "var(--font-sans)" }}
          >
            NARA · P.L. 102-526
          </text>
          <text
            x={510}
            y={svgHeight / 2 + 24}
            textAnchor="middle"
            fill="var(--accent)"
            fontSize={9.5}
            style={{ fontFamily: "var(--font-mono)" }}
          >
            Edition tracking
          </text>
        </svg>
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: "none",
            display: "grid",
            gap: 6,
            fontSize: "0.8rem",
          }}
        >
          {stage.lanes.map((lane) => (
            <li key={lane.id} className="muted">
              <strong style={{ color: "var(--text)" }}>{lane.label}:</strong>{" "}
              {lane.detail}
            </li>
          ))}
        </ul>
        <div
          style={{
            display: "grid",
            gap: 4,
            paddingTop: 8,
            borderTop: "1px solid var(--border)",
            fontSize: "0.78rem",
          }}
        >
          {stage.legend.map((item, idx) => (
            <div key={idx} className="muted">
              <strong style={{ color: "var(--text)" }}>{item.label}:</strong>{" "}
              {item.meaning}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="stage-card">
      <div>
        <div className="eyebrow">Side-by-side comparison</div>
        <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.2rem", marginTop: 4, marginBottom: 0 }}>
          {stage.title}
        </h3>
        <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 0 }}>
          {stage.caption}
        </p>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
          gap: 12,
        }}
      >
        {[stage.left, stage.right].map((col, idx) => (
          <div
            key={idx}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
              padding: 12,
              background: "var(--bg)",
              display: "grid",
              gap: 8,
            }}
          >
            <strong style={{ fontSize: "0.9rem" }}>{col.heading}</strong>
            <ul
              style={{
                margin: 0,
                paddingInlineStart: 16,
                display: "grid",
                gap: 6,
                fontSize: "0.82rem",
              }}
            >
              {col.items.map((item, i) => (
                <li key={i} style={{ lineHeight: 1.55 }}>
                  <CitedProse
                    paragraphs={[item]}
                    documentRefs={documentRefs}
                    onSelectDocument={onSelectDocument}
                    eventTitleById={eventTitleById}
                    inline
                  />
                </li>
              ))}
            </ul>
            <span className="muted" style={{ fontSize: "0.74rem" }}>
              {col.sourceNote}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
