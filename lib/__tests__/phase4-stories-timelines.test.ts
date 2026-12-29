import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  JFK_OFFICIAL_ALLOWED_HOSTS,
  MAX_PREVIEW_EXCERPT_CHARS,
  STORYBOARD_MAX_HASH_CHARS,
  STORYBOARD_MAX_ITEMS,
  decodeStoryboardHash,
  encodeStoryboardHash,
  isDocumentRefResolvable,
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
  buildStoryboardHashResultFromSavedItems,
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
import { TRAJECTORY_PRESETS } from "../trajectory-presets";
import { listSavedResearchItems } from "../saved-research";
import { storageKey } from "../constants";

const ROOT = process.cwd();
const FORBIDDEN_COST_IMPORT_RE =
  /@google-cloud\/bigquery|(?:from|import\s*\(|require\s*\()\s*["'`](?:[^"'`]*\/)?warehouse(?:-(?:search-sql|request-context))?(?:\.(?:ts|tsx|js|mjs|cjs))?["'`]/;
const FORBIDDEN_THREE_IMPORT_RE =
  /(?:from|import\s*\(|require\s*\()\s*["'`](?:three(?:\/[^"'`]*)?|@react-three(?:\/[^"'`]*)?)["'`]/;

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
    expect(result.stats.publishedDossierCount).toBe(25);
    expect(result.stats.seedTopicCount).toBe(0);
    expect(result.stats.trackCount).toBe(5);
    expect(result.stats.storyCount).toBe(3);
  });

  it("rejects empty story.steps in validateStoryCatalog", () => {
    const emptyStory = { ...JFK_STORIES[0]!, slug: "empty-story", steps: [] };
    const result = validateStoryCatalog({
      tracks: JFK_TIMELINE_TRACKS,
      dossiers: JFK_TOPIC_DOSSIERS,
      seedTopics: JFK_SEED_TOPICS,
      events: JFK_TIMELINE_EVENTS,
      marqueeWindows: JFK_MARQUEE_WINDOWS,
      stories: [emptyStory],
      allowedExternalHosts: JFK_OFFICIAL_ALLOWED_HOSTS,
      allowedEntitySlugs: SITEMAP_ENTITY_SLUGS,
      requireNeutralityCheck: true,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("must have at least one step"))).toBe(true);
  });

  it("covers all 11 core topics and 14 expanded dossiers (25 published, 0 seed) with canonical eventIds", async () => {
    const promotedSlugs = [
      "oswald-defection-ussr",
      "new-orleans-1963",
      "fair-play-for-cuba",
      "secret-service-motorcade",
      "cia-201-file-history",
      "fbi-dallas-field-office",
      "2017-2025-release-waves",
      "witness-testimony-index",
    ] as const;
    const verifyUrl = pathToFileURL(
      path.resolve(ROOT, "scripts/topics/verify.mjs"),
    ).href;
    const { RAW_ROUTE_PATH_RE: rawRoutePathRe } = (await import(
      /* @vite-ignore */ verifyUrl
    )) as { RAW_ROUTE_PATH_RE: RegExp };
    const sitemapUrls = new Set(
      buildCatalogSitemapEntries({ loginGateEnabled: false }).map((e) => e.url),
    );

    expect(JFK_TOPIC_DOSSIERS.length).toBe(25);
    expect(JFK_SEED_TOPICS.length).toBe(0);
    expect(JFK_EXPANDED_DOSSIERS.length).toBe(14);
    expect(SITEMAP_EXPANDED_TOPIC_SLUGS.length).toBe(14);
    for (const slug of SITEMAP_TOPIC_SLUGS) {
      expect(getJfkDossier(slug)?.status).toBe("published");
    }
    for (const slug of SITEMAP_EXPANDED_TOPIC_SLUGS) {
      expect(getJfkDossier(slug)?.status).toBe("published");
    }
    for (const slug of promotedSlugs) {
      const dossier = getJfkDossier(slug);
      expect(dossier?.status).toBe("published");
      expect(dossier?.chapters.length).toBeGreaterThanOrEqual(3);
      expect(dossier?.openTensions.length).toBeGreaterThanOrEqual(2);
      expect(sitemapUrls.has(publicSitemapUrl(`/topic/${slug}`))).toBe(true);
      const texts = [
        dossier!.title,
        dossier!.eyebrow,
        dossier!.summary,
        dossier!.lead,
        dossier!.scopeNote,
        ...dossier!.chapters.flatMap((c) => [c.title, c.summary, ...c.prose, ...(c.keyTakeaways ?? [])]),
        ...dossier!.openTensions.flatMap((t) => [t.title, t.summary]),
      ];
      for (const text of texts) {
        expect(text.includes("`")).toBe(false);
        expect(rawRoutePathRe.test(text)).toBe(false);
        expect(text.includes("[tl-")).toBe(false);
      }
      for (const chapter of dossier!.chapters) {
        for (const evId of chapter.linkedEventIds ?? []) {
          expect(evId.startsWith("case-")).toBe(false);
        }
      }
    }
    for (const dossier of JFK_TOPIC_DOSSIERS) {
      for (const evId of dossier.eventIds) {
        expect(evId.startsWith("case-")).toBe(false);
      }
    }
    expect(getJfkStory("dealey-plaza-1229-1235")?.steps.length).toBeGreaterThanOrEqual(6);
    expect(getJfkStory("mexico-city-to-arrb-releases")?.steps.length).toBeGreaterThanOrEqual(6);
    expect(getJfkStory("oswald-1959-minsk-to-new-orleans-1963")?.steps.length).toBe(6);
  });

  it("matches dual-mode mockResolvable/warehouseResolvable strictly against mock-data, sql/47, and aliases", () => {
    const mockData = readFileSync(path.resolve(ROOT, "lib/mock-data.ts"), "utf8");
    const sql47 = readFileSync(
      path.resolve(ROOT, "sql/47_timeline_event_documents.sql"),
      "utf8",
    );
    const mockAliases: Record<string, string> = {
      "ps-warren-report": "wc-report-1964",
    };
    const warehouseAliases: Record<string, string> = {
      "wc-report-1964": "ps-warren-report",
    };

    const ids = Object.keys(JFK_DOCUMENT_REFS);
    expect(ids.length).toBe(20);
    for (const id of ids) {
      const ref = JFK_DOCUMENT_REFS[id]!;
      expect(ref.previewExcerpt.length).toBeLessThanOrEqual(MAX_PREVIEW_EXCERPT_CHARS);
      if (ref.sourceUrl) {
        expect(isOfficialSourceUrl(ref.sourceUrl)).toBe(true);
      }
      const mockTarget = Object.hasOwn(mockAliases, id) ? mockAliases[id]! : id;
      const inMock = mockData.includes(`id: "${mockTarget}"`);
      const warehouseTarget = Object.hasOwn(warehouseAliases, id)
        ? warehouseAliases[id]!
        : id;
      const inSql47 = sql47.includes(`'${warehouseTarget}'`);
      expect(inMock || inSql47).toBe(true);
      expect(ref.mockResolvable).toBe(inMock);
      expect(ref.warehouseResolvable).toBe(inSql47);
      expect(isDocumentRefResolvable(ref, "mock")).toBe(inMock);
      expect(isDocumentRefResolvable(ref, "warehouse")).toBe(inSql47);
    }
    expect(JFK_DOCUMENT_REFS["ps-arrb-report"]?.mockResolvable).toBe(false);
    expect(JFK_DOCUMENT_REFS["ps-arrb-report"]?.warehouseResolvable).toBe(true);
    expect(JFK_DOCUMENT_REFS["ps-church-book-v"]?.mockResolvable).toBe(false);
    expect(JFK_DOCUMENT_REFS["ps-church-book-v"]?.warehouseResolvable).toBe(true);
    expect(JFK_DOCUMENT_REFS["hsca-final-report"]?.mockResolvable).toBe(true);
    expect(JFK_DOCUMENT_REFS["hsca-final-report"]?.warehouseResolvable).toBe(false);
  });

  it("verifies Dealey Plaza schematic preset IDs and Step 2/3 bundle coverage", () => {
    const presetIds = new Set(TRAJECTORY_PRESETS.map((p) => p.id));
    const story = getJfkStory("dealey-plaza-1229-1235")!;
    const schematicSteps = story.steps.filter(
      (s) => s.stage.kind === "dealey-plaza-schematic",
    );
    expect(schematicSteps.length).toBeGreaterThanOrEqual(2);
    for (const step of schematicSteps) {
      if (step.stage.kind !== "dealey-plaza-schematic") continue;
      expect(presetIds.has(step.stage.activePresetId)).toBe(true);
      for (const line of step.stage.lines) {
        if (line.presetId) expect(presetIds.has(line.presetId)).toBe(true);
      }
    }
    const step2 = schematicSteps[0]!.stage;
    const step3 = schematicSteps[1]!.stage;
    if (
      step2.kind === "dealey-plaza-schematic" &&
      step3.kind === "dealey-plaza-schematic"
    ) {
      const step2Bundles = new Set(step2.lines.map((l) => l.bundleId));
      expect(step2Bundles.size).toBe(4);
      const step3Bundles = new Set(step3.lines.map((l) => l.bundleId));
      expect(step3Bundles.has("official-baseline")).toBe(true);
      expect(step3Bundles.has("files-outfit")).toBe(true);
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

  it("rejects unsafe paths, duplicate keys, unknown keys, prototype keys, bad item fields, and oversized #sb=v1 hashes", () => {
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
    // Duplicate JSON object key (top-level and nested)
    expect(decodeStoryboardHash(b64('{"v":1,"v":1,"t":"x","u":0,"i":[]}'))).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","k":"document","s":"a","l":"A","h":"/a"}]}'),
      ),
    ).toBeNull();
    // Prototype pollution key
    expect(decodeStoryboardHash(b64('{"v":1,"__proto__":{},"t":"x","u":0,"i":[]}'))).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"__proto__","l":"A","h":"/a"}]}'),
      ),
    ).toBeNull();
    // Duplicate kind:sourceId entries
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a"},{"k":"document","s":"a","l":"A2","h":"/a2"}]}'),
      ),
    ).toBeNull();
    // Invalid item fields (never silently drop to 0 items!)
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"bogus","s":"a","l":"A","h":"/a"}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"https://evil.com"}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a","d":123}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a","c":true}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a","n":{}}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":0,"i":[{"k":"document","s":"a","l":"A","h":"/a","a":"not-a-number"}]}'),
      ),
    ).toBeNull();
    expect(
      decodeStoryboardHash(
        b64('{"v":1,"t":"x","u":1e309,"i":[]}'),
      ),
    ).toBeNull();
    // Oversized hash
    expect(decodeStoryboardHash(`#sb=v1.${"a".repeat(STORYBOARD_MAX_HASH_CHARS + 10)}`)).toBeNull();
  });

  it("reports truncatedCount when items exceed STORYBOARD_MAX_ITEMS", () => {
    const manyItems = Array.from({ length: STORYBOARD_MAX_ITEMS + 3 }, (_, idx) => ({
      id: `document:doc-${idx}`,
      type: "document" as const,
      sourceId: `doc-${idx}`,
      title: `Record ${idx}`,
      href: `/document/doc-${idx}`,
      savedAt: 1700000000000 + idx,
    }));
    const res = buildStoryboardHashResultFromSavedItems("Overflow Test", manyItems);
    expect(res.truncatedCount).toBe(3);
    expect(res.hash.length).toBeLessThanOrEqual(STORYBOARD_MAX_HASH_CHARS);
    expect(decodeStoryboardHash(res.hash)?.items.length).toBe(STORYBOARD_MAX_ITEMS);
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
    expect(SITEMAP_STORY_SLUGS.length).toBe(3);
    expect(SITEMAP_STORY_SLUGS.length).toBe(JFK_STORIES.length);
    expect(new Set(SITEMAP_STORY_SLUGS)).toEqual(new Set(JFK_STORIES.map((s) => s.slug)));
    expect((SITEMAP_STORY_SLUGS as readonly string[]).includes("oswald-1959-minsk-to-new-orleans-1963")).toBe(true);
    const urls = new Set(buildCatalogSitemapEntries({ loginGateEnabled: false }).map((e) => e.url));
    expect(urls.has(publicSitemapUrl("/stories"))).toBe(true);
    for (const slug of SITEMAP_STORY_SLUGS) {
      expect(urls.has(publicSitemapUrl(`/stories/${slug}`))).toBe(true);
    }
    for (const slug of SITEMAP_EXPANDED_TOPIC_SLUGS) {
      expect(urls.has(publicSitemapUrl(`/topic/${slug}`))).toBe(true);
    }
  });

  it("enforces hardened verify.mjs import regexes, RAW_ROUTE_PATH_RE, and type-only import stripping", async () => {
    const verifyUrl = pathToFileURL(
      path.resolve(ROOT, "scripts/topics/verify.mjs"),
    ).href;
    const {
      FORBIDDEN_COST_IMPORT_RE: verifyCostRe,
      RAW_ROUTE_PATH_RE: verifyRouteRe,
      stripTypeOnlyImports,
    } = (await import(/* @vite-ignore */ verifyUrl)) as {
      FORBIDDEN_COST_IMPORT_RE: RegExp;
      RAW_ROUTE_PATH_RE: RegExp;
      stripTypeOnlyImports: (source: string, fileName?: string) => string;
    };

    expect(verifyRouteRe.test("See /search for records.")).toBe(true);
    expect(verifyRouteRe.test("Open /topic/cia.")).toBe(true);
    expect(verifyRouteRe.test("Read (/document/wc-report-1964) next.")).toBe(true);
    expect(verifyRouteRe.test("Jump to /timeline?view=dallas")).toBe(true);
    expect(verifyRouteRe.test("Browse /stories, then /evidence.")).toBe(true);
    expect(verifyRouteRe.test("Check /search—note below.")).toBe(true);
    expect(verifyRouteRe.test("See “/stories” for walkthroughs.")).toBe(true);
    expect(verifyRouteRe.test("/entities")).toBe(true);
    expect(verifyRouteRe.test("pre/search notes")).toBe(false);
    expect(verifyRouteRe.test("CIA/evidence files")).toBe(false);
    expect(verifyRouteRe.test("Use /evidence-based methods")).toBe(false);
    expect(verifyRouteRe.test("https://www.archives.gov/evidence")).toBe(false);

    expect(verifyCostRe.test('import { x } from "@/lib/warehouse-search-sql";')).toBe(true);
    expect(verifyCostRe.test('import { x } from "./warehouse-request-context";')).toBe(true);
    expect(verifyCostRe.test("const w = await import(`./warehouse`);")).toBe(true);
    expect(verifyCostRe.test('require("@google-cloud/bigquery")')).toBe(true);

    const typeOnly = stripTypeOnlyImports(
      'import type { TopicBrowsePreview } from "@/lib/warehouse";\nexport const ok = 1;',
      "app/topics/page.tsx",
    );
    expect(verifyCostRe.test(typeOnly)).toBe(false);

    const rawHtmlToken = ["dangerously", "SetInnerHTML"].join("");
    const files = Array.from(
      new Set([
        "lib/story-contracts.ts",
        "lib/jfk-timeline-tracks.ts",
        "lib/jfk-stories.ts",
        "lib/jfk-storyboard.ts",
        "app/topics/page.tsx",
        "app/topic/[slug]/page.tsx",
        ...collectFiles("app/stories"),
        ...collectFiles("components/stories"),
      ]),
    );
    expect(files.length).toBeGreaterThanOrEqual(12);
    for (const rel of files) {
      const content = readFileSync(path.resolve(ROOT, rel), "utf8");
      const runtimeCode = stripTypeOnlyImports(content, rel);
      expect(content.includes(rawHtmlToken)).toBe(false);
      expect(FORBIDDEN_COST_IMPORT_RE.test(runtimeCode)).toBe(false);
      expect(FORBIDDEN_THREE_IMPORT_RE.test(runtimeCode)).toBe(false);
    }
  });

  it("enforces harvest.mjs CLI guards for --flag=value and out-of-range --limit", () => {
    const runHarvest = (args: string[]) =>
      spawnSync("node", ["scripts/topics/harvest.mjs", ...args], {
        cwd: ROOT,
        encoding: "utf8",
      });

    expect(runHarvest(["--project=epstein-vault"]).status).toBe(1);
    expect(runHarvest(["--project", "epstein-vault"]).status).toBe(1);
    expect(runHarvest(["--limit=0"]).status).toBe(1);
    expect(runHarvest(["--limit=101"]).status).toBe(1);
    expect(runHarvest(["--limit=abc"]).status).toBe(1);
    expect(runHarvest(["--limit"]).status).toBe(1);
    const ok = runHarvest(["--dry-run", "--limit=10"]);
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("LIMIT 10;");
  });
});
