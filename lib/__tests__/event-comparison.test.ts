import { describe, expect, it } from "vitest";
import { compareEvents, graphFocus } from "../event-comparison";
import type { CaseTimelineEvent } from "../api-types";

const a: CaseTimelineEvent = {
  id: "a", date: "1964-02-28", timeLocal: null, title: "A",
  description: "", category: "investigation", importance: 1,
  relatedEntityIds: ["cia", "oswald", "cia"], relatedTopicIds: ["x"],
  documentLinks: [{ documentId: "123", title: "Report", note: null }],
  sourceExternal: [],
};
const b = { ...a, id: "b", date: "1964-03-01", relatedEntityIds: ["cia"], relatedTopicIds: [] };

describe("timeline comparison", () => {
  it("compares calendar dates across leap day in either order", () => {
    expect(compareEvents(b, a)).toEqual({
      days: 2, entities: ["cia"], topics: [], documents: ["123"],
      range: { yearFrom: 1964, yearTo: 1964 },
    });
    expect(compareEvents(a, b).days).toBe(2);
    expect(compareEvents(a, { ...b, date: a.date }).days).toBe(0);
  });

  it("uses record identifiers even when titles match", () => {
    const other = { ...b, documentLinks: [{ ...a.documentLinks[0], documentId: "456" }] };
    expect(compareEvents(a, other).documents).toEqual([]);
  });

  it("clips partial coverage and rejects disjoint ranges", () => {
    const early = { ...a, date: "1939-01-01" };
    const late = { ...b, date: "2025-01-01" };
    expect(compareEvents(early, late).range).toEqual({ yearFrom: 1950, yearTo: 2005 });
    expect(compareEvents(early, early).range).toBeNull();
    expect(compareEvents(late, late).range).toBeNull();
  });

  it("distinguishes a node from a path or absent tags", () => {
    expect(graphFocus("a", "b")).toEqual({ from: "a", to: "b" });
    expect(graphFocus("a", "a")).toEqual({ node: "a" });
    expect(graphFocus("", "b")).toEqual({ node: "b" });
    expect(graphFocus("", "")).toEqual({});
  });
});
