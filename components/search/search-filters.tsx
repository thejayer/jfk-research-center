"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import type { SearchFilters as FacetData } from "@/lib/api-types";
import { canonicalizeAgencyLabel } from "@/lib/agency-aliases";
import type { SearchMode } from "@/lib/search";
import { YearRangeFacet } from "./year-range-facet";
import styles from "./search-workspace.module.css";

type FilterKey = "agency" | "entity" | "topic" | "releaseSet" | "documentType" | "confidence";
type GroupKey = FilterKey | "eventDate";

export function SearchFilters({
  filters,
  mode,
}: {
  filters: FacetData;
  mode: SearchMode;
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>({
    agency: true,
    eventDate: true,
    entity: false,
    topic: false,
    releaseSet: (params?.getAll("releaseSet").length ?? 0) > 0,
    documentType: (params?.getAll("documentType").length ?? 0) > 0,
    confidence: false,
  });

  const normalizeFilterValue = (key: FilterKey, value: string) =>
    key === "agency" ? canonicalizeAgencyLabel(value) : value;

  const toggleParam = useCallback(
    (key: FilterKey, value: string) => {
      const sp = new URLSearchParams(Array.from(params?.entries() ?? []));
      sp.delete("page");
      const existing = sp.getAll(key);
      const target = normalizeFilterValue(key, value);
      const has = existing.some((v) => normalizeFilterValue(key, v) === target);
      sp.delete(key);
      const next = has
        ? existing.filter((v) => normalizeFilterValue(key, v) !== target)
        : [...existing, value];
      if (key === "entity" && !next.length) sp.delete("match");
      for (const v of next) sp.append(key, v);
      router.push(`/search?${sp.toString()}`);
    },
    [params, router],
  );

  const clearKey = useCallback(
    (key: FilterKey) => {
      const sp = new URLSearchParams(Array.from(params?.entries() ?? []));
      sp.delete(key);
      if (key === "entity") sp.delete("match");
      sp.delete("page");
      router.push(`/search?${sp.toString()}`);
    },
    [params, router],
  );

  const isActive = useCallback(
    (key: FilterKey, value: string) => {
      const vs = params?.getAll(key) ?? [];
      const target = normalizeFilterValue(key, value);
      return vs.some((v) => normalizeFilterValue(key, v) === target);
    },
    [params],
  );

  const visibleFilterGroups =
    mode === "document"
      ? FILTER_GROUPS
      : FILTER_GROUPS.filter((group) => group.key !== "confidence");
  const activeTotal =
    visibleFilterGroups.reduce((n, g) => {
      const values = params?.getAll(g.key) ?? [];
      if (g.key === "agency") {
        return n + new Set(values.map(canonicalizeAgencyLabel).filter(Boolean)).size;
      }
      return n + values.length;
    }, 0) +
    (params?.get("yearFrom") || params?.get("yearTo") ? 1 : 0);

  return (
    <aside
      aria-label="Search filters"
      className={styles.searchFilters}
    >
      <div className={styles.filterHeader}>
        <span
          className="eyebrow"
          style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}
        >
          Filters{activeTotal ? ` · ${activeTotal} active` : ""}
        </span>
        {activeTotal > 0 && (
          <Link
            prefetch={false}
            href={buildClearUrl(params)}
            style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}
          >
            Clear all
          </Link>
        )}
      </div>
      <p
        className={styles.filterScope}
        data-search-facet-scope={filters.countScope}
      >
        {filters.countScope === "corpus"
          ? "Counts show documents across the indexed corpus."
          : mode === "semantic"
            ? "Exact-text document counts for this query; semantic results are ranked separately."
            : mode === "mention"
              ? "Facet counts reflect matching documents; selecting a filter narrows mention results."
              : "Document counts match this search and the other active filters."}
      </p>

      {visibleFilterGroups.map((g, idx) => {
        const values = g.fromFilters(filters);
        const activeCount = params?.getAll(g.key).length ?? 0;
        const renderValue = g.renderValue
          ? (v: string) => g.renderValue!(v, filters)
          : (v: string) => v;
        const countFor = g.countFor
          ? (v: string) => g.countFor!(v, filters)
          : () => undefined;
        return (
          <div key={g.key}>
            <FilterGroup
              label={g.label}
              values={values}
              renderValue={renderValue}
              countFor={countFor}
              isActive={(v) => isActive(g.key, v)}
              onToggle={(v) => toggleParam(g.key, v)}
              activeCount={activeCount}
              onClear={() => clearKey(g.key)}
              open={openGroups[g.key]}
              onToggleOpen={() =>
                setOpenGroups((s) => ({ ...s, [g.key]: !s[g.key] }))
              }
            />
            {idx === 0 && (
              <YearRangeFacet
                filters={filters}
                open={openGroups.eventDate}
                onToggleOpen={() =>
                  setOpenGroups((s) => ({ ...s, eventDate: !s.eventDate }))
                }
              />
            )}
          </div>
        );
      })}
    </aside>
  );
}

