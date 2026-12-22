/**
 * Lightweight client-side/server-side helpers for /search.
 *
 * The API route handles actual querying; this file contains small utilities
 * that the page uses to parse query strings and highlight hits.
 */

import type { ConfidenceLevel, PhraseSearch, SearchSort } from "./api-types";
import { isSearchGroup, type SearchGroup } from "./constants";

export type SearchMode = "document" | "mention" | "semantic";
export type { SearchGroup } from "./constants";
export type { SearchSort } from "./api-types";

export type ParsedSearch = {
  q: string;
  mode: SearchMode;
  group: SearchGroup;
  /** 1-indexed, for buildSearchUrl + pagination UI. */
  page: number;
  filters: {
    phrase?: PhraseSearch;
    sort?: SearchSort;
    agency: string[];
    /** Event-date range (inclusive, from start_date); null means unbounded. */
    yearFrom: number | null;
    yearTo: number | null;
    entity: string[];
    graphMatch?: boolean;
    topic: string[];
    releaseSet: string[];
    documentType: string[];
    confidence: ConfidenceLevel[];
  };
};

export const SEARCH_PAGE_SIZE = 50;

type ListFilterKey = "agency" | "entity" | "topic" | "releaseSet" | "documentType" | "confidence";

function multi(
  v: string | string[] | undefined,
): string[] {
  if (v === undefined) return [];
  if (Array.isArray(v)) return v.filter(Boolean);
  // Next.js collapses repeated query keys into a comma list sometimes; support both
  return v.split(",").filter(Boolean);
}

function singleInt(v: string | string[] | undefined): number | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (!raw) return null;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

export function parseSearchSort(mode: SearchMode, sort: unknown): SearchSort {
  if (mode !== "document") return "relevance";
  return sort === "oldest" || sort === "newest" ? sort : "relevance";
}

export function parsePhrase(
  mode: SearchMode, field: unknown, sort: unknown,
): PhraseSearch | undefined {
  if (mode !== "document" || (field !== "title" && field !== "description" && field !== "metadata")) return;
  return { field, sort: parseSearchSort(mode, sort) };
}

export function parseSearchParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedSearch {
  const qRaw = searchParams.q;
  const modeRaw = searchParams.mode;

  const q = Array.isArray(qRaw) ? (qRaw[0] ?? "") : (qRaw ?? "");
  const modeStr = Array.isArray(modeRaw) ? modeRaw[0] : modeRaw;
  const groupRaw = searchParams.group;
  const groupStr = Array.isArray(groupRaw) ? groupRaw[0] : groupRaw;
  const mode: SearchMode =
    modeStr === "mention"
      ? "mention"
      : modeStr === "semantic"
        ? "semantic"
        : "document";
  const group: SearchGroup = isSearchGroup(groupStr) ? groupStr : "results";

  const first = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
  const sort = parseSearchSort(mode, first(searchParams.sort));
  const phrase = parsePhrase(mode, first(searchParams.field), sort);
  const pageRaw = singleInt(searchParams.page);
  const page = pageRaw && pageRaw > 0 ? pageRaw : 1;

  return {
    q,
    mode,
    group,
    page,
    filters: {
      ...(phrase ? { phrase } : {}),
      ...(sort !== "relevance" ? { sort } : {}),
      agency: multi(searchParams.agency),
      yearFrom: singleInt(searchParams.yearFrom),
      yearTo: singleInt(searchParams.yearTo),
      entity: multi(searchParams.entity),
      ...(searchParams.match === "graph" && multi(searchParams.entity).length ? { graphMatch: true } : {}),
      topic: multi(searchParams.topic),
      releaseSet: multi(searchParams.releaseSet),
      documentType: multi(searchParams.documentType),
      confidence: multi(searchParams.confidence) as ConfidenceLevel[],
    },
  };
}

