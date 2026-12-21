"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { CaseTimelineEvent } from "@/lib/api-types";
import { chronologyPacket, emptyFilters, selectEvents } from "@/lib/custom-timeline";
import { timelineEventPacketHref } from "@/lib/timeline-source-bridge";
import styles from "./custom-timeline.module.css";

function download(events: CaseTimelineEvent[]) {
  const blob = new Blob([JSON.stringify(chronologyPacket(events), null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "JFK-timeline.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function CustomTimeline({ events }: { events: CaseTimelineEvent[] }) {
  const [filters, setFilters] = useState(emptyFilters);
  const entities = useMemo(() =>
    Array.from(new Set(events.flatMap(e => e.relatedEntityIds))).sort(), [events]);
  const categories = useMemo(() => Array.from(new Set(events.map(e => e.category))).sort(), [events]);
  const matches = useMemo(() => selectEvents(events, filters), [events, filters]);
  const reversed = filters.through && filters.from > filters.through;
  const bind = (key: keyof typeof filters) => ({
    value: filters[key],
    onChange: ({ target }: { target: { value: string } }) =>
      setFilters({ ...filters, [key]: target.value }),
  });

  return (
    <section className={styles.workspace} aria-labelledby="custom-title">
      <h2 id="custom-title">Build a chronology</h2>
      <div className={styles.fields}>
        <label>Words or phrase
          <input type="search" placeholder="Try Mexico City" {...bind("query")} />
        </label>
        <label>From<input type="date" {...bind("from")} /></label>
        <label>Through<input type="date" {...bind("through")} /></label>
        <label>Person, agency or other tag
          <select {...bind("entity")}>
            <option value="">All entities</option>
            {entities.map(id => <option key={id} value={id}>{id.replaceAll("-", " ")}</option>)}
          </select>
        </label>
        <label>Category
          <select {...bind("category")}>
            <option value="">All categories</option>
            {categories.map(id => <option key={id} value={id}>{id[0].toUpperCase() + id.slice(1)}</option>)}
          </select>
        </label>
        <label>Sources
          <select {...bind("source")}>
            <option value="">All events</option>
            <option value="linked">Document or external reference</option>
            <option value="records">Archival document required</option>
          </select>
        </label>
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={() => setFilters({ ...filters, from: "1963-11-22", through: "1963-11-25" })}>
          Nov 22–25, 1963
        </button>
        <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        <button type="button" disabled={!matches.length} onClick={() => download(matches)}>Download JSON</button>
      </div>
      <p className="muted">The download contains matching summaries and source links for use with your own tools. It excludes document text. Your browser creates the file locally.</p>
      <p role="status">
        {reversed ? "Choose an end date on or after the start date." :
          matches.length ? matches.length + " of " + events.length + " events" : "No matching events. Try a wider date range or clear the filters."}
      </p>
      <ol className={styles.sequence} aria-label="Matching events">
        {matches.map(event => (
          <li key={event.id}>
            <div className={styles.when}>
              <time dateTime={event.date}>{event.date}</time>
              <small>{event.timeLocal ? event.timeLocal + " local" : "Time unknown"}</small>
            </div>
            <div>
              <div className="eyebrow">{event.category} · {event.documentLinks.length} archival {event.documentLinks.length === 1 ? "record" : "records"}</div>
              <h3><Link prefetch={false} href={timelineEventPacketHref(event)}>{event.title}</Link></h3>
              <p>{event.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
