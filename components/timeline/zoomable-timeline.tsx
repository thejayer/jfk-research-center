"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { scaleTime } from "d3-scale";
import {
  zoom as d3zoom,
  zoomIdentity,
  type ZoomBehavior,
  type ZoomTransform,
} from "d3-zoom";
import { select } from "d3-selection";
import "d3-transition"; // augments selection with .transition()
import {
  timeYear,
  timeMonth,
  timeHour,
} from "d3-time";
import type {
  CaseTimelineCategory,
  CaseTimelineEvent,
  CaseTimelineIndex,
} from "@/lib/api-types";
import { formatDate } from "@/lib/format";
import { JFK_TRACK_BY_ID } from "@/lib/jfk-timeline-tracks";
import type { MarkerShape } from "@/lib/story-contracts";
import { TrackMarker } from "@/components/stories/track-marker";
import { EventCard } from "./event-card";

const VIEW_W = 1200;
const VIEW_H = 360;
const MARGIN = { top: 28, right: 24, bottom: 36, left: 24 };
const PLOT_W = VIEW_W - MARGIN.left - MARGIN.right;
const PLOT_H = VIEW_H - MARGIN.top - MARGIN.bottom;

const CATEGORIES: ReadonlyArray<{
  value: CaseTimelineCategory;
  label: string;
}> = [
  { value: "biographical", label: "Biographical" },
  { value: "operational", label: "Operational" },
  { value: "investigation", label: "Investigation" },
  { value: "release", label: "Release" },
  { value: "death", label: "Death" },
];

const CATEGORY_LANE: Record<CaseTimelineCategory, number> = {
  biographical: 0,
  operational: 1,
  investigation: 2,
  release: 3,
  death: 4,
};

const CATEGORY_STYLE: Record<
  CaseTimelineCategory,
  { fill: string; stroke: string }
> = {
  biographical: { fill: "var(--cat-biographical)", stroke: "var(--cat-biographical)" },
  operational: { fill: "var(--cat-operational)", stroke: "var(--cat-operational)" },
  investigation: { fill: "var(--cat-investigation)", stroke: "var(--cat-investigation)" },
  release: { fill: "var(--cat-release)", stroke: "var(--cat-release)" },
  death: { fill: "var(--cat-death)", stroke: "var(--cat-death)" },
};

type ZoomLevel = "decade" | "year" | "day" | "hour";

function levelFor(k: number): ZoomLevel {
  if (k < 4) return "decade";
  if (k < 30) return "year";
  if (k < 250) return "day";
  return "hour";
}

function labelMaxChars(level: ZoomLevel): number {
  switch (level) {
    case "decade":
      return 24;
    case "year":
      return 28;
    case "day":
      return 30;
    case "hour":
      return 42;
  }
}

function parseEventDate(e: CaseTimelineEvent): Date {
  // Date is "YYYY-MM-DD"; timeLocal (when present) is "HH:MM" local.
  const [y, m, d] = e.date.split("-").map((s) => parseInt(s, 10));
  if (e.timeLocal) {
    const [hh, mm] = e.timeLocal.split(":").map((s) => parseInt(s, 10));
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0));
  }
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatTickLabel(d: Date, level: ZoomLevel): string {
  switch (level) {
    case "decade":
      return String(d.getUTCFullYear());
    case "year":
      return String(d.getUTCFullYear());
    case "day":
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
    case "hour":
      return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        timeZone: "UTC",
      });
  }
}

function ticksFor(
  domain: [Date, Date],
  level: ZoomLevel,
  width: number,
): Date[] {
  const targetCount = Math.max(4, Math.min(12, Math.floor(width / 110)));
  const [start, end] = domain;
  switch (level) {
    case "decade":
      return timeYear.every(10)?.range(start, end) ?? [];
    case "year":
      return timeYear.range(start, end, Math.max(1, Math.floor((end.getUTCFullYear() - start.getUTCFullYear()) / targetCount)));
    case "day":
      return timeMonth.range(start, end);
    case "hour":
      return timeHour.range(start, end, 6);
  }
}

const HEADLINE_THRESHOLD = 5;

// State serialized into the URL hash (e.g. #event-foo) and query (?center=...&zoom=...).
type ZoomState = {
  k: number;
  centerDate: Date;
};

