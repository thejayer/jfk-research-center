import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DOCUMENT_EXCERPTS_HEADING,
  MATCHED_PASSAGES_HEADING,
  mentionExcerptsSectionTitle,
  textContainsAlias,
  windowExcerptAroundAlias,
} from "../excerpt-window";

describe("windowExcerptAroundAlias", () => {
  it("centers the window on an alias already present in the stored text", () => {
    const prefix = "x".repeat(400);
    const suffix = "y".repeat(400);
    const text = `${prefix} Lee Harvey Oswald fired ${suffix}`;
    const window = windowExcerptAroundAlias(text, ["Oswald"], 80);
    expect(window).toContain("Oswald");
    expect(textContainsAlias(window, ["Oswald"])).toBe(true);
    expect(window.startsWith("… ")).toBe(true);
    expect(window.endsWith(" …")).toBe(true);
    expect(window.length).toBeLessThan(text.length);
  });

  it("returns the leading slice when the stored text has no alias", () => {
    const text = "The commission reviewed the rifle and the backyard photograph.";
    expect(windowExcerptAroundAlias(text, ["Oswald"], 40)).toBe(
      text.slice(0, 40),
    );
    expect(textContainsAlias(text, ["Oswald"])).toBe(false);
  });
});

describe("mentionExcerptsSectionTitle", () => {
  it("uses Matched passages only when every shown excerpt contains an alias", () => {
    expect(
      mentionExcerptsSectionTitle(
        [{ excerpt: "… Oswald was in the depository …" }],
        ["Oswald"],
      ),
    ).toBe(MATCHED_PASSAGES_HEADING);
  });

  it("uses Document excerpts when a window does not contain the alias", () => {
    expect(
      mentionExcerptsSectionTitle(
        [
          { excerpt: "The rifle was found on the sixth floor." },
          { excerpt: "Oswald was in the depository." },
        ],
        ["Oswald"],
      ),
    ).toBe(DOCUMENT_EXCERPTS_HEADING);
  });
});

describe("entity HTML mention heading", () => {
  it("chooses the heading from the in-memory alias window, not a new scan", () => {
    const entityPage = readFileSync(
      path.join(process.cwd(), "app/entity/[slug]/page.tsx"),
      "utf8",
    );
    expect(entityPage).toContain("mentionExcerptsSectionTitle");
    expect(entityPage).not.toMatch(/title="Matched passages"/);
    const warehouse = readFileSync(
      path.join(process.cwd(), "lib/warehouse.ts"),
      "utf8",
    );
    expect(warehouse).toContain('from "./excerpt-window"');
    expect(warehouse).toContain("windowExcerptAroundAlias");
    const fetchEntity = warehouse.slice(
      warehouse.indexOf("async function fetchEntityMentionSnippets"),
      warehouse.indexOf("export async function fetchTopic"),
    );
    expect(fetchEntity).toContain("truncateAround(ocr.excerpt, entity.aliases");
    expect(fetchEntity).not.toMatch(/jfk_text_chunks/);
  });
});
