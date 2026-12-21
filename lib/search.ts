/**
 * Lightweight client-side/server-side helpers for /search.
 *
 * The API route handles actual querying; this file contains small utilities
 * that the page uses to parse query strings and highlight hits.
 */

import type { ConfidenceLevel, PhraseSearch } from "./api-types";
import { isSearchGroup, type SearchGroup } from "./constants";

export type SearchMode = "document" | "mention" | "semantic";
export type { SearchGroup } from "./constants";

export type ParsedSearch = {
  q: string;
  mode: SearchMode;
  group: SearchGroup;
  /** 1-indexed, for buildSearchUrl + pagination UI. */
  page: number;
  filters: {
    phrase?: PhraseSearch;
    agency: string[];
    /** Event-date range (inclusive, from start_date); null means unbounded. */
    yearFrom: number | null;
    yearTo: number | null;
    entity: string[];
    graphMatch?: boolean;
    topic: string[];
    confidence: ConfidenceLevel[];
  };
};

export const SEARCH_PAGE_SIZE = 50;

type ListFilterKey = "agency" | "entity" | "topic" | "confidence";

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

export function parsePhrase(
  mode: SearchMode, field: unknown, sort: unknown,
): PhraseSearch | undefined {
  if (mode !== "document" || (field !== "title" && field !== "description" && field !== "metadata")) return;
  return { field, sort: sort === "oldest" || sort === "newest" ? sort : "relevance" };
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
  const phrase = parsePhrase(mode, first(searchParams.field), first(searchParams.sort));
  const pageRaw = singleInt(searchParams.page);
  const page = pageRaw && pageRaw > 0 ? pageRaw : 1;

  return {
    q,
    mode,
    group,
    page,
    filters: {
      ...(phrase ? { phrase } : {}),
      agency: multi(searchParams.agency),
      yearFrom: singleInt(searchParams.yearFrom),
      yearTo: singleInt(searchParams.yearTo),
      entity: multi(searchParams.entity),
      ...(searchParams.match === "graph" && multi(searchParams.entity).length ? { graphMatch: true } : {}),
      topic: multi(searchParams.topic),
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
  for (const key of ["agency", "entity", "topic", "confidence"] as const) {
    for (const v of filters[key]) params.append(key, v);
  }
  if (mode === "document" && filters.phrase) {
    params.set("field", filters.phrase.field);
    if (filters.phrase.sort !== "relevance") params.set("sort", filters.phrase.sort);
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
  const advanced = mode === "document" && form.has("field");
  const phrase = advanced ? parsePhrase(mode, form.get("field"), form.get("sort")) : filters.phrase;
  const year = (name: string, old: number | null) =>
    advanced && form.has(name) ? (form.get(name) ? Number(form.get(name)) : null) : old;
  return buildSearchUrl(q, mode, {
    ...filters, phrase,
    graphMatch: advanced && form.has("match") ? form.get("match") === "graph" : filters.graphMatch,
    yearFrom: year("yearFrom", filters.yearFrom),
    yearTo: year("yearTo", filters.yearTo),
  }, 1, phrase ? "results" : current.group);
}

export function emptyFilters(): ParsedSearch["filters"] {
  return {
    agency: [],
    yearFrom: null,
    yearTo: null,
    entity: [],
    topic: [],
    confidence: [],
  };
}

export function toggleFilter(
  filters: ParsedSearch["filters"],
  key: ListFilterKey,
  value: string,
): ParsedSearch["filters"] {
  const current = filters[key] as string[];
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
      f.confidence.length >
    0
  ) {
    return true;
  }
  return f.yearFrom !== null || f.yearTo !== null;
}
