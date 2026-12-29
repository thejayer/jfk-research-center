import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  JFK_OFFICIAL_ALLOWED_HOSTS,
  MAX_PREVIEW_EXCERPT_CHARS,
  STORYBOARD_MAX_HASH_CHARS,
  decodeStoryboardHash,
  encodeStoryboardHash,
  isOfficialSourceUrl,
  parseCitationTokens,
  safeInternalPath,
  sanitizePlainText,
  validateStoryCatalog,
} from "../story-contracts";
import {
  JFK_MARQUEE_WINDOWS,
  JFK_TIMELINE_EVENTS,
  JFK_TIMELINE_TRACKS,
  getJfkTrack,
} from "../jfk-timeline-tracks";
import {
  JFK_DOCUMENT_REFS,
  JFK_EXPANDED_DOSSIERS,
  JFK_SEED_TOPICS,
  JFK_STORIES,
  JFK_TOPIC_DOSSIERS,
  getJfkDossier,
  getJfkStory,
} from "../jfk-stories";
import {
  buildStoryboardHashFromSavedItems,
  importStoryboardHashToSavedResearch,
} from "../jfk-storyboard";
import {
  SITEMAP_ENTITY_SLUGS,
  SITEMAP_EXPANDED_TOPIC_SLUGS,
  SITEMAP_STATIC_PATHS,
  SITEMAP_STORY_SLUGS,
  SITEMAP_TOPIC_SLUGS,
  buildCatalogSitemapEntries,
  publicSitemapUrl,
} from "../sitemap-catalog";
import { listSavedResearchItems } from "../saved-research";
import { storageKey } from "../constants";

