import type { CaseTimelineEvent, CooccurrenceGraph } from "./api-types";

type TaggedEvent = Pick<CaseTimelineEvent, "date" | "relatedEntityIds">;

/** Timeline tags are independent of the records counted by a graph edge. */
export function eventsForSelection<T extends TaggedEvent>(
  events: readonly T[],
  ids: readonly string[],
  { yearFrom, yearTo }: CooccurrenceGraph["appliedRange"],
): T[] {
  if (!ids.length) return [];
  return events.filter(event => {
    const year = Number(event.date.slice(0, 4));
    return year >= yearFrom && year <= yearTo &&
      ids.every(id => event.relatedEntityIds.includes(id));
  }).sort((a, b) => a.date.localeCompare(b.date));
}

export function eventRecordHref(id: string, date: string) {
  const year = date.slice(0, 4);
  const params = new URLSearchParams({ entity: id });
  if (/^\d{4}$/.test(year)) {
    params.set("yearFrom", year);
    params.set("yearTo", year);
  }
  return "/search?" + params.toString();
}
