import { describe, expect, it } from "vitest";
import type { CaseTimelineEvent, OpenQuestionsTopicCard } from "../api-types";
import {
  filterOpenQuestionsForSearch,
  filterTimelineEventsForSearch,
} from "../search-groups";

const events: CaseTimelineEvent[] = [
  {
    id: "e1",
    date: "1963-09-27",
    timeLocal: null,
    title: "Oswald travels to Mexico City",
    description: "Bus travel and visits to the Cuban and Soviet embassies.",
    category: "biographical",
    relatedEntityIds: ["oswald", "cia"],
    relatedTopicIds: ["mexico-city"],
    sourceExternal: [],
    documentLinks: [{ documentId: "104-10015-10048", title: "Cable", note: null }],
    importance: 5,
  },
  {
    id: "e2",
    date: "1979-03-29",
    timeLocal: null,
    title: "HSCA Final Report released",
    description: "Acoustic findings reviewed by the House committee.",
    category: "investigation",
    relatedEntityIds: ["hsca"],
    relatedTopicIds: ["hsca"],
    sourceExternal: [],
    documentLinks: [],
    importance: 4,
  },
];

const questions: OpenQuestionsTopicCard[] = [
  {
    slug: "mexico-city",
    title: "Mexico City",
    eyebrow: "Station",
    summary: "Tensions around Lee Harvey Oswald embassy contacts and photos.",
    href: "/open-questions/mexico-city",
    questionCount: 12,
    sourceDocCount: 40,
    tensionCounts: {},
  },
  {
    slug: "hsca",
    title: "HSCA",
    eyebrow: "Committee",
    summary: "Unresolved questions over dictabelt acoustics.",
    href: "/open-questions/hsca",
    questionCount: 8,
    sourceDocCount: 25,
    tensionCounts: {},
  },
];

describe("search group filters", () => {
  it("filters timeline events by query, entities/graphMatch, topics, and years", () => {
    expect(filterTimelineEventsForSearch(events, { q: "mexico city" }).map((e) => e.id)).toEqual(["e1"]);
    expect(filterTimelineEventsForSearch(events, { q: "embassies cuban" }).map((e) => e.id)).toEqual(["e1"]);
    expect(filterTimelineEventsForSearch(events, { q: "", yearFrom: 1970 }).map((e) => e.id)).toEqual(["e2"]);
    expect(filterTimelineEventsForSearch(events, { q: "", entities: ["oswald", "cia"], graphMatch: true }).map((e) => e.id)).toEqual(["e1"]);
    expect(filterTimelineEventsForSearch(events, { q: "", entities: ["oswald", "hsca"], graphMatch: true })).toEqual([]);
    expect(filterTimelineEventsForSearch(events, { q: "", topics: ["hsca"] }).map((e) => e.id)).toEqual(["e2"]);
  });

  it("filters open-question dossiers by query, topics, and entity labels", () => {
    expect(filterOpenQuestionsForSearch(questions, { q: "dictabelt" }).map((c) => c.slug)).toEqual(["hsca"]);
    expect(filterOpenQuestionsForSearch(questions, { q: "", topics: ["mexico-city"] }).map((c) => c.slug)).toEqual(["mexico-city"]);
    expect(
      filterOpenQuestionsForSearch(questions, {
        q: "",
        entities: ["lho"],
        entityLabels: { lho: "Lee Harvey Oswald" },
      }).map((c) => c.slug),
    ).toEqual(["mexico-city"]);
    expect(
      filterOpenQuestionsForSearch(questions, {
        q: "dictabelt",
        entities: ["oswald"],
        entityLabels: { oswald: "Lee Harvey Oswald" },
      }),
    ).toEqual([]);
    expect(
      filterOpenQuestionsForSearch(questions, {
        q: "embassy",
        entities: ["oswald"],
        entityLabels: { oswald: "Lee Harvey Oswald" },
      }).map((c) => c.slug),
    ).toEqual(["mexico-city"]);
    expect(
      filterOpenQuestionsForSearch(questions, {
        q: "",
        entities: ["toString", "__proto__"],
        entityLabels: { oswald: "Lee Harvey Oswald" },
      }),
    ).toEqual([]);
  });
});
