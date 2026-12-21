import type { CaseTimelineEvent } from "./api-types";
import { PUBLIC_SITE_ORIGIN } from "./constants";
import { normalizeHttpUrl } from "./safe-url";
import { timelineEventPacketHref } from "./timeline-source-bridge";

export const emptyFilters = {
  query: "", from: "", through: "", category: "", entity: "", source: "",
};

export type TimelineFilters = typeof emptyFilters;

function references(event: CaseTimelineEvent) {
  return [...new Set(event.sourceExternal.map(normalizeHttpUrl)
    .filter((url): url is string => url !== null))];
}

export function selectEvents(events: readonly CaseTimelineEvent[], filters: TimelineFilters) {
  const query = filters.query.trim().toLowerCase();
  return events.filter(event => {
    if (filters.from && event.date < filters.from) return false;
    if (filters.through && event.date > filters.through) return false;
    if (filters.category && event.category !== filters.category) return false;
    if (filters.entity && !event.relatedEntityIds.includes(filters.entity)) return false;
    if (filters.source === "records" && !event.documentLinks.length) return false;
    if (filters.source === "linked" && !event.documentLinks.length && !references(event).length) return false;
    return !query || [event.title, event.description, ...event.relatedEntityIds, ...event.relatedTopicIds]
      .some(value => value.toLowerCase().includes(query) ||
        value.replaceAll("-", " ").toLowerCase().includes(query));
  }).sort((a, b) => a.date.localeCompare(b.date) ||
    (a.timeLocal ?? "").localeCompare(b.timeLocal ?? "") || a.id.localeCompare(b.id));
}

export function chronologyPacket(events: readonly CaseTimelineEvent[]) {
  return {
    collection: "JFK Research Center",
    scope: "Curated event summaries and source links. Verify claims against the linked records. Missing times are unknown.",
    events: events.map(event => ({
      id: event.id, date: event.date, timeLocal: event.timeLocal,
      title: event.title, summary: event.description, category: event.category,
      entities: event.relatedEntityIds, topics: event.relatedTopicIds,
      eventUrl: PUBLIC_SITE_ORIGIN + timelineEventPacketHref(event),
      documents: event.documentLinks.map(doc => ({
        ...doc, url: PUBLIC_SITE_ORIGIN + "/document/" + encodeURIComponent(doc.documentId),
      })),
      references: references(event),
    })),
  };
}
