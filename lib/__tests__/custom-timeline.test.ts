import { describe, expect, it } from "vitest";
import type { CaseTimelineEvent } from "../api-types";
import { chronologyPacket, emptyFilters, selectEvents } from "../custom-timeline";

const first: CaseTimelineEvent = {
  id: "a/b", date: "1963-11-22", timeLocal: null, title: "Report",
  description: "Mexico City visit", category: "investigation", importance: 1,
  relatedEntityIds: ["cia"], relatedTopicIds: ["cold-war"],
  documentLinks: [{ documentId: "x/y", title: null, note: "Page 3" }],
  sourceExternal: ["javascript:example", "https://example.org/file"],
};
const last = { ...first, id: "b", date: "1963-11-25", documentLinks: [], relatedEntityIds: ["other"] };
const events = [last, first];

describe("custom chronology", () => {
  it("combines exact tags, text, date boundaries and category without changing the input", () => {
    const filters = { ...emptyFilters, from: first.date, through: last.date, query: "MEXICO city" };
    expect(selectEvents(events, filters)).toEqual([first, last]);
    expect(selectEvents(events, { ...filters, query: "cold war", entity: "cia" })).toEqual([first]);
    expect(selectEvents(events, { ...filters, category: "death" })).toEqual([]);
    expect(selectEvents(events, { ...filters, through: "1960-01-01" })).toEqual([]);
    expect(events[0]).toBe(last);
  });

  it("separates archival documents from valid external links", () => {
    const rows = [...events, { ...last, sourceExternal: ["javascript:example"] }];
    expect(selectEvents(rows, { ...emptyFilters, source: "linked" })).toEqual([first, last]);
    expect(selectEvents(rows, { ...emptyFilters, source: "records" })).toEqual([first]);
  });

  it("exports just the matches with source attribution and unknown times intact", () => {
    const packet = chronologyPacket(selectEvents(events, { ...emptyFilters, entity: "cia" }));
    expect(packet.events).toHaveLength(1);
    expect(packet.events[0]).toMatchObject({
      timeLocal: null, eventUrl: "https://researchjfk.ai/timeline/event/a%2Fb",
      documents: [{ note: "Page 3", url: "https://researchjfk.ai/document/x%2Fy" }],
      references: ["https://example.org/file"],
    });
  });
});