function transformFromState(
  state: ZoomState,
  baseScale: ReturnType<typeof scaleTime>,
): ZoomTransform {
  const cx = Number(baseScale(state.centerDate));
  const targetCx = MARGIN.left + PLOT_W / 2;
  return zoomIdentity
    .translate(targetCx - cx * state.k, 0)
    .scale(state.k);
}

export function ZoomableTimeline({ data }: { data: CaseTimelineIndex }) {
  const events = useMemo(
    () =>
      data.events.map((e) => ({
        ...e,
        _t: parseEventDate(e),
      })),
    [data.events],
  );

  const domainStart = useMemo(() => {
    const min = events.reduce(
      (acc, e) => (e._t < acc ? e._t : acc),
      events[0]?._t ?? new Date(Date.UTC(1939, 0, 1)),
    );
    return timeYear.floor(min);
  }, [events]);
  const domainEnd = useMemo(() => {
    const max = events.reduce(
      (acc, e) => (e._t > acc ? e._t : acc),
      events[0]?._t ?? new Date(),
    );
    return timeYear.ceil(timeYear.offset(max, 1));
  }, [events]);

  const baseScale = useMemo(
    () =>
      scaleTime()
        .domain([domainStart, domainEnd])
        .range([MARGIN.left, MARGIN.left + PLOT_W]),
    [domainStart, domainEnd],
  );

  const [activeCategories, setActiveCategories] = useState<
    Set<CaseTimelineCategory>
  >(() => new Set(CATEGORIES.map((c) => c.value)));

  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  // Initialize d3-zoom on the svg element.
  useEffect(() => {
    if (!svgRef.current) return;
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12000])
      .translateExtent([
        [MARGIN.left, 0],
        [MARGIN.left + PLOT_W, VIEW_H],
      ])
      .extent([
        [MARGIN.left, 0],
        [MARGIN.left + PLOT_W, VIEW_H],
      ])
      .filter((event) => {
        // Allow wheel + touch + drag, but not double-click (we want dblclick to focus events).
        if (event.type === "dblclick") return false;
        return !event.button;
      })
      .on("zoom", (event) => {
        setTransform(event.transform);
      });
    zoomRef.current = z;
    select(svgRef.current).call(z);

    // Restore zoom from ?zoom=k&center=ISO if present. The hashchange effect
    // runs after this and will override with #event-id when both are set.
    const params = new URLSearchParams(window.location.search);
    const zParam = params.get("zoom");
    const cParam = params.get("center");
    if (zParam && cParam) {
      const k = parseFloat(zParam);
      const centerDate = new Date(cParam);
      if (Number.isFinite(k) && k >= 1 && !Number.isNaN(centerDate.getTime())) {
        const t = transformFromState({ k, centerDate }, baseScale);
        select(svgRef.current).call(z.transform, t);
      }
    }

    return () => {
      select(svgRef.current!).on(".zoom", null);
    };
  }, [baseScale]);

  // Apply zoom to the svg's stored transform when our state-driven transform
  // diverges from d3-zoom's internal one (e.g. on programmatic zoomTo).
  // animate=true glides via d3 transition; respects prefers-reduced-motion.
  const applyTransform = useCallback((t: ZoomTransform, animate = false) => {
    if (!svgRef.current || !zoomRef.current) return;
    const sel = select(svgRef.current);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (animate && !reduced) {
      sel.transition().duration(500).call(zoomRef.current.transform, t);
    } else {
      sel.call(zoomRef.current.transform, t);
    }
  }, []);

  const zoomToEvent = useCallback(
    (e: CaseTimelineEvent & { _t: Date }) => {
      // Pick a level appropriate for this event's resolution. Events with a
      // timeLocal need hour-level zoom to separate from same-day neighbors;
      // date-only events read fine at day level.
      const k = e.timeLocal ? 2000 : 90;
      const t = transformFromState({ k, centerDate: e._t }, baseScale);
      applyTransform(t, true);
      setSelectedId(e.id);
    },
    [applyTransform, baseScale],
  );

  const resetZoom = useCallback(() => {
    applyTransform(zoomIdentity, true);
    setSelectedId(null);
  }, [applyTransform]);

  const zoomBy = useCallback(
    (factor: number) => {
      if (!svgRef.current || !zoomRef.current) return;
      select(svgRef.current)
        .transition()
        .duration(180)
        .call(zoomRef.current.scaleBy, factor);
    },
    [],
  );

  const panBy = useCallback(
    (dx: number) => {
      if (!svgRef.current || !zoomRef.current) return;
      select(svgRef.current)
        .transition()
        .duration(180)
        .call(zoomRef.current.translateBy, dx, 0);
    },
    [],
  );

  // Persist zoom transform into ?zoom=&center= so the URL round-trips. Debounced
  // because d3-zoom fires on every animation frame during a drag.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const isIdentity = transform.k === 1 && transform.x === 0 && transform.y === 0;
      if (isIdentity) {
        params.delete("zoom");
        params.delete("center");
      } else {
        const xs = transform.rescaleX(baseScale);
        const centerDate = xs.invert(MARGIN.left + PLOT_W / 2) as Date;
        params.set("zoom", transform.k.toFixed(2));
        // Minute precision so hour-level views round-trip cleanly.
        params.set("center", centerDate.toISOString().slice(0, 16) + "Z");
      }
      const qs = params.toString();
      const next = `${window.location.pathname}${qs ? "?" + qs : ""}${window.location.hash}`;
      const current = window.location.pathname + window.location.search + window.location.hash;
      if (next !== current) {
        window.history.replaceState(null, "", next);
      }
    }, 150);
    return () => window.clearTimeout(handle);
  }, [transform, baseScale]);

  // Hash → zoom-to-event on initial load and on subsequent hash changes.
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      const ev = events.find((e) => e.id === hash);
      if (ev) zoomToEvent(ev);
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, [events, zoomToEvent]);

  // Live ref for keyboard handler — avoids re-attaching per zoom frame when
  // transform changes 60fps during a drag.
  const liveRef = useRef({ events, transform, activeCategories, selectedId, baseScale });
  liveRef.current = { events, transform, activeCategories, selectedId, baseScale };

  // Step to the next/prev visible (= category-active) event in chronological
  // order, panning at the current zoom level. Wraps at the ends.
  const stepEvent = useCallback(
    (dir: 1 | -1) => {
      const live = liveRef.current;
      const list = live.events.filter((e) => live.activeCategories.has(e.category));
      if (list.length === 0) return;
      let idx = -1;
      if (live.selectedId) {
        idx = list.findIndex((e) => e.id === live.selectedId);
      }
      let nextIdx: number;
      if (idx >= 0) {
        nextIdx = (idx + dir + list.length) % list.length;
      } else {
        // No selection — find the first/last event past the current view center.
        const xs = live.transform.rescaleX(live.baseScale);
        const centerDate = xs.invert(MARGIN.left + PLOT_W / 2) as Date;
        if (dir === 1) {
          const found = list.findIndex((e) => e._t > centerDate);
          nextIdx = found === -1 ? 0 : found;
        } else {
          let found = -1;
          for (let i = list.length - 1; i >= 0; i--) {
            if (list[i]._t < centerDate) { found = i; break; }
          }
          nextIdx = found === -1 ? list.length - 1 : found;
        }
      }
      const target = list[nextIdx];
      const k = live.transform.k;
      const t = transformFromState({ k, centerDate: target._t }, live.baseScale);
      applyTransform(t, true);
      setSelectedId(target.id);
    },
    [applyTransform],
  );

  // Keyboard shortcuts on the timeline container.
  const containerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (!el.contains(document.activeElement)) return;
      switch (ev.key) {
        case "+":
        case "=":
          ev.preventDefault();
          zoomBy(1.5);
          break;
        case "-":
        case "_":
          ev.preventDefault();
          zoomBy(1 / 1.5);
          break;
        case "ArrowLeft":
          ev.preventDefault();
          panBy(60);
          break;
        case "ArrowRight":
          ev.preventDefault();
          panBy(-60);
          break;
        case "]":
          // Step to next event — only useful once zoomed in (year+ levels).
          if (levelFor(liveRef.current.transform.k) === "decade") break;
          ev.preventDefault();
          stepEvent(1);
          break;
        case "[":
          if (levelFor(liveRef.current.transform.k) === "decade") break;
          ev.preventDefault();
          stepEvent(-1);
          break;
        case "0":
          ev.preventDefault();
          resetZoom();
          break;
        case "Escape":
          if (selectedId) {
            ev.preventDefault();
            setSelectedId(null);
          }
          break;
      }
    };
    el.addEventListener("keydown", handler);
    return () => el.removeEventListener("keydown", handler);
  }, [zoomBy, panBy, resetZoom, stepEvent, selectedId]);

  const xScale = useMemo(
    () => transform.rescaleX(baseScale),
    [transform, baseScale],
  );

  const level = levelFor(transform.k);

  // Per-year histogram bins (only consumed at decade level). Recomputed when
  // category filter toggles; empty years are omitted to keep the JSX small.
  const yearBins = useMemo(() => {
    if (level !== "decade") return null;
    const bins = new Map<number, number>();
    for (const e of events) {
      if (!activeCategories.has(e.category)) continue;
      const y = e._t.getUTCFullYear();
      bins.set(y, (bins.get(y) ?? 0) + 1);
    }
    return bins;
  }, [events, activeCategories, level]);

  const yearBinMax = useMemo(() => {
    if (!yearBins) return 0;
    let max = 0;
    for (const v of yearBins.values()) if (v > max) max = v;
    return max;
  }, [yearBins]);
  const visibleDomain: [Date, Date] = [
    xScale.invert(MARGIN.left) as Date,
    xScale.invert(MARGIN.left + PLOT_W) as Date,
  ];
  const ticks = ticksFor(visibleDomain, level, PLOT_W);

  const visibleEvents = events.filter((e) => {
    if (!activeCategories.has(e.category)) return false;
    return e._t >= visibleDomain[0] && e._t <= visibleDomain[1];
  });

  const selectedEvent = selectedId
    ? events.find((e) => e.id === selectedId)
    : null;

  const toggleCategory = (c: CaseTimelineCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  };

  const isCloseLevel = level === "day" || level === "hour";

  // Headline labels always show, even at decade/year level — without them the
  // chart at first load is just opaque dots. Hover/selected labels only kick
  // in once the user has zoomed in past year level.
  const labelTiers = useMemo(() => {
    const map = new Map<string, number>();
    const items = visibleEvents
      .filter((e) => e.importance >= HEADLINE_THRESHOLD)
      .map((e) => {
        const text = truncate(e.title, labelMaxChars(level));
        // ~5.8 px/char at fontSize=10.5 with default sans — close enough for
        // collision detection without measuring the actual text.
        const w = Math.max(24, text.length * 5.8);
        return { id: e.id, x: xScale(e._t), w };
      })
      .sort((a, b) => a.x - b.x);
    const tierEnds: number[] = [];
    for (const it of items) {
      const left = it.x - it.w / 2;
      const right = it.x + it.w / 2;
      let placed = false;
      for (let i = 0; i < tierEnds.length; i++) {
        if (tierEnds[i] + 4 < left) {
          tierEnds[i] = right;
          map.set(it.id, i);
          placed = true;
          break;
        }
      }
      if (!placed) {
        tierEnds.push(right);
        map.set(it.id, tierEnds.length - 1);
      }
    }
    return map;
  }, [visibleEvents, xScale, level]);

  return (
    <div
      ref={containerRef}
      style={{ outline: "none", marginBottom: 28 }}
      tabIndex={-1}
    >
      <Toolbar
        level={level}
        activeCategories={activeCategories}
        toggleCategory={toggleCategory}
        onZoomIn={() => zoomBy(1.5)}
        onZoomOut={() => zoomBy(1 / 1.5)}
        onReset={resetZoom}
        countByCategory={countCategories(events)}
        visibleCount={visibleEvents.length}
        totalCount={events.length}
      />

      <div
        style={{
          position: "relative",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--surface)",
          overflow: "hidden",
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          role="group"
          aria-label="Zoomable JFK case timeline"
          style={{
            width: "100%",
            height: "auto",
            display: "block",
            cursor: "grab",
            touchAction: "none",
          }}
        >
          <defs>
            <clipPath id="timeline-plot-clip">
              <rect
                x={MARGIN.left}
                y={0}
                width={PLOT_W}
                height={VIEW_H}
              />
            </clipPath>
          </defs>

          {/* Axis baseline */}
          <line
            x1={MARGIN.left}
            x2={MARGIN.left + PLOT_W}
            y1={VIEW_H - MARGIN.bottom}
            y2={VIEW_H - MARGIN.bottom}
            stroke="var(--border-strong)"
            strokeWidth={1}
          />

          {/* Tick lines + labels */}
          <g clipPath="url(#timeline-plot-clip)">
            {ticks.map((t) => {
              const x = xScale(t);
              return (
                <g key={t.getTime()}>
                  <line
                    x1={x}
                    x2={x}
                    y1={MARGIN.top}
                    y2={VIEW_H - MARGIN.bottom}
                    stroke="var(--border)"
                    strokeWidth={1}
                    strokeDasharray="2 4"
                    opacity={0.55}
                  />
                </g>
              );
            })}
          </g>
          {ticks.map((t) => {
            const x = xScale(t);
            if (x < MARGIN.left - 30 || x > MARGIN.left + PLOT_W + 30) return null;
            return (
              <text
                key={`lbl-${t.getTime()}`}
                x={x}
                y={VIEW_H - MARGIN.bottom + 16}
                textAnchor="middle"
                fontSize={11}
                fill="var(--text-muted)"
                style={{ fontFamily: "var(--font-mono, ui-monospace)" }}
              >
                {formatTickLabel(t, level)}
              </text>
            );
          })}

          {/* Year-density histogram (decade level only) */}
          {yearBins && yearBinMax > 0 && (
            <g clipPath="url(#timeline-plot-clip)">
              {Array.from(yearBins.entries()).map(([year, count]) => {
                const x = xScale(new Date(Date.UTC(year, 0, 1)));
                const xNext = xScale(new Date(Date.UTC(year + 1, 0, 1)));
                const w = Math.max(1, xNext - x - 0.5);
                if (x + w < MARGIN.left || x > MARGIN.left + PLOT_W) return null;
                const baseline = VIEW_H - MARGIN.bottom - 14;
                const maxH = PLOT_H * 0.62;
                const h = (count / yearBinMax) * maxH;
                return (
                  <rect
                    key={`hist-${year}`}
                    x={x}
                    y={baseline - h}
                    width={w}
                    height={h}
                    fill="var(--text)"
                    opacity={0.08}
                  />
                );
              })}
            </g>
          )}

          {/* Category lane labels (visible at year+ level) */}
          {level !== "decade" &&
            CATEGORIES.map((c, i) => {
              if (!activeCategories.has(c.value)) return null;
              const y = laneY(i);
              return (
                <text
                  key={`lane-${c.value}`}
                  x={MARGIN.left + 4}
                  y={y - 10}
                  fontSize={9}
                  fill="var(--text-muted)"
                  style={{
                    fontFamily: "var(--font-mono, ui-monospace)",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                  }}
                >
                  {c.label}
                </text>
              );
            })}

          {/* Event marks */}
          <g clipPath="url(#timeline-plot-clip)">
            {visibleEvents.map((e) => {
              const x = xScale(e._t);
              const lane = level === "decade" ? -1 : CATEGORY_LANE[e.category];
              const y = lane === -1 ? VIEW_H - MARGIN.bottom - 14 : laneY(lane);
              const isHeadline = e.importance >= HEADLINE_THRESHOLD;
              const r = isHeadline ? 5.5 : 3.5;
              const isHovered = hoveredId === e.id;
              const isSelected = selectedId === e.id;
              const isFocused = focusedId === e.id;
              const style = CATEGORY_STYLE[e.category];
              const track = JFK_TRACK_BY_ID[e.category];
              const markR = isHovered || isSelected || isFocused ? r + 2 : r;
              const markOpacity =
                isSelected || isFocused
                  ? 1
                  : isHovered
                    ? 0.95
                    : isHeadline
                      ? 0.85
                      : 0.65;
              return (
                <g
                  key={e.id}
                  transform={`translate(${x}, ${y})`}
                  style={{ cursor: "pointer" }}
                  role="button"
                  tabIndex={0}
                  aria-label={timelineMarkerLabel(e)}
                  onMouseEnter={() => setHoveredId(e.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setFocusedId(e.id)}
                  onBlur={() => setFocusedId(null)}
                  onClick={() => {
                    setSelectedId(e.id);
                    window.history.replaceState({}, "", `#${e.id}`);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    event.stopPropagation();
                    setSelectedId(e.id);
                    window.history.replaceState({}, "", `#${e.id}`);
                  }}
                >
                  {isFocused && (
                    <circle
                      r={r + 7}
                      fill="none"
                      stroke="var(--text)"
                      strokeWidth={1.25}
                      strokeDasharray="3 3"
                      opacity={0.75}
                    />
                  )}
                  <TimelineSvgMark
                    shape={track.markerShape}
                    r={markR}
                    fill={style.fill}
                    opacity={markOpacity}
                    stroke={isSelected ? "var(--bg)" : "transparent"}
                    strokeWidth={isSelected ? 2 : 0}
                  />
                  {isHeadline && (
                    <circle
                      r={r + 4}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={0.75}
                      opacity={0.45}
                    />
                  )}
                  {(isHeadline || ((isHovered || isSelected) && isCloseLevel)) && (() => {
                    const tier = labelTiers.get(e.id) ?? 0;
                    const fontSize = level === "decade" ? 9.5 : 10.5;
                    const labelY = -r - 6 - tier * (fontSize + 3);
                    return (
                      <>
                        {tier > 0 && (
                          <line
                            x1={0}
                            x2={0}
                            y1={-r - 2}
                            y2={labelY + 4}
                            stroke="var(--text-muted)"
                            strokeWidth={0.75}
                            opacity={0.45}
                          />
                        )}
                        <text
                          x={0}
                          y={labelY}
                          fontSize={fontSize}
                          textAnchor="middle"
                          fill="var(--text)"
                          style={{
                            fontFamily: "var(--font-serif)",
                            pointerEvents: "none",
                            paintOrder: "stroke",
                            stroke: "var(--surface)",
                            strokeWidth: 3,
                            strokeLinejoin: "round",
                          }}
                        >
                          {truncate(e.title, labelMaxChars(level))}
                        </text>
                      </>
                    );
                  })()}
                </g>
              );
            })}
          </g>

          {/* Hover tooltip */}
          {hoveredId &&
            !selectedId &&
            (() => {
              const e = events.find((x) => x.id === hoveredId);
              if (!e) return null;
              const x = xScale(e._t);
              const tx = Math.max(
                MARGIN.left + 80,
                Math.min(MARGIN.left + PLOT_W - 80, x),
              );
              return (
                <g pointerEvents="none">
                  <rect
                    x={tx - 110}
                    y={MARGIN.top - 4}
                    width={220}
                    height={28}
                    rx={4}
                    fill="var(--surface)"
                    stroke="var(--border-strong)"
                  />
                  <text
                    x={tx}
                    y={MARGIN.top + 14}
                    textAnchor="middle"
                    fontSize={11}
                    fill="var(--text)"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {truncate(e.title, 36)}
                  </text>
                </g>
              );
            })()}
        </svg>

        <ZoomLevelBadge level={level} />
      </div>

      <TimelineHelp />

      {/* Selected-event side panel */}
      {selectedEvent && (
        <SidePanel event={selectedEvent} onClose={() => setSelectedId(null)} />
      )}

      {/* Screen-reader mirror — list of currently visible events */}
      <ol
        aria-label="Currently visible timeline events"
        style={srOnlyStyle}
      >
        {visibleEvents.map((e) => (
          <li key={e.id}>
            {e.date} {e.timeLocal ?? ""} — {e.title}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

function Toolbar({
  level,
  activeCategories,
  toggleCategory,
  onZoomIn,
  onZoomOut,
  onReset,
  countByCategory,
  visibleCount,
  totalCount,
}: {
  level: ZoomLevel;
  activeCategories: Set<CaseTimelineCategory>;
  toggleCategory: (c: CaseTimelineCategory) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  countByCategory: Record<CaseTimelineCategory, number>;
  visibleCount: number;
  totalCount: number;
}) {
  const activeCount = activeCategories.size;
  const allCategoriesActive = activeCount === CATEGORIES.length;

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 10,
        marginBottom: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "baseline",
        }}
      >
        <span
          className="num"
          style={{
            fontSize: "0.74rem",
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          {level} view
        </span>
        <span style={{ color: "var(--text)", fontSize: "0.86rem", fontWeight: 650 }}>
          Showing {visibleCount} of {totalCount} events
        </span>
        <span className="muted" style={{ fontSize: "0.78rem" }}>
          {allCategoriesActive
            ? "All categories active"
            : `${activeCount} of ${CATEGORIES.length} categories active`}
        </span>
      </div>

      <div
        role="group"
        aria-label="Filter by category"
        style={{ display: "flex", flexWrap: "wrap", gap: 6 }}
      >
        {CATEGORIES.map((c) => {
          const on = activeCategories.has(c.value);
          const track = JFK_TRACK_BY_ID[c.value];
          return (
            <button
              key={c.value}
              type="button"
              onClick={() => toggleCategory(c.value)}
              aria-pressed={on}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 10px",
                border: "1px solid var(--border-strong)",
                borderRadius: 999,
                fontSize: "0.75rem",
                fontFamily: "inherit",
                cursor: "pointer",
                background: on ? "var(--text)" : "transparent",
                color: on ? "var(--bg)" : "var(--text-muted)",
                letterSpacing: "0.04em",
              }}
            >
              <TrackMarker
                shape={track.markerShape}
                color={on ? "currentColor" : `var(${track.cssVar})`}
                size={8}
              />
              <span>
                {c.label} · {countByCategory[c.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1 }} />

      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <span
          className="num"
          style={{
            fontSize: "0.7rem",
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginRight: 4,
          }}
        >
          {level}
        </span>
        <ToolbarButton onClick={onZoomOut} title="Zoom out (−)" ariaLabel="Zoom out">
          −
        </ToolbarButton>
        <ToolbarButton onClick={onZoomIn} title="Zoom in (+)" ariaLabel="Zoom in">
          +
        </ToolbarButton>
        <ToolbarButton onClick={onReset} title="Reset zoom (0)" ariaLabel="Reset zoom">
          ⊙
        </ToolbarButton>
      </div>
    </div>
  );
}

function ToolbarButton({
  onClick,
  children,
  title,
  ariaLabel,
}: {
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      style={{
        padding: "5px 10px",
        minWidth: 30,
        border: "1px solid var(--border-strong)",
        borderRadius: 6,
        background: "transparent",
        color: "var(--text)",
        fontFamily: "inherit",
        fontSize: "0.78rem",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function ZoomLevelBadge({ level }: { level: ZoomLevel }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: 8,
        left: 12,
        fontSize: "0.68rem",
        color: "var(--text-muted)",
        textTransform: "uppercase",
        letterSpacing: "0.1em",
        fontFamily: "var(--font-mono, ui-monospace)",
      }}
    >
      {level} view
    </div>
  );
}

function TimelineHelp() {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "baseline",
        gap: 12,
        fontSize: "0.74rem",
        color: "var(--text-muted)",
        marginTop: 8,
      }}
    >
      <span>Scroll or pinch to zoom / drag to pan / ringed points are headline events</span>
      <details>
        <summary
          style={{
            cursor: "pointer",
            color: "var(--text)",
            fontWeight: 650,
          }}
        >
          Keyboard help
        </summary>
        <div style={{ marginTop: 6, lineHeight: 1.55 }}>
          Use + and - to zoom, left and right arrows to pan, 0 to reset, [
          and ] to step through events after zooming in, Enter or Space to open
          a focused event, and Escape to close event details.
        </div>
      </details>
    </div>
  );
}

function Legend({ visible, total }: { visible: number; total: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 14,
        fontSize: "0.74rem",
        color: "var(--text-muted)",
        marginTop: 8,
      }}
    >
      <span>
        Showing {visible} of {total} events in view
      </span>
      <span aria-hidden="true">·</span>
      <span>Scroll / pinch to zoom · drag to pan · ★ = headline</span>
      <span aria-hidden="true">·</span>
      <span>Keys: + − ← → 0 · [ ] step events</span>
    </div>
  );
}

function SidePanel({
  event,
  onClose,
}: {
  event: CaseTimelineEvent;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Selected timeline event"
      className="timeline-side-panel"
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div>
          <div className="eyebrow" style={{ marginBottom: 4 }}>
            Selected event
          </div>
          <div className="muted num" style={{ fontSize: "0.76rem" }}>
            {formatEventDateTime(event)}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event details"
          style={{
            border: "1px solid var(--border-strong)",
            borderRadius: 6,
            background: "transparent",
            padding: "4px 10px",
            fontSize: "0.85rem",
            cursor: "pointer",
            color: "var(--text)",
          }}
        >
          Close ✕
        </button>
      </div>
      <EventInspector event={event} />
    </div>
  );
}

function EventInspector({ event }: { event: CaseTimelineEvent }) {
  const documentCount = event.documentLinks.length;
  const externalCount = event.sourceExternal.length;
  const category = CATEGORIES.find((c) => c.value === event.category)?.label ?? event.category;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <div
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.45rem",
            lineHeight: 1.15,
            letterSpacing: 0,
            marginBottom: 8,
          }}
        >
          {event.title}
        </div>
        <p style={{ margin: 0, lineHeight: 1.62, color: "var(--text)" }}>
          {event.description}
        </p>
      </div>

      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 8,
          margin: 0,
        }}
      >
        <InspectorMetric label="Category" value={category} />
        <InspectorMetric label="Importance" value={String(event.importance)} />
        <InspectorMetric label="Documents" value={String(documentCount)} />
        <InspectorMetric label="External sources" value={String(externalCount)} />
      </dl>

      <Link
        prefetch={false}
        href={`/timeline?view=list#${encodeURIComponent(event.id)}`}
        style={{
          display: "inline-flex",
          justifyContent: "center",
          alignItems: "center",
          border: "1px solid var(--text)",
          borderRadius: 6,
          background: "var(--text)",
          color: "var(--bg)",
          padding: "9px 12px",
          fontSize: "0.86rem",
          fontWeight: 700,
          textDecoration: "none",
        }}
      >
        Open in reading list
      </Link>

      {(documentCount > 0 || externalCount > 0) && (
        <EventCard event={event} as="article" showPermalink={false} />
      )}
    </div>
  );
}

