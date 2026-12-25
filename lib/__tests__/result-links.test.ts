import { resultMatches } from "../result-matches";
import { hasVisibleReleases } from "../release-visibility";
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

describe("record summaries", () => {
  it("reports metadata matches even when the excerpt omits the agency", () => {
    const doc = {
      id: "hoover", naid: "124-10055-10001", title: "Memorandum from Director Hoover",
      agency: "FBI", dateLabel: "November 24, 1963", documentType: "Memorandum",
      href: "/document/hoover", tags: ["FBI"], snippet: "The thing I am concerned about",
    };
    expect(resultMatches(doc, "fbi")).toEqual(["agency", "tags"]);
    expect(resultMatches(doc, "1963")).toEqual(["date"]);
    expect(resultMatches(doc, "memorandum")).toEqual(["display title", "document type"]);
    expect(resultMatches(doc, "Hoover")).toEqual(["display title"]);
    expect(resultMatches(doc, "absent")).toEqual([]);
  });

  it("matches both raw aliases and canonical agency labels without duplicating agency", () => {
    const doc = {
      id: "dos-memo", naid: "104-10001-10001", title: "Passport memorandum",
      agency: "DOS", dateLabel: "October 1, 1963", documentType: "Memorandum",
      href: "/document/dos-memo", tags: ["DOS"], snippet: "Travel review",
    };
    expect(resultMatches(doc, "Department of State")).toEqual(["agency"]);
    expect(resultMatches(doc, "DOS")).toEqual(["agency", "tags"]);
  });

  it("keeps standalone reports out of release navigation but includes unassigned scans", () => {
    const report = { releaseSet: "primary-source" };
    expect(hasVisibleReleases([])).toBe(false);
    expect(hasVisibleReleases([report])).toBe(false);
    expect(hasVisibleReleases([{ releaseSet: "unassigned" }])).toBe(true);
    expect(hasVisibleReleases([report, { releaseSet: "2025" }])).toBe(true);
  });
});