export function buildSearchUrl(
  q: string,
  mode: SearchMode,
  filters: ParsedSearch["filters"] = emptyFilters(),
  page = 1,
  group: SearchGroup = "results",
): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (mode !== "document") params.set("mode", mode);
  if (group !== "results") params.set("group", group);
  for (const key of ["agency", "entity", "topic", "releaseSet", "documentType", "confidence"] as const) {
    for (const v of filters[key] ?? []) params.append(key, v);
  }
  const effectiveSort = filters.sort ?? filters.phrase?.sort ?? "relevance";
  if (mode === "document" && filters.phrase) {
    params.set("field", filters.phrase.field);
  }
  if (mode === "document" && effectiveSort !== "relevance") {
    params.set("sort", effectiveSort);
  }
  if (filters.graphMatch && filters.entity.length) params.set("match", "graph");
  if (filters.yearFrom !== null) params.set("yearFrom", String(filters.yearFrom));
  if (filters.yearTo !== null) params.set("yearTo", String(filters.yearTo));
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/search?${qs}` : "/search";
}

/** Keep document refinements when editing a query. Never forward arbitrary parameters. */
export function refinedSearchUrl(current: ParsedSearch, q: string, form: FormData): string {
  const { mode, filters } = current;
  const advanced = mode === "document" && (form.has("field") || form.has("sort"));
  const sort = advanced && form.has("sort")
    ? parseSearchSort(mode, form.get("sort"))
    : (filters.sort ?? filters.phrase?.sort ?? "relevance");
  const phrase = advanced && form.has("field")
    ? parsePhrase(mode, form.get("field"), sort)
    : filters.phrase
      ? { ...filters.phrase, sort }
      : undefined;
  const year = (name: string, old: number | null) =>
    advanced && form.has(name) ? (form.get(name) ? Number(form.get(name)) : null) : old;
  return buildSearchUrl(q, mode, {
    ...filters,
    phrase,
    sort: sort !== "relevance" ? sort : undefined,
    graphMatch: advanced && form.has("match") ? form.get("match") === "graph" : filters.graphMatch,
    yearFrom: year("yearFrom", filters.yearFrom),
    yearTo: year("yearTo", filters.yearTo),
  }, 1, phrase || sort !== "relevance" ? "results" : current.group);
}

export function emptyFilters(): ParsedSearch["filters"] {
  return {
    agency: [],
    yearFrom: null,
    yearTo: null,
    entity: [],
    topic: [],
    releaseSet: [],
    documentType: [],
    confidence: [],
  };
}

export function toggleFilter(
  filters: ParsedSearch["filters"],
  key: ListFilterKey,
  value: string,
): ParsedSearch["filters"] {
  const current = (filters[key] ?? []) as string[];
  const exists = current.includes(value);
  const next = exists
    ? current.filter((v) => v !== value)
    : [...current, value];
  return { ...filters, [key]: next };
}

export function hasAnyFilter(f: ParsedSearch["filters"]): boolean {
  if (
    f.agency.length +
      f.entity.length +
      f.topic.length +
      (f.releaseSet?.length ?? 0) +
      (f.documentType?.length ?? 0) +
      f.confidence.length >
    0
  ) {
    return true;
  }
  return f.yearFrom !== null || f.yearTo !== null;
}

export function buildPaginationItems(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 1) return totalPages === 1 ? [1] : [];
  const clamped = Math.min(Math.max(currentPage, 1), totalPages);
  const pages = new Set<number>([1, totalPages]);
  for (let p = clamped - 1; p <= clamped + 1; p += 1) {
    if (p >= 1 && p <= totalPages) pages.add(p);
  }
  const sorted = Array.from(pages).sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const p = sorted[i]!;
    if (i > 0) {
      const prev = sorted[i - 1]!;
      if (p - prev === 2) {
        items.push(prev + 1);
      } else if (p - prev > 2) {
        items.push("ellipsis");
      }
    }
    items.push(p);
  }
  return items;
}
