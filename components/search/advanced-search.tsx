"use client";

import { useState } from "react";
import Link from "next/link";
import { serializeCaseLinkChartUrlState } from "@/lib/case-link-chart-url";
import type { ParsedSearch } from "@/lib/search";
import styles from "./search-workspace.module.css";

export function AdvancedSearch({ filters, initiallyOpen = false }: { filters: ParsedSearch["filters"]; initiallyOpen?: boolean }) {
  const { phrase, yearFrom, yearTo, graphMatch } = filters;
  const [field, setField] = useState<string>(phrase?.field ?? "");
  const ids = [...new Set(filters.entity)];
  const canMap = (yearFrom ?? 1950) <= 2005 && (yearTo ?? 2005) >= 1950;
  const graph = serializeCaseLinkChartUrlState({
    yearFrom: yearFrom ?? undefined, yearTo: yearTo ?? undefined,
    node: ids.length === 1 ? ids[0] : undefined,
    from: ids.length === 2 ? ids[0] : undefined,
    to: ids.length === 2 ? ids[1] : undefined,
  });
  return (
    <div className={`container ${styles.tools}`}>
      <details className={styles.advanced} open={initiallyOpen || !!phrase}>
        <summary>
          Advanced search
          {phrase && <span> · {phrase.field === "metadata" ? "Title or description" : phrase.field} · {phrase.sort}</span>}
        </summary>
        <div className={styles.fields}>
          <label>Search in
            <select form="archive-query" name="field" value={field} onChange={event => setField(event.target.value)}>
              <option value="">Standard archive search</option>
              <option value="metadata">Exact phrase · title or description</option>
              <option value="title">Exact phrase · title only</option>
              <option value="description">Exact phrase · description only</option>
            </select>
          </label>
          <label>Phrase order
            <select form="archive-query" name="sort" disabled={!field} defaultValue={phrase?.sort ?? "relevance"}>
              <option value="relevance">Relevance</option>
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
            </select>
          </label>
          <label>From year
            <input form="archive-query" type="number" min="1" max="9999" name="yearFrom" defaultValue={yearFrom ?? ""} placeholder="Any" />
          </label>
          <label>Through year
            <input form="archive-query" type="number" min="1" max="9999" name="yearTo" defaultValue={yearTo ?? ""} placeholder="Any" />
          </label>
          {!!ids.length && <label>Selected entities
            <select form="archive-query" name="match" defaultValue={graphMatch ? "graph" : ""}>
              <option value="">Any selected</option>
              <option value="graph">All · medium or high confidence</option>
            </select>
          </label>}
          <button form="archive-query" type="submit">Apply search</button>
          <Link prefetch={false} href="/search">Reset search</Link>
        </div>
        <p>Enter a phrase above without quotes. Case is ignored, punctuation and spacing are literal. Relevance places title matches first. Date ordering applies to phrase searches only.</p>
      </details>
      <div className={styles.graphJump}>
        {!canMap ? <small>Graph coverage runs from 1950 to 2005.</small> : <>
        <Link prefetch={false} href={graph ? "/graph?" + graph : "/graph"}>
          {ids.length === 2 ? "Trace path" : "Relationship graph"} →
        </Link>
        <small>{ids.length === 1 || ids.length === 2 ? "Selected entities and years only" : "Year filters only"}</small>
        </>}
      </div>
    </div>
  );
}
