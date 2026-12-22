import { describe, expect, it } from "vitest";
import {
  extractArchivalCompoundTokens,
  extractSearchTokens,
  ocrLookupTokens,
  ocrTokenParams,
  passageMatchTokens,
} from "../search-tokens";

describe("search tokens", () => {
  it("extracts the same [a-z0-9]{3,} tokens sql/33 indexes", () => {
    expect(extractSearchTokens("Oswald")).toEqual(["oswald"]);
    expect(extractSearchTokens("  MEXICO CITY ")).toEqual(["mexico", "city"]);
    expect(extractSearchTokens("CIA")).toEqual(["cia"]);
    expect(extractSearchTokens("to")).toEqual([]);
  });

  it("dedupes and caps token count", () => {
    expect(extractSearchTokens("oswald oswald LEE")).toEqual(["oswald", "lee"]);
    const many = extractSearchTokens(
      "one two three four five six seven eight nine ten",
    );
    expect(many).toHaveLength(8);
  });

  it("builds only exact OCR token parameters", () => {
    expect(ocrTokenParams([])).toEqual({});
    expect(ocrTokenParams(["oswald", "1963"])).toEqual({
      ocrTok0: "oswald",
      ocrTok1: "1963",
    });
  });

  it("extracts archival compound tokens when needed", () => {
    expect(extractArchivalCompoundTokens("CD 1 CE 16 WC.1 DP-03")).toEqual([
      "cd1",
      "ce16",
      "wc1",
      "dp03",
    ]);
  });
});

describe("OCR lookup tokens", () => {
  it("drops stopwords and short tokens while keeping acronyms, numbers, and archival terms", () => {
    expect(ocrLookupTokens("THE CIA and Oswald OSWALD re 12 1963 201 memo subject"))
      .toEqual(["cia", "oswald", "1963", "201", "memo", "subject"]);
  });

  it("keeps live 3+-char lookups working for CE 399 and falls back to compounds for CD 1", () => {
    expect(ocrLookupTokens("CE 399")).toEqual(["399"]);
    expect(ocrLookupTokens("CD 1")).toEqual(["cd1"]);
    expect(ocrLookupTokens("WC 1")).toEqual(["wc1"]);
    expect(ocrLookupTokens("DP 03")).toEqual(["dp03"]);
  });

  it("enforces normalized archival compounds during mention passage verification without dropping lookup tokens", () => {
    expect(passageMatchTokens("CE 399")).toEqual(["ce399"]);
    expect(passageMatchTokens("CE 399 Oswald")).toEqual(["oswald", "ce399"]);
    expect(passageMatchTokens("CE 399 and 399 Elm")).toEqual(["399", "elm", "ce399"]);
    expect(passageMatchTokens("CD 1 Oswald")).toEqual(["oswald", "cd1"]);
    expect(passageMatchTokens("Oswald Ruby")).toEqual(["oswald", "ruby"]);
    expect(passageMatchTokens("CD 1")).toEqual(["cd1"]);
    const longQuery = "CD 1 alpha beta gamma delta epsilon zeta eta theta iota";
    const lookup = ocrLookupTokens(longQuery);
    const passage = passageMatchTokens(longQuery);
    expect(lookup).toEqual(["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta"]);
    expect(passage).toEqual([...lookup, "cd1"]);
  });

  it("caps the unique tokens after filtering", () => {
    expect(ocrLookupTokens(
      "the and for with from that this was Oswald OSWALD Lee CIA FBI Dallas Mexico City 1963 201",
    )).toEqual(["oswald", "lee", "cia", "fbi", "dallas", "mexico", "city", "1963"]);
  });

  it("returns no tokens for an all-stopword query", () => {
    expect(ocrLookupTokens("The AND with")).toEqual([]);
  });
});