function InspectorMetric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: "9px 10px",
      }}
    >
      <dt
        className="eyebrow"
        style={{
          fontSize: "0.62rem",
          letterSpacing: "0.08em",
          marginBottom: 4,
        }}
      >
        {label}
      </dt>
      <dd style={{ margin: 0, fontSize: "0.86rem", color: "var(--text)" }}>
        {value}
      </dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function laneY(i: number) {
  const lanes = CATEGORIES.length;
  const usable = PLOT_H - 24;
  const step = usable / lanes;
  return MARGIN.top + 12 + step * (i + 0.5);
}

function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, n - 1).trimEnd() + "…";
}

function formatEventDateTime(event: CaseTimelineEvent): string {
  const date = formatDate(event.date) ?? event.date;
  return event.timeLocal ? `${date} / ${event.timeLocal}` : date;
}

function timelineMarkerLabel(event: CaseTimelineEvent): string {
  const category =
    CATEGORIES.find((c) => c.value === event.category)?.label ?? event.category;
  return `${event.title}. ${formatEventDateTime(event)}. ${category}. Open event details.`;
}

function countCategories(
  events: ReadonlyArray<CaseTimelineEvent>,
): Record<CaseTimelineCategory, number> {
  const out: Record<CaseTimelineCategory, number> = {
    biographical: 0,
    operational: 0,
    investigation: 0,
    release: 0,
    death: 0,
  };
  for (const e of events) out[e.category] += 1;
  return out;
}

const srOnlyStyle: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

function TimelineSvgMark({
  shape,
  r,
  fill,
  opacity,
  stroke,
  strokeWidth,
}: {
  shape: MarkerShape;
  r: number;
  fill: string;
  opacity: number;
  stroke: string;
  strokeWidth: number;
}) {
  if (shape === "diamond") {
    return (
      <polygon
        points={`0,${-r * 1.2} ${r * 1.2},0 0,${r * 1.2} ${-r * 1.2},0`}
        fill={fill}
        fillOpacity={opacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (shape === "square") {
    return (
      <rect
        x={-r}
        y={-r}
        width={r * 2}
        height={r * 2}
        rx={1}
        fill={fill}
        fillOpacity={opacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (shape === "triangle") {
    return (
      <polygon
        points={`0,${-r * 1.2} ${r * 1.15},${r} ${-r * 1.15},${r}`}
        fill={fill}
        fillOpacity={opacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (shape === "bar") {
    return (
      <rect
        x={-r * 1.3}
        y={-r * 0.55}
        width={r * 2.6}
        height={r * 1.1}
        rx={1}
        fill={fill}
        fillOpacity={opacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  return (
    <circle
      r={r}
      fill={fill}
      fillOpacity={opacity}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  );
}