function buildClearUrl(params: URLSearchParams | null | ReturnType<typeof useSearchParams>) {
  const sp = new URLSearchParams();
  const q = params?.get("q") ?? "";
  const mode = params?.get("mode") ?? "";
  if (q) sp.set("q", q);
  if (mode) sp.set("mode", mode);
  for (const key of ["field", "sort"]) {
    const value = params?.get(key);
    if (value) sp.set(key, value);
  }
  // yearFrom/yearTo are not list-type, so they already get dropped when we
  // start with an empty URLSearchParams; no further cleanup needed.
  const qs = sp.toString();
  return qs ? `/search?${qs}` : "/search";
}

type Group = {
  key: FilterKey;
  label: string;
  fromFilters: (f: FacetData) => string[];
  renderValue?: (v: string, f: FacetData) => string;
  countFor?: (v: string, f: FacetData) => number | undefined;
};

function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

const FILTER_GROUPS: Group[] = [
  {
    key: "agency",
    label: "Agency",
    fromFilters: (f) => f.agencies,
    countFor: (v, f) => own(f.agencyCounts, v),
  },
  {
    key: "entity",
    label: "Entity",
    fromFilters: (f) => f.entities,
    renderValue: (v, f) => own(f.entityLabels, v) ?? v,
    countFor: (v, f) => own(f.entityCounts, v),
  },
  {
    key: "topic",
    label: "Topic",
    fromFilters: (f) => f.topics,
    renderValue: (v, f) => own(f.topicLabels, v) ?? v,
    countFor: (v, f) => own(f.topicCounts, v),
  },
  {
    key: "releaseSet",
    label: "Release set",
    fromFilters: (f) => f.releaseSets,
    renderValue: (v, f) => own(f.releaseSetLabels, v) ?? v,
    countFor: (v, f) => own(f.releaseSetCounts, v),
  },
  {
    key: "documentType",
    label: "Document type",
    fromFilters: (f) => f.documentTypes,
    renderValue: (v, f) => own(f.documentTypeLabels, v) ?? v,
    countFor: (v, f) => own(f.documentTypeCounts, v),
  },
  {
    key: "confidence",
    label: "Confidence",
    fromFilters: (f) => f.confidence as string[],
    countFor: (v, f) => own(f.confidenceCounts as Record<string, number>, v),
  },
];

function FilterGroup({
  label,
  values,
  renderValue,
  countFor,
  isActive,
  onToggle,
  activeCount,
  onClear,
  open,
  onToggleOpen,
}: {
  label: string;
  values: string[];
  renderValue: (v: string) => string;
  countFor: (v: string) => number | undefined;
  isActive: (v: string) => boolean;
  onToggle: (v: string) => void;
  activeCount: number;
  onClear: () => void;
  open: boolean;
  onToggleOpen: () => void;
}) {

  return (
    <div className={styles.filterGroup}>
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className={styles.filterToggle}
      >
        <span className={styles.filterToggleLabel}>
          {label}
          {activeCount > 0 && (
            <span className={styles.filterCount}>
              {activeCount}
            </span>
          )}
        </span>
        <span
          aria-hidden
          className={`${styles.filterChevron} ${
            open ? styles.filterChevronOpen : ""
          }`}
        >
          ▸
        </span>
      </button>
      {open && (
        <div className={styles.filterBody}>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onClear}
              className={styles.clearInline}
            >
              Clear
            </button>
          )}
          <div
            className={`${styles.filterScroll} ${
              values.length > 14 ? styles.filterScrollLong : ""
            }`}
          >
            {values.map((v) => {
              const active = isActive(v);
              const display = renderValue(v);
              const n = countFor(v);
              return (
                <label
                  key={v}
                  className={`${styles.filterLabel} ${
                    active ? styles.filterLabelActive : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => onToggle(v)}
                    style={{ accentColor: "var(--accent)" }}
                    aria-label={`${label}: ${display}`}
                  />
                  <span className={styles.filterName}>{display}</span>
                  {typeof n === "number" && (
                    <span
                      className={`num muted ${styles.filterValueCount}`}
                    >
                      {n.toLocaleString()}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