const ROOT = process.cwd();
const FORBIDDEN_COST_IMPORT_RE =
  /@google-cloud\/bigquery|(?:from|import\s*\(|require\s*\()\s*["'](?:[^"']*\/)?warehouse(?:\.(?:ts|tsx|js|mjs|cjs))?["']/;
const FORBIDDEN_THREE_IMPORT_RE =
  /(?:from|import\s*\(|require\s*\()\s*["'](?:three(?:\/[^"']*)?|@react-three(?:\/[^"']*)?)["']/;

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function collectFiles(relDir: string): string[] {
  const fullDir = path.resolve(ROOT, relDir);
  if (!existsSync(fullDir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(fullDir)) {
    const full = path.join(fullDir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...collectFiles(path.relative(ROOT, full)));
    else if (/\.(?:ts|tsx|js|mjs|cjs)$/.test(entry)) {
      out.push(path.relative(ROOT, full));
    }
  }
  return out;
}

describe("Phase 4 contracts, 25-topic taxonomy, and stories", () => {
  it("validates the complete JFK story catalog cleanly", () => {
    const result = validateStoryCatalog({
      tracks: JFK_TIMELINE_TRACKS,
      dossiers: JFK_TOPIC_DOSSIERS,
      seedTopics: JFK_SEED_TOPICS,
      events: JFK_TIMELINE_EVENTS,
      marqueeWindows: JFK_MARQUEE_WINDOWS,
      stories: JFK_STORIES,
      allowedExternalHosts: JFK_OFFICIAL_ALLOWED_HOSTS,
      allowedEntitySlugs: SITEMAP_ENTITY_SLUGS,
      requireNeutralityCheck: true,
    });
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.stats.publishedDossierCount).toBe(17);
    expect(result.stats.seedTopicCount).toBe(8);
    expect(result.stats.trackCount).toBe(5);
    expect(result.stats.storyCount).toBe(2);
  });

  it("covers all 11 core topics, 6 expanded dossiers, and 8 seed topics (25 total)", () => {
    expect(JFK_TOPIC_DOSSIERS.length + JFK_SEED_TOPICS.length).toBe(25);
    expect(JFK_EXPANDED_DOSSIERS.length).toBe(6);
    for (const slug of SITEMAP_TOPIC_SLUGS) {
      expect(getJfkDossier(slug)?.status).toBe("published");
    }
    for (const slug of SITEMAP_EXPANDED_TOPIC_SLUGS) {
      expect(getJfkDossier(slug)?.status).toBe("published");
    }
    expect(getJfkStory("dealey-plaza-1229-1235")?.steps.length).toBeGreaterThanOrEqual(6);
    expect(getJfkStory("mexico-city-to-arrb-releases")?.steps.length).toBeGreaterThanOrEqual(6);
  });

  it("ensures all 20 documentRefs are verified in mock-data or sql/47 and bounded <= 320 chars", () => {
    const mockData = readFileSync(path.resolve(ROOT, "lib/mock-data.ts"), "utf8");
    const sql47 = readFileSync(
      path.resolve(ROOT, "sql/47_timeline_event_documents.sql"),
      "utf8",
    );
    const ids = Object.keys(JFK_DOCUMENT_REFS);
    expect(ids.length).toBe(20);
    for (const id of ids) {
      const ref = JFK_DOCUMENT_REFS[id]!;
      expect(ref.previewExcerpt.length).toBeLessThanOrEqual(MAX_PREVIEW_EXCERPT_CHARS);
      if (ref.sourceUrl) {
        expect(isOfficialSourceUrl(ref.sourceUrl)).toBe(true);
      }
      const verified =
        mockData.includes(`id: "${id}"`) ||
        mockData.includes(`"${id}":`) ||
        sql47.includes(`'${id}'`);
      expect(verified).toBe(true);
    }
  });

  it("enforces distinct non-color marker shapes across JFK's 5 timeline lanes", () => {
    const shapes = new Set(JFK_TIMELINE_TRACKS.map((t) => t.markerShape));
    expect(shapes.size).toBe(5);
    expect(getJfkTrack("constructor")).toBeNull();
    expect(getJfkTrack("__proto__")).toBeNull();
    expect(getJfkTrack("operational")?.markerShape).toBe("diamond");
  });

  it("enforces the JFK official/archival URL allowlist strictly", () => {
    expect(isOfficialSourceUrl("https://www.archives.gov/research/jfk")).toBe(true);
    expect(isOfficialSourceUrl("https://catalog.archives.gov/id/193887")).toBe(true);
    expect(isOfficialSourceUrl("https://www.history-matters.com/archive/jfk/wc")).toBe(true);
    expect(isOfficialSourceUrl("https://researchjfk.ai/document/wc-report-1964")).toBe(true);
    expect(isOfficialSourceUrl("https://www.jfklibrary.org/asset-viewer")).toBe(true);
    expect(isOfficialSourceUrl("https://www.maryferrell.org/showDoc.html?docId=1156")).toBe(true);
    expect(isOfficialSourceUrl("http://www.archives.gov/research/jfk")).toBe(false);
    expect(isOfficialSourceUrl("https://evil.example.com/archives.gov")).toBe(false);
    expect(isOfficialSourceUrl("javascript:alert(1)")).toBe(false);
    expect(isOfficialSourceUrl("https://user:pass@archives.gov/")).toBe(false);
  });

  it("rejects unsafe paths, duplicate keys, unknown keys, prototype keys, and oversized #sb=v1 hashes", () => {
    expect(safeInternalPath("/topic/dealey-plaza")).toBe("/topic/dealey-plaza");
    expect(safeInternalPath("//evil.com")).toBeNull();
    expect(safeInternalPath("https://evil.com")).toBeNull();
    expect(safeInternalPath("/a\\b")).toBeNull();
    expect(sanitizePlainText("a\u0000b\u0007c")).toBe("a b c");

    const encoded = encodeStoryboardHash({
      version: 1,
      title: "Dealey Plaza Notes",
      updatedAt: 1000,
      items: [
        {
          id: "document:wc-report-1964",
          kind: "document",
          sourceId: "wc-report-1964",
          title: "Warren Commission Report",
          href: "/document/wc-report-1964",
          addedAt: 1000,
        },
      ],
    });
    const decoded = decodeStoryboardHash(encoded);
    expect(decoded?.title).toBe("Dealey Plaza Notes");
    expect(decoded?.items).toHaveLength(1);

    const b64 = (s: string) =>
      `#sb=v1.${Buffer.from(s, "utf8").toString("base64url")}`;
    // Unknown top-level key
    expect(decodeStoryboardHash(b64('{"v":1,"t":"x","u":0,"i":[],"extra":1}'))).toBeNull();
    // Unknown item key
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"wc-report-1964","l":"W","h":"/document/wc-report-1964","evil":1}]}'),
      ),
    ).toBeNull();
    // Duplicate JSON object key
    expect(
      decodeStoryboardHash(b64('{"v":1,"v":1,"t":"x","u":0,"i":[]}')),
    ).toBeNull();
    // Prototype pollution key
    expect(
      decodeStoryboardHash(b64('{"v":1,"__proto__":{},"t":"x","u":0,"i":[]}')),
    ).toBeNull();
    // Duplicate kind:sourceId entries
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a"},{"k":"document","s":"a","l":"A2","h":"/a2"}]}'),
      ),
    ).toBeNull();
    // Oversized hash
    expect(decodeStoryboardHash(`#sb=v1.${"a".repeat(STORYBOARD_MAX_HASH_CHARS + 10)}`)).toBeNull();
  });

  it("round-trips #sb=v1 through JFK saved-research storage cleanly", () => {
    const storage = new MemoryStorage();
    const hash = buildStoryboardHashFromSavedItems("Weekend Study", [
      {
        id: "document:wc-report-1964",
        type: "document",
        sourceId: "wc-report-1964",
        title: "Warren Commission Report",
        href: "/document/wc-report-1964",
        savedAt: 1700000000000,
      },
      {
        id: "topic:dealey-plaza",
        type: "topic",
        sourceId: "dealey-plaza",
        title: "Dealey Plaza",
        href: "/topic/dealey-plaza",
        savedAt: 1700000001000,
      },
    ]);
    const imported = importStoryboardHashToSavedResearch(hash, storage, 1700000002000);
    expect(imported?.importedCount).toBe(2);
    const saved = listSavedResearchItems(storage);
    expect(saved.length).toBe(2);
    expect(storage.getItem(storageKey)).toContain("wc-report-1964");
  });

  it("parses [doc:] and [event:] inline tokens without HTML injection", () => {
    const tokens = parseCitationTokens("See [doc:wc-report-1964] and [event:tl-1963-11-22-shots-fired].");
    expect(tokens.map((t) => t.kind)).toEqual(["text", "doc", "text", "event", "text"]);
  });

  it("exports stories and expanded topics in sitemap while respecting loginGateEnabled", () => {
    expect((SITEMAP_STATIC_PATHS as readonly string[]).includes("/stories")).toBe(true);
    const urls = new Set(buildCatalogSitemapEntries({ loginGateEnabled: false }).map((e) => e.url));
    expect(urls.has(publicSitemapUrl("/stories"))).toBe(true);
    for (const slug of SITEMAP_STORY_SLUGS) {
      expect(urls.has(publicSitemapUrl(`/stories/${slug}`))).toBe(true);
    }
    for (const slug of SITEMAP_EXPANDED_TOPIC_SLUGS) {
      expect(urls.has(publicSitemapUrl(`/topic/${slug}`))).toBe(true);
    }
  });

  it("enforces zero BigQuery/warehouse imports, zero three imports, and zero raw HTML injection tokens in Phase 4 files", () => {
    const rawHtmlToken = ["dangerously", "SetInnerHTML"].join("");
    const files = Array.from(
      new Set([
        "lib/story-contracts.ts",
        "lib/jfk-timeline-tracks.ts",
        "lib/jfk-stories.ts",
        "lib/jfk-storyboard.ts",
        ...collectFiles("app/stories"),
        ...collectFiles("components/stories"),
      ]),
    );
    expect(files.length).toBeGreaterThanOrEqual(10);
    for (const rel of files) {
      const content = readFileSync(path.resolve(ROOT, rel), "utf8");
      expect(content.includes(rawHtmlToken)).toBe(false);
      expect(FORBIDDEN_COST_IMPORT_RE.test(content)).toBe(false);
      expect(FORBIDDEN_THREE_IMPORT_RE.test(content)).toBe(false);
    }
  });
});
