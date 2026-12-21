"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { CaseTimelineEvent, CooccurrenceGraph } from "@/lib/api-types";
import { eventsForSelection } from "@/lib/graph-events";
import { timelineEventPacketHref } from "@/lib/timeline-source-bridge";

export function RelatedEvents({ ids, range }: {
  ids: string[];
  range: CooccurrenceGraph["appliedRange"];
}) {
  const [events, setEvents] = useState<CaseTimelineEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);

  async function load() {
    if (pending.current || events) return;
    pending.current = true;
    setFailed(false);
    try {
      const response = await fetch("/api/timeline");
      if (!response.ok) throw new Error("Timeline unavailable");
      const data = await response.json();
      if (!Array.isArray(data.events)) throw new Error("Missing events");
      setEvents(data.events);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
    }
  }

  const matches = events ? eventsForSelection(events, ids, range) : [];
  return (
    <details onToggle={e => { if (e.currentTarget.open) void load(); }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        Related events{events && " (" + matches.length + ")"}
      </summary>
      <p>
        Timeline entries tagged with {ids.length === 2 ? "both entities" : "this entity"} in {range.yearFrom}–{range.yearTo}.
        These tags do not count as shared records.
      </p>
      {failed ? (
        <p role="alert">Timeline unavailable. <button type="button" onClick={load}>Retry</button></p>
      ) : !events ? (
        <p role="status">Loading events…</p>
      ) : !matches.length ? (
        <p role="status">No matching tags in these years.</p>
      ) : (
        <ol style={{ paddingLeft: 20, maxHeight: 300, overflowY: "auto" }}>
          {matches.map(event => (
            <li key={event.id} style={{ marginBottom: 12 }}>
              <time dateTime={event.date}>{event.date}</time><br />
              <Link prefetch={false} href={timelineEventPacketHref(event)}>{event.title}</Link>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
