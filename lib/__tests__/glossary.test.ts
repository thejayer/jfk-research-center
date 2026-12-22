import { describe, expect, it } from "vitest";
import {
  ARCHIVAL_ABBREVIATIONS,
  cryptonymDigraph,
  filterArchivalTerms,
  filterCryptonyms,
} from "../glossary";
import { buildCryptonymGlossary, buildEntityResponse } from "../mock-data";

describe("glossary helpers", () => {
  it("resolves known CIA digraph prefixes and ignores unknown ones", () => {
    expect(cryptonymDigraph("AMLASH-1")).toEqual({
      code: "AM",
      label: "Cuba operations",
    });
    expect(cryptonymDigraph("lienvoy")).toEqual({
      code: "LI",
      label: "Mexico City station operations",
    });
    expect(cryptonymDigraph("UNKNOWN")).toBeNull();
    expect(cryptonymDigraph("toString")).toBeNull();
    expect(cryptonymDigraph("A")).toBeNull();
  });

  it("filters mock cryptonyms by query, status, and digraph", () => {
    const entries = buildCryptonymGlossary();
    expect(entries.length).toBeGreaterThanOrEqual(10);
    expect(entries.some((e) => e.cryptonym === "AMLASH")).toBe(true);
    expect(entries.some((e) => e.status === "partial")).toBe(true);

    expect(
      filterCryptonyms(entries, { query: "cubela" }).map((e) => e.cryptonym),
    ).toEqual(["AMLASH", "AMLASH-1"]);

    expect(
      filterCryptonyms(entries, { status: "partial" }).map((e) => e.cryptonym),
    ).toEqual(["LICOZY"]);

    expect(
      filterCryptonyms(entries, { digraph: "GP" }).map((e) => e.cryptonym),
    ).toEqual(["GPFLOOR", "GPIDEAL"]);

    expect(
      filterCryptonyms(entries, { query: "oswald", digraph: "GP" }).map(
        (e) => e.cryptonym,
      ),
    ).toEqual(["GPFLOOR"]);
  });

  it("keeps archival abbreviations populated and filterable", () => {
    expect(ARCHIVAL_ABBREVIATIONS.length).toBeGreaterThanOrEqual(10);
    expect(filterArchivalTerms(ARCHIVAL_ABBREVIATIONS, "").length).toBe(
      ARCHIVAL_ABBREVIATIONS.length,
    );
    expect(
      filterArchivalTerms(ARCHIVAL_ABBREVIATIONS, "record identification").map(
        (t) => t.term,
      ),
    ).toEqual(["RIF"]);
  });

  it("returns fresh arrays from buildCryptonymGlossary", () => {
    const first = buildCryptonymGlossary();
    first[0]!.relatedEntityIds.push("mutated");
    const second = buildCryptonymGlossary();
    expect(second[0]!.relatedEntityIds).not.toContain("mutated");
  });

  it("ensures every mock cryptonym related entity resolves in mock mode", () => {
    const ids = new Set(
      buildCryptonymGlossary().flatMap((entry) => entry.relatedEntityIds),
    );
    for (const id of ids) {
      expect(buildEntityResponse(id), `missing mock entity: ${id}`).not.toBeNull();
    }
  });
});
