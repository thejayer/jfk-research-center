import { describe, expect, it } from "vitest";
import { resultAnchor, resultHref } from "../result-links";
import { recordIdentifier } from "../record-identifier";

describe("search to reader navigation", () => {
  it("preserves filters, page, and document deep links", () => {
    const search = "/search?q=Mexico+City&entity=cia&entity=oswald&page=3";
    const url = new URL(resultHref("/document/a?chunk=7#chunk-7", "a/b", search), "https://example.org");
    expect(url.searchParams.get("from")).toBe(search + "#" + resultAnchor("a/b"));
    expect(url.searchParams.get("chunk")).toBe("7");
    expect(url.hash).toBe("#chunk-7");
    expect(resultAnchor("a/b")).not.toEqual(resultAnchor("a b"));
    expect(resultAnchor("a#b")).toMatch(/^record-[a-f0-9-]+$/);
  });
  it("only attaches return links to searches", () => {
    for (const target of [undefined, "/search-other", "//example.org/search"]) {
      expect(resultHref("/document/a", "a", target)).toBe("/document/a");
    }
  });
  it("distinguishes NARA and local identifiers", () => {
    expect(recordIdentifier("123")).toBe("NAID 123");
    expect(recordIdentifier("104-10301-10004")).toBe("RIF 104-10301-10004");
    expect(recordIdentifier("ps-abc")).toBe("Report ID ps-abc");
  });
});
