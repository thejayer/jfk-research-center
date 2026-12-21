import { describe, expect, it } from "vitest";
import { evidencePacket } from "../evidence-export";
import type { SavedResearchItem } from "../saved-research";

const source = (id: string, href = "/document/" + id): SavedResearchItem => ({
  id, type: "document", sourceId: id, title: "Record " + id,
  href, savedAt: Date.UTC(2026, 11, 20),
});

describe("evidencePacket", () => {
  it("preserves citation order, deep links and explicit brief notes", () => {
    const packet = evidencePacket({
      title: " Test ", question: " When? ", notes: " Verify dates ",
      items: [source("b", "/document/b?chunk=2#page-4"), source("a"), source("b")],
    });
    expect(packet).toMatchObject({ version: 1, title: "Test", question: "When?", notes: "Verify dates" });
    expect(packet.sources.map(s => [s.citation, s.sourceId, s.url])).toEqual([
      [1, "b", "https://researchjfk.ai/document/b?chunk=2#page-4"],
      [2, "a", "https://researchjfk.ai/document/a"],
    ]);
  });

  it("excludes unsafe references, extra fields and absent notes", () => {
    const item = { ...source("ok"), privateDraft: "hidden" };
    const packet = evidencePacket({ items: [
      source("x", "//other.example"), source("y", "/\\other.example"),
      source("z", "javascript:void(0)"), item,
    ] });
    expect(packet.sources).toHaveLength(1);
    expect(packet.sources[0]).toMatchObject({ citation: 1, sourceId: "ok" });
    expect(JSON.stringify(packet)).not.toMatch(/privateDraft|notes|question/);
  });
});
