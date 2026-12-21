import { describe, expect, it } from "vitest";
import { eventRecordHref, eventsForSelection } from "../graph-events";

describe("timeline links on the relationship graph", () => {
  const range = { yearFrom: 1963, yearTo: 1964 };
  const pair = { date: "1964-12-31", relatedEntityIds: ["cia", "oswald"] };
  const single = { date: "1963-01-01", relatedEntityIds: ["oswald"] };
  const events = [pair, single, { ...pair, date: "1962-12-31" }, { ...pair, date: "1965-01-01" }];

  it("includes boundary dates in order without reordering the timeline", () => {
    expect(eventsForSelection(events, ["oswald"], range)).toEqual([single, pair]);
    expect(events[0]).toBe(pair);
  });

  it("requires all selected tags and never guesses from partial names", () => {
    expect(eventsForSelection(events, ["oswald", "cia"], range)).toEqual([pair]);
    expect(eventsForSelection(events, ["osw"], range)).toEqual([]);
    expect(eventsForSelection(events, [], range)).toEqual([]);
  });

  it("limits the archive to the event year and escapes the entity", () => {
    expect(eventRecordHref("a&b", single.date)).toBe("/search?entity=a%26b&yearFrom=1963&yearTo=1963");
    expect(eventRecordHref("cia", "")).toBe("/search?entity=cia");
  });
});
