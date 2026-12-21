import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import type { CaseTimelineEvent, CooccurrenceGraph } from "@/lib/api-types";
import { serializeCaseLinkChartUrlState } from "@/lib/case-link-chart-url";
import { compareEvents, graphFocus } from "@/lib/event-comparison";
import { timelineEventPacketHref } from "@/lib/timeline-source-bridge";
import styles from "./custom-timeline.module.css";

const Chart = dynamic(() => import("@/components/graph/case-link-chart").then(m => m.CaseLinkChart), {
  loading: () => <p role="status">Preparing chart…</p>,
});

function label(id: string) {
  return id.replaceAll("-", " ");
}

export function EventComparison({ pair, remove }: {
  pair: [CaseTimelineEvent, CaseTimelineEvent];
  remove: (event: CaseTimelineEvent) => void;
}) {
  const [left, right] = pair;
  const { days, documents, entities, topics, range } = compareEvents(left, right);
  const [selected, setSelected] = useState(() => pair.map(e => e.relatedEntityIds[0] ?? ""));
  const [graph, setGraph] = useState<CooccurrenceGraph | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const focus = graphFocus(selected[0], selected[1]);
  const params = serializeCaseLinkChartUrlState({ ...range, ...focus });
  const canMap = range && selected.some(Boolean);

  async function showGraph() {
    if (!range || status === "loading") return;
    setStatus("loading");
    try {
      const response = await fetch("/api/graph?" + serializeCaseLinkChartUrlState(range));
      if (!response.ok) throw new Error("Graph unavailable");
      const data: CooccurrenceGraph = await response.json();
      if (data.appliedRange.yearFrom !== range.yearFrom || data.appliedRange.yearTo !== range.yearTo)
        throw new Error("Unexpected graph range");
      setGraph(data);
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <p>{days === 0 ? "Same calendar day" : days + (days === 1 ? " calendar day apart" : " calendar days apart")}</p>
      <div className={styles.pair}>
        {pair.map((event, index) => (
          <article key={event.id}>
            <div className="eyebrow">Event {index + 1} · {event.category}</div>
            <strong>{event.date} · {event.timeLocal ? event.timeLocal + " local" : "Time unknown"}</strong>
            <h3><Link prefetch={false} href={timelineEventPacketHref(event)}>{event.title}</Link></h3>
            <p>{event.description}</p>
            <details>
              <summary>Archival records ({event.documentLinks.length})</summary>
              {event.documentLinks.map(doc => (
                <p key={doc.documentId}>
                  <Link prefetch={false} href={"/document/" + encodeURIComponent(doc.documentId)}>
                    {doc.title || doc.documentId}
                  </Link>
                  {doc.note && " · " + doc.note}
                </p>
              ))}
            </details>
            {event.relatedEntityIds.length ? (
              <label>Graph entity for event {index + 1}
                <select value={selected[index]} onChange={e =>
                  setSelected(selected.map((id, i) => i === index ? e.target.value : id))}>
                  {[...new Set(event.relatedEntityIds)].map(id =>
                    <option key={id} value={id}>{label(id)}</option>)}
                </select>
              </label>
            ) : <p>No tagged entities</p>}
            <button type="button" onClick={() => remove(event)}>Remove event {index + 1}</button>
          </article>
        ))}
      </div>
      <h3>Shared evidence and tags</h3>
      <p>Entities · {entities.map(label).join(", ") || "None"}</p>
      <p>Topics · {topics.map(label).join(", ") || "None"}</p>
      <p>Shared records · {documents.length || "None"}</p>
      {documents.map(id => <p key={id}>
        <Link prefetch={false} href={"/document/" + encodeURIComponent(id)}>
          {left.documentLinks.find(d => d.documentId === id)?.title || id}
        </Link>
      </p>)}
      {!range ? <p>These dates are outside graph coverage (1950–2005).</p> :
        canMap ? <>
          <h3>Relationship graph · {range.yearFrom}–{range.yearTo}</h3>
          <p>Coverage runs from 1950 to 2005. The graph uses whole years.
            Shared mentions alone do not establish a relationship.</p>
          <p>{focus.node ? "Focus on " + label(focus.node) :
            "Trace a path from " + label(selected[0]) + " to " + label(selected[1])}</p>
          <div className={styles.tools}>
            {!graph && <button type="button" onClick={showGraph} disabled={status === "loading"}>
              {status === "loading" ? "Loading graph…" : "Show relationship graph"}
            </button>}
            <Link href={"/graph?" + params} target="_blank" rel="noopener noreferrer" prefetch={false}>
              Open selection in a new tab
            </Link>
          </div>
          {status === "failed" && <p role="alert">Graph unavailable. Try again or open the selection in a new tab.</p>}
          {graph && <Chart key={params} embedded initial={graph} initialUrlState={focus} />}
        </> : <p>Neither event has a tagged entity to map.</p>}
    </>
  );
}
