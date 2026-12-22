import { expect, it } from "vitest";
import {
  extractQueryFromReturnSearch,
  maxMatches,
  passageMatches,
  passageReference,
} from "../passage-search";
import { evidencePacket } from "../evidence-export";
import { formatResearchBriefMarkdown, formatResearchBriefPlainText } from "../research-brief";
import { parseSavedResearchItems, savedResearchKey } from "../saved-research";

it("extracts safe non-identifier queries from ?from=/search?q=...", () => {
  expect(extractQueryFromReturnSearch("?from=%2Fsearch%3Fq%3DMexico%2BCity")).toBe("Mexico City");
  expect(extractQueryFromReturnSearch("?from=%2Fsearch%3Fq%3D104-10301-10004")).toBe("");
  expect(extractQueryFromReturnSearch("?from=https%3A%2F%2Fevil.example%2Fsearch%3Fq%3Dx")).toBe("");
  expect(extractQueryFromReturnSearch("?from=%2F%2Fsearch%3Fq%3Dx")).toBe("");
  expect(extractQueryFromReturnSearch("?from=%2Fsearch%3Fq%3DOswald%23top")).toBe("Oswald");
  expect(extractQueryFromReturnSearch("")).toBe("");
});

it("finds literal case-insensitive matches without changing source offsets", () => {
  expect(passageMatches("🗂 A.* a.*", "a.*")).toEqual([3, 7]);
  expect(passageMatches("A & B <tag>", "<tag>")).toEqual([6]);
  expect(passageMatches(" İx ", "X")).toEqual([2]);
  expect(passageMatches("abc", " ")).toEqual([]);
  expect(passageMatches("a".repeat(5000), "a")).toHaveLength(maxMatches + 1);
});

it("distinguishes two excerpts on the same chunk and exports only the chosen text", () => {
  const ref = (span: [number, number] | null) =>
    passageReference("file/a", "Record", 0, "p. 4", "Alpha Beta", span);
  const first = ref([0, 5]);
  const second = ref([6, 10]);
  expect(new Set([first, second, ref(null)].map(savedResearchKey)).size).toBe(3);
  const packet = evidencePacket({ items: [{ ...first, id: savedResearchKey(first), savedAt: 0 }] });
  expect(packet.sources[0].url).toBe("https://researchjfk.ai/document/file%2Fa?chunk=0#chunk-0");
  expect(packet.sources[0].context).toContain("Alpha");
  expect(JSON.stringify(packet)).not.toContain("Beta");
  expect(ref(null).context).not.toContain("Alpha");
  expect(passageReference("id", "Doc", -2, "", "", null).href).toBe("/document/id?chunk=-2#chunk--2");
});

it("preserves selected columns, line endings and literal markup after storage and export", () => {
  const text = " NAME    YEAR\nLee\t1963\n~~~\n*REDACTED* [illegible](sic) ";
  const item = passageReference("id", "Record", 1, "p. 4", text, [0, text.length]);
  const items = parseSavedResearchItems(JSON.parse(JSON.stringify([{ ...item, savedAt: 1 }])));
  const quote = "Transcript excerpt “" + text + "”";
  expect(evidencePacket({ items }).sources[0].context).toBe(quote);
  expect(formatResearchBriefPlainText({ items })).toContain(quote);
  expect(formatResearchBriefMarkdown({ items })).toContain("\n~~~~\n" + quote + "\n~~~~\n");
});
