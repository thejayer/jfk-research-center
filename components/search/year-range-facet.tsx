"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SearchFilters as FacetData } from "@/lib/api-types";

const YEAR_SLIDER_COMMIT_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

export function YearRangeFacet({
  filters,
  open,
  onToggleOpen,
}: {
  filters: FacetData;
  open: boolean;
  onToggleOpen: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const fromInputId = useId();
  const toInputId = useId();
  const { min, max } = filters.yearBounds;

  const urlFrom = clamp(parseIntOr(params?.get("yearFrom"), min), min, max);
  const urlTo = clamp(parseIntOr(params?.get("yearTo"), max), min, max);

  const [from, setFrom] = useState(urlFrom);
  const [to, setTo] = useState(urlTo);
  const [draftFrom, setDraftFrom] = useState(String(urlFrom));
  const [draftTo, setDraftTo] = useState(String(urlTo));
  const lastCommittedRef = useRef({ from: urlFrom, to: urlTo });

  useEffect(() => {
    setFrom(urlFrom);
    setTo(urlTo);
    setDraftFrom(String(urlFrom));
    setDraftTo(String(urlTo));
    lastCommittedRef.current = { from: urlFrom, to: urlTo };
  }, [urlFrom, urlTo]);

  const isActive = urlFrom !== min || urlTo !== max;

  const commit = useCallback(
    (nextFrom: number, nextTo: number) => {
      const lo = clamp(Math.min(nextFrom, nextTo), min, max);
      const hi = clamp(Math.max(nextFrom, nextTo), min, max);
      if (
        lo === lastCommittedRef.current.from &&
        hi === lastCommittedRef.current.to
      ) {
        return;
      }
      lastCommittedRef.current = { from: lo, to: hi };
      const sp = new URLSearchParams(Array.from(params?.entries() ?? []));
      sp.delete("page");
      if (lo !== min) sp.set("yearFrom", String(lo));
      else sp.delete("yearFrom");
      if (hi !== max) sp.set("yearTo", String(hi));
      else sp.delete("yearTo");
      router.replace(`/search?${sp.toString()}`);
    },
    [params, router, min, max],
  );

  const applyDraft = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const nextFrom = clamp(parseIntOr(draftFrom, from), min, max);
      const nextTo = clamp(parseIntOr(draftTo, to), min, max);
      const lo = Math.min(nextFrom, nextTo);
      const hi = Math.max(nextFrom, nextTo);
      setFrom(lo);
      setTo(hi);
      setDraftFrom(String(lo));
      setDraftTo(String(hi));
      commit(lo, hi);
    },
    [draftFrom, draftTo, from, to, min, max, commit],
  );

  const clear = useCallback(() => {
    lastCommittedRef.current = { from: min, to: max };
    const sp = new URLSearchParams(Array.from(params?.entries() ?? []));
    sp.delete("yearFrom");
    sp.delete("yearTo");
    sp.delete("page");
    router.replace(`/search?${sp.toString()}`);
  }, [params, router, min, max]);

  const maxCount = useMemo(
    () =>
      Math.max(
        1,
        ...filters.years.map((y) => filters.yearCounts[y] ?? 0),
      ),
    [filters.years, filters.yearCounts],
  );

  const span = Math.max(1, max - min);
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const pctLo = ((lo - min) / span) * 100;
  const pctHi = ((hi - min) / span) * 100;

  return (
    <div style={{ borderTop: "1px solid var(--border)" }}>
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 0",
          color: "var(--text)",
          fontSize: "0.9rem",
          fontWeight: 500,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          Event date
          {isActive && (
            <span
              style={{
                fontSize: "0.72rem",
                padding: "2px 7px",
                borderRadius: 999,
                background: "var(--accent-soft)",
                color: "var(--accent)",
                fontWeight: 500,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {urlFrom}–{urlTo}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          style={{
            color: "var(--text-muted)",
            transform: `rotate(${open ? 90 : 0}deg)`,
            transition: "transform var(--motion)",
            fontSize: "0.8rem",
          }}
        >
          ▸
        </span>
      </button>
      {open && (
        <div style={{ paddingBottom: 14 }}>
          {isActive && (
            <button
              type="button"
              onClick={clear}
              style={{
                fontSize: "0.74rem",
                color: "var(--text-muted)",
                padding: "2px 0",
                marginBottom: 8,
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          )}

          <div
            className="muted num"
            style={{
              fontSize: "0.78rem",
              color: "var(--text-muted)",
              marginBottom: 6,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {lo} – {hi}
          </div>

          <div
            aria-hidden="true"
            style={{
              position: "relative",
              height: 36,
              display: "flex",
              alignItems: "flex-end",
              gap: 0,
              marginBottom: 4,
              overflow: "hidden",
              minWidth: 0,
            }}
          >
            {filters.years.map((y) => {
              const yn = parseInt(y, 10);
              const count = filters.yearCounts[y] ?? 0;
              const h = count > 0 ? Math.max(2, (count / maxCount) * 32) : 1;
              const inRange = yn >= lo && yn <= hi;
              return (
                <div
                  key={y}
                  style={{
                    flex: "1 1 0",
                    minWidth: 0,
                    height: h,
                    background: inRange
                      ? "var(--accent)"
                      : "var(--border-strong)",
                    opacity: count > 0 ? 1 : 0.35,
                    borderRadius: 1,
                  }}
                  title={`${y}: ${count.toLocaleString()}`}
                />
              );
            })}
          </div>

          <div className="year-range" style={{ position: "relative", height: 24 }}>
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "50%",
                left: 0,
                right: 0,
                height: 2,
                background: "var(--border)",
                transform: "translateY(-50%)",
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "50%",
                left: `${pctLo}%`,
                right: `${100 - pctHi}%`,
                height: 2,
                background: "var(--accent)",
                transform: "translateY(-50%)",
              }}
            />
            <input
              type="range"
              aria-label="Event date: from"
              aria-valuetext={`Start year ${from}`}
              min={min}
              max={max}
              step={1}
              value={from}
              onChange={(e) => {
                const next = parseInt(e.target.value, 10);
                setFrom(next);
                setDraftFrom(String(next));
              }}
              onPointerUp={(e) => commit(parseInt(e.currentTarget.value, 10), to)}
              onKeyUp={(e) => {
                if (YEAR_SLIDER_COMMIT_KEYS.has(e.key)) {
                  commit(parseInt(e.currentTarget.value, 10), to);
                }
              }}
            />
            <input
              type="range"
              aria-label="Event date: to"
              aria-valuetext={`End year ${to}`}
              min={min}
              max={max}
              step={1}
              value={to}
              onChange={(e) => {
                const next = parseInt(e.target.value, 10);
                setTo(next);
                setDraftTo(String(next));
              }}
              onPointerUp={(e) => commit(from, parseInt(e.currentTarget.value, 10))}
              onKeyUp={(e) => {
                if (YEAR_SLIDER_COMMIT_KEYS.has(e.key)) {
                  commit(from, parseInt(e.currentTarget.value, 10));
                }
              }}
            />
          </div>

          <div
            className="muted num"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.72rem",
              color: "var(--text-muted)",
              marginTop: 4,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span>{min}</span>
            <span>{max}</span>
          </div>

          <form
            onSubmit={applyDraft}
            aria-label="Filter by exact year range"
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto",
              gap: 6,
              alignItems: "end",
              marginTop: 10,
            }}
          >
            <label
              htmlFor={fromInputId}
              style={{ display: "grid", gap: 3, fontSize: "0.74rem", color: "var(--text-muted)" }}
            >
              <span>From</span>
              <input
                id={fromInputId}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                value={draftFrom}
                onChange={(e) => setDraftFrom(e.target.value)}
                style={yearInputStyle}
              />
            </label>
            <label
              htmlFor={toInputId}
              style={{ display: "grid", gap: 3, fontSize: "0.74rem", color: "var(--text-muted)" }}
            >
              <span>To</span>
              <input
                id={toInputId}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
                style={yearInputStyle}
              />
            </label>
            <button
              type="submit"
              style={{
                height: 32,
                padding: "0 10px",
                borderRadius: 6,
                border: "1px solid var(--border-strong)",
                background: "var(--surface)",
                color: "var(--text)",
                fontSize: "0.78rem",
                cursor: "pointer",
              }}
            >
              Apply
            </button>
          </form>
        </div>
      )}

      <style>{`
        .year-range input[type="range"] {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 24px;
          background: transparent;
          appearance: none;
          -webkit-appearance: none;
          pointer-events: none;
          accent-color: var(--accent);
        }
        .year-range input[type="range"]:focus-visible {
          outline: none;
        }
        .year-range input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--bg);
          border: 2px solid var(--accent);
          cursor: grab;
          pointer-events: auto;
          box-shadow: var(--shadow-sm);
        }
        .year-range input[type="range"]:focus-visible::-webkit-slider-thumb {
          outline: 2px solid var(--accent);
          outline-offset: 2px;
        }
        .year-range input[type="range"]:active::-webkit-slider-thumb {
          cursor: grabbing;
        }
        .year-range input[type="range"]::-moz-range-thumb {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--bg);
          border: 2px solid var(--accent);
          cursor: grab;
          pointer-events: auto;
        }
        .year-range input[type="range"]:focus-visible::-moz-range-thumb {
          outline: 2px solid var(--accent);
          outline-offset: 2px;
        }
        .year-range input[type="range"]::-webkit-slider-runnable-track {
          height: 24px;
          background: transparent;
        }
        .year-range input[type="range"]::-moz-range-track {
          height: 24px;
          background: transparent;
        }
      `}</style>
    </div>
  );
}

const yearInputStyle = {
  width: "100%",
  minWidth: 0,
  height: 32,
  padding: "0 8px",
  borderRadius: 6,
  border: "1px solid var(--border-strong)",
  background: "var(--bg)",
  color: "var(--text)",
  fontSize: "0.82rem",
  fontVariantNumeric: "tabular-nums",
} as const;

function parseIntOr(s: string | null | undefined, fallback: number): number {
  if (!s) return fallback;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
