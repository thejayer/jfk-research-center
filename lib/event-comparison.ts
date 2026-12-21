import type { CaseTimelineEvent } from "./api-types";
import type { CaseLinkChartUrlState } from "./case-link-chart-url";

function shared(left: string[], right: string[]) {
  const ids = new Set(right);
  return [...new Set(left.filter(id => ids.has(id)))];
}

export function compareEvents(a: CaseTimelineEvent, b: CaseTimelineEvent) {
  const years = [a, b].map(event => Number(event.date.slice(0, 4)));
  // Same coverage as fetchEntityCooccurrence. Never query an inverted range.
  const yearFrom = Math.max(1950, Math.min(...years));
  const yearTo = Math.min(2005, Math.max(...years));
  const documents = shared(a.documentLinks.map(d => d.documentId), b.documentLinks.map(d => d.documentId));
  return {
    days: Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86400000,
    entities: shared(a.relatedEntityIds, b.relatedEntityIds),
    topics: shared(a.relatedTopicIds, b.relatedTopicIds),
    documents,
    range: yearFrom <= yearTo ? { yearFrom, yearTo } : null,
  };
}

export function graphFocus(left?: string, right?: string): CaseLinkChartUrlState {
  if (left && right && left !== right) return { from: left, to: right };
  return left || right ? { node: left || right } : {};
}
