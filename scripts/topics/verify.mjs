#!/usr/bin/env node
/**
 * Offline verifier for JFK Phase 4 topics, dossiers, timeline tracks,
 * marquee windows, and scrollytelling walkthroughs.
 *
 * - Zero BigQuery calls, zero network calls.
 * - Transpiles the live TypeScript modules in-memory via `typescript`.
 * - Enforces citation integrity, official-source domain allowlist,
 *   neutral tone, verified mock/sql document IDs, zero raw HTML injection,
 *   zero BigQuery/warehouse imports, and zero three/@react-three imports
 *   across all Phase 4 runtime files (including lib/jfk-storyboard.ts).
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();

export const FORBIDDEN_COST_IMPORT_RE =
  /@google-cloud\/bigquery|(?:from|import\s*\(|require\s*\()\s*["'`](?:[^"'`]*\/)?warehouse(?:-(?:search-sql|request-context))?(?:\.(?:ts|tsx|js|mjs|cjs))?["'`]/;

export const FORBIDDEN_THREE_IMPORT_RE =
  /(?:from|import\s*\(|require\s*\()\s*["'`](?:three(?:\/[^"'`]*)?|@react-three(?:\/[^"'`]*)?)["'`]/;

const RAW_HTML_INJECTION_TOKEN = ["dangerously", "SetInnerHTML"].join("");

export function stripTypeOnlyImports(source, fileName = "file.tsx") {
  const sf = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.ES2022,
    true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const ranges = [];
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && stmt.importClause?.isTypeOnly) {
      ranges.push([stmt.getStart(sf), stmt.getEnd()]);
    }
  }
  if (ranges.length === 0) return source;
  let out = source;
  for (let i = ranges.length - 1; i >= 0; i -= 1) {
    const [start, end] = ranges[i];
    const blanked = out.slice(start, end).replace(/[^\n]/g, " ");
    out = out.slice(0, start) + blanked + out.slice(end);
  }
  return out;
}

function extractStringRecordMap(sourceText, constName, fileName) {
  const sf = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.ES2022, true);
  const out = new Map();
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== constName || !decl.initializer) {
        continue;
      }
      const expr = ts.isAsExpression(decl.initializer)
        ? decl.initializer.expression
        : decl.initializer;
      if (ts.isObjectLiteralExpression(expr)) {
        for (const prop of expr.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          const k = ts.isStringLiteral(prop.name)
            ? prop.name.text
            : ts.isIdentifier(prop.name)
              ? prop.name.text
              : null;
          if (k && ts.isStringLiteral(prop.initializer)) {
            out.set(k.toLowerCase(), prop.initializer.text);
          }
        }
      }
    }
  }
  return out;
}

function collectCodeFiles(relDir) {
  const fullDir = path.resolve(ROOT, relDir);
  if (!existsSync(fullDir)) return [];
  const out = [];
  for (const entry of readdirSync(fullDir)) {
    const full = path.join(fullDir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectCodeFiles(path.relative(ROOT, full)));
    } else if (/\.(?:ts|tsx|js|mjs|cjs)$/.test(entry)) {
      out.push(path.relative(ROOT, full));
    }
  }
  return out;
}

function loadTsModule(relPath, cache = new Map()) {
  const fullPath = path.resolve(ROOT, relPath);
  if (cache.has(fullPath)) return cache.get(fullPath);

  const source = readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: fullPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(fullPath, mod.exports);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const target = path.resolve(path.dirname(fullPath), specifier);
      const tsCandidate = target.endsWith(".ts") ? target : `${target}.ts`;
      return loadTsModule(path.relative(ROOT, tsCandidate), cache);
    }
    throw new Error(`Unexpected runtime import "${specifier}" in ${relPath}`);
  };

  const fn = vm.runInThisContext(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    { filename: fullPath },
  );
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  cache.set(fullPath, mod.exports);
  return mod.exports;
}

function readSitemapArray(name) {
  const fullPath = path.resolve(ROOT, "lib/sitemap-catalog.ts");
  const sourceText = readFileSync(fullPath, "utf8");
  const sf = ts.createSourceFile(fullPath, sourceText, ts.ScriptTarget.ES2022, true);
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== name || !decl.initializer) {
        continue;
      }
      const expr = ts.isAsExpression(decl.initializer)
        ? decl.initializer.expression
        : decl.initializer;
      if (ts.isArrayLiteralExpression(expr)) {
        return expr.elements
          .filter((el) => ts.isStringLiteral(el))
          .map((el) => el.text);
      }
    }
  }
  throw new Error(`Could not extract exported array "${name}" from lib/sitemap-catalog.ts`);
}

export const RAW_ROUTE_PATH_RE =
  /(?<![A-Za-z0-9_/-])\/(?:timeline|topic|topics|document|entity|entities|search|stories|evidence)(?=[/?#\s.,;:!?)\]}"'—–’”<>]|$)/;

function main() {
  const contracts = loadTsModule("lib/story-contracts.ts");
  const tracks = loadTsModule("lib/jfk-timeline-tracks.ts");
  const stories = loadTsModule("lib/jfk-stories.ts");
  const sitemap = {
    SITEMAP_ENTITY_SLUGS: readSitemapArray("SITEMAP_ENTITY_SLUGS"),
    SITEMAP_TOPIC_SLUGS: readSitemapArray("SITEMAP_TOPIC_SLUGS"),
    SITEMAP_EXPANDED_TOPIC_SLUGS: readSitemapArray("SITEMAP_EXPANDED_TOPIC_SLUGS"),
    SITEMAP_STORY_SLUGS: readSitemapArray("SITEMAP_STORY_SLUGS"),
  };

  const result = contracts.validateStoryCatalog({
    tracks: tracks.JFK_TIMELINE_TRACKS,
    dossiers: stories.JFK_TOPIC_DOSSIERS,
    seedTopics: stories.JFK_SEED_TOPICS,
    events: tracks.JFK_TIMELINE_EVENTS,
    marqueeWindows: tracks.JFK_MARQUEE_WINDOWS,
    stories: stories.JFK_STORIES,
    allowedExternalHosts: contracts.JFK_OFFICIAL_ALLOWED_HOSTS,
    allowedEntitySlugs: sitemap.SITEMAP_ENTITY_SLUGS,
    requireNeutralityCheck: true,
  });

  const errors = [...result.errors];

  // Enforce 25-topic taxonomy: 11 core + 14 expanded = 25 published + 0 seed, and 3 flagship stories.
  const PROMOTED_SLUGS = [
    "oswald-defection-ussr",
    "new-orleans-1963",
    "fair-play-for-cuba",
    "secret-service-motorcade",
    "cia-201-file-history",
    "fbi-dallas-field-office",
    "2017-2025-release-waves",
    "witness-testimony-index",
  ];
  if (stories.JFK_TOPIC_DOSSIERS.length !== 25) {
    errors.push(`Expected 25 published dossiers, got ${stories.JFK_TOPIC_DOSSIERS.length}`);
  }
  if (stories.JFK_SEED_TOPICS.length !== 0) {
    errors.push(`Expected 0 seed topics, got ${stories.JFK_SEED_TOPICS.length}`);
  }
  if (stories.JFK_EXPANDED_DOSSIERS.length !== 14) {
    errors.push(`Expected 14 expanded dossiers, got ${stories.JFK_EXPANDED_DOSSIERS.length}`);
  }
  if (sitemap.SITEMAP_EXPANDED_TOPIC_SLUGS.length !== 14) {
    errors.push(
      `Expected 14 SITEMAP_EXPANDED_TOPIC_SLUGS entries, got ${sitemap.SITEMAP_EXPANDED_TOPIC_SLUGS.length}`,
    );
  }
  if (stories.JFK_STORIES.length !== 3) {
    errors.push(`Expected 3 stories, got ${stories.JFK_STORIES.length}`);
  }
  const sitemapStorySlugSet = new Set(sitemap.SITEMAP_STORY_SLUGS);
  if (sitemap.SITEMAP_STORY_SLUGS.length !== 3 || sitemapStorySlugSet.size !== stories.JFK_STORIES.length) {
    errors.push(
      `Expected 3 unique SITEMAP_STORY_SLUGS entries matching JFK_STORIES (${stories.JFK_STORIES.length}), got ${sitemap.SITEMAP_STORY_SLUGS.length} (${sitemapStorySlugSet.size} unique)`,
    );
  }

  // Ensure canonical tl-* event IDs only in dossier.eventIds, linkedEventIds, and story step.eventIds
  // (no case-* aliases), and verify prose hygiene (zero backticks, zero raw route paths, zero bare [tl- tokens,
  // and zero [doc:/[event: tokens inside plain-text-rendered fields).
  const BARE_TL_TOKEN_RE = /\[tl-/;
  const CITATION_TOKEN_PREFIX_RE = /\[(?:doc|event):/;
  const allEventIds = new Set(tracks.JFK_TIMELINE_EVENTS.map((ev) => ev.id));
  const checkProseHygiene = (label, text, docRefs, allowCitationTokens = true) => {
    if (text.includes("`")) {
      errors.push(`Literal Markdown backtick at ${label}`);
    }
    if (RAW_ROUTE_PATH_RE.test(text)) {
      errors.push(`Raw route path at ${label}: ${text}`);
    }
    if (BARE_TL_TOKEN_RE.test(text)) {
      errors.push(`Bare [tl- token at ${label} (use [event:tl-...])`);
    }
    if (!allowCitationTokens) {
      if (CITATION_TOKEN_PREFIX_RE.test(text)) {
        errors.push(`Unrendered citation token in plain-text field at ${label}: ${text}`);
      }
      return;
    }
    const cited = contracts.extractCitationIds(text);
    for (const docId of cited.docIds) {
      if (!Object.hasOwn(docRefs, docId)) {
        errors.push(`Unknown [doc:${docId}] at ${label}`);
      }
    }
    for (const evId of cited.eventIds) {
      if (evId.startsWith("case-")) {
        errors.push(`Mock-only [event:${evId}] at ${label}`);
      }
      if (!allEventIds.has(evId)) {
        errors.push(`Unknown [event:${evId}] at ${label}`);
      }
    }
  };
  const dossierBySlug = new Map(stories.JFK_TOPIC_DOSSIERS.map((d) => [d.slug, d]));
  for (const slug of PROMOTED_SLUGS) {
    const dossier = dossierBySlug.get(slug);
    if (!dossier) {
      errors.push(`Missing promoted dossier: ${slug}`);
      continue;
    }
    if (dossier.chapters.length < 3) {
      errors.push(`Promoted dossier ${slug} has ${dossier.chapters.length} chapters (expected >= 3)`);
    }
    if (dossier.openTensions.length < 2) {
      errors.push(`Promoted dossier ${slug} has ${dossier.openTensions.length} openTensions (expected >= 2)`);
    }
  }
  for (const dossier of stories.JFK_TOPIC_DOSSIERS) {
    for (const evId of dossier.eventIds) {
      if (evId.startsWith("case-")) {
        errors.push(`Dossier ${dossier.slug} eventIds contains mock-only alias: ${evId}`);
      }
    }
    checkProseHygiene(`${dossier.slug}.title`, dossier.title, dossier.documentRefs, false);
    checkProseHygiene(`${dossier.slug}.eyebrow`, dossier.eyebrow, dossier.documentRefs, false);
    checkProseHygiene(`${dossier.slug}.summary`, dossier.summary, dossier.documentRefs, false);
    checkProseHygiene(`${dossier.slug}.lead`, dossier.lead, dossier.documentRefs, false);
    checkProseHygiene(`${dossier.slug}.scopeNote`, dossier.scopeNote, dossier.documentRefs, false);
    for (const chapter of dossier.chapters) {
      for (const evId of chapter.linkedEventIds ?? []) {
        if (evId.startsWith("case-")) {
          errors.push(`Dossier ${dossier.slug} chapter ${chapter.id} linkedEventIds contains mock-only alias: ${evId}`);
        }
      }
      checkProseHygiene(`${dossier.slug}.${chapter.id}.title`, chapter.title, dossier.documentRefs, false);
      checkProseHygiene(`${dossier.slug}.${chapter.id}.summary`, chapter.summary, dossier.documentRefs, false);
      chapter.prose.forEach((p, idx) =>
        checkProseHygiene(`${dossier.slug}.${chapter.id}.prose[${idx}]`, p, dossier.documentRefs, true),
      );
      (chapter.keyTakeaways ?? []).forEach((k, idx) =>
        checkProseHygiene(`${dossier.slug}.${chapter.id}.keyTakeaways[${idx}]`, k, dossier.documentRefs, true),
      );
    }
    for (const tension of dossier.openTensions) {
      checkProseHygiene(`${dossier.slug}.${tension.id}.title`, tension.title, dossier.documentRefs, false);
      checkProseHygiene(`${dossier.slug}.${tension.id}.summary`, tension.summary, dossier.documentRefs, true);
    }
  }

  for (const story of stories.JFK_STORIES) {
    checkProseHygiene(`story:${story.slug}.title`, story.title, story.documentRefs, false);
    checkProseHygiene(`story:${story.slug}.subtitle`, story.subtitle, story.documentRefs, false);
    checkProseHygiene(`story:${story.slug}.eyebrow`, story.eyebrow, story.documentRefs, false);
    checkProseHygiene(`story:${story.slug}.summary`, story.summary, story.documentRefs, false);
    checkProseHygiene(`story:${story.slug}.attributionNote`, story.attributionNote, story.documentRefs, false);
    for (const step of story.steps) {
      for (const evId of step.eventIds ?? []) {
        if (evId.startsWith("case-")) {
          errors.push(`Story ${story.slug} step ${step.id} eventIds contains mock-only alias: ${evId}`);
        }
      }
      checkProseHygiene(`story:${story.slug}.${step.id}.kicker`, step.kicker, story.documentRefs, false);
      checkProseHygiene(`story:${story.slug}.${step.id}.title`, step.title, story.documentRefs, false);
      step.prose.forEach((p, idx) =>
        checkProseHygiene(`story:${story.slug}.${step.id}.prose[${idx}]`, p, story.documentRefs, true),
      );
      const { stage } = step;
      checkProseHygiene(`story:${story.slug}.${step.id}.stage.title`, stage.title, story.documentRefs, false);
      checkProseHygiene(`story:${story.slug}.${step.id}.stage.caption`, stage.caption, story.documentRefs, false);
      if (stage.kind === "document-excerpt") {
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.attribution`, stage.attribution, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.excerpt`, stage.excerpt, story.documentRefs, false);
      } else if (stage.kind === "comparison-split") {
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.left.heading`, stage.left.heading, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.left.sourceNote`, stage.left.sourceNote, story.documentRefs, false);
        stage.left.items.forEach((item, idx) =>
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.left.items[${idx}]`, item, story.documentRefs, true),
        );
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.right.heading`, stage.right.heading, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.right.sourceNote`, stage.right.sourceNote, story.documentRefs, false);
        stage.right.items.forEach((item, idx) =>
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.right.items[${idx}]`, item, story.documentRefs, true),
        );
      } else if (stage.kind === "timeline-focus") {
        stage.events.forEach((ev, idx) => {
          if (ev.id.startsWith("case-")) {
            errors.push(`Story ${story.slug} step ${step.id} stage.events[${idx}] contains mock-only alias: ${ev.id}`);
          }
          if (!allEventIds.has(ev.id)) {
            errors.push(`Story ${story.slug} step ${step.id} stage.events[${idx}] references unknown event: ${ev.id}`);
          }
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.events[${idx}].title`, ev.title, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.events[${idx}].label`, ev.label, story.documentRefs, false);
        });
      } else if (stage.kind === "entity-network") {
        stage.nodes.forEach((node, idx) => {
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.nodes[${idx}].label`, node.label, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.nodes[${idx}].role`, node.role, story.documentRefs, false);
        });
        stage.edges.forEach((edge, idx) => {
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.edges[${idx}].from`, edge.from, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.edges[${idx}].to`, edge.to, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.edges[${idx}].label`, edge.label, story.documentRefs, false);
        });
      } else if (stage.kind === "spatial-diagram") {
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.ariaTitle`, stage.ariaTitle, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.ariaDesc`, stage.ariaDesc, story.documentRefs, false);
        stage.lanes.forEach((lane, idx) => {
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lanes[${idx}].label`, lane.label, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lanes[${idx}].host`, lane.host, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lanes[${idx}].detail`, lane.detail, story.documentRefs, false);
        });
        stage.legend.forEach((leg, idx) => {
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.legend[${idx}].label`, leg.label, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.legend[${idx}].meaning`, leg.meaning, story.documentRefs, false);
        });
      } else if (stage.kind === "dealey-plaza-schematic") {
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.ariaTitle`, stage.ariaTitle, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.ariaDesc`, stage.ariaDesc, story.documentRefs, false);
        checkProseHygiene(`story:${story.slug}.${step.id}.stage.attributionNote`, stage.attributionNote, story.documentRefs, false);
        stage.lines.forEach((line, idx) => {
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lines[${idx}].label`, line.label, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lines[${idx}].statusNote`, line.statusNote, story.documentRefs, false);
          checkProseHygiene(`story:${story.slug}.${step.id}.stage.lines[${idx}].attribution`, line.attribution, story.documentRefs, false);
        });
      }
    }
  }

  // Ensure every live sitemap topic slug, expanded topic slug, and story slug matches published catalog (two-way for stories).
  const publishedSlugs = new Set(stories.JFK_TOPIC_DOSSIERS.map((d) => d.slug));
  for (const slug of sitemap.SITEMAP_TOPIC_SLUGS) {
    if (!publishedSlugs.has(slug)) {
      errors.push(`Missing published dossier for SITEMAP_TOPIC_SLUGS entry: ${slug}`);
    }
  }
  for (const slug of sitemap.SITEMAP_EXPANDED_TOPIC_SLUGS) {
    if (!publishedSlugs.has(slug)) {
      errors.push(`Missing published dossier for SITEMAP_EXPANDED_TOPIC_SLUGS entry: ${slug}`);
    }
  }
  const storySlugs = new Set(stories.JFK_STORIES.map((s) => s.slug));
  for (const slug of sitemap.SITEMAP_STORY_SLUGS) {
    if (!storySlugs.has(slug)) {
      errors.push(`Missing story for SITEMAP_STORY_SLUGS entry: ${slug}`);
    }
  }
  for (const slug of storySlugs) {
    if (!sitemapStorySlugSet.has(slug)) {
      errors.push(`Missing SITEMAP_STORY_SLUGS entry for story: ${slug}`);
    }
  }

  // Verify dual-mode resolvability flags strictly match lib/mock-data.ts and sql/47 + warehouse aliases.
  const mockData = readFileSync(path.resolve(ROOT, "lib/mock-data.ts"), "utf8");
  const warehouseSource = readFileSync(path.resolve(ROOT, "lib/warehouse.ts"), "utf8");
  const sql47 = readFileSync(
    path.resolve(ROOT, "sql/47_timeline_event_documents.sql"),
    "utf8",
  );
  const mockAliases = extractStringRecordMap(mockData, "MOCK_DOCUMENT_ID_ALIASES", "lib/mock-data.ts");
  const warehouseAliases = extractStringRecordMap(warehouseSource, "WAREHOUSE_DOCUMENT_ID_ALIASES", "lib/warehouse.ts");

  for (const [docId, ref] of Object.entries(stories.JFK_DOCUMENT_REFS)) {
    const mockTarget = mockAliases.get(docId.toLowerCase()) ?? docId;
    const inMock = mockData.includes(`id: "${mockTarget}"`);
    const warehouseTarget = warehouseAliases.get(docId.toLowerCase()) ?? docId;
    const inSql47 = sql47.includes(`'${warehouseTarget}'`);
    if (!inMock && !inSql47) {
      errors.push(`documentRef "${docId}" not found in lib/mock-data.ts or sql/47_timeline_event_documents.sql`);
    }
    if (ref.mockResolvable !== inMock) {
      errors.push(`documentRef "${docId}" mockResolvable=${String(ref.mockResolvable)} does not match lib/mock-data.ts (${inMock})`);
    }
    if (ref.warehouseResolvable !== inSql47) {
      errors.push(`documentRef "${docId}" warehouseResolvable=${String(ref.warehouseResolvable)} does not match sql/47 + alias (${inSql47})`);
    }
  }

  // Verify every timeline event ID exists verbatim in sql/22_timeline_events.sql or lib/mock-data.ts.
  const sql22 = readFileSync(
    path.resolve(ROOT, "sql/22_timeline_events.sql"),
    "utf8",
  );
  for (const ev of tracks.JFK_TIMELINE_EVENTS) {
    const inSql22 = sql22.includes(`'${ev.id}'`);
    const inMock = mockData.includes(`id: "${ev.id}"`);
    if (!inSql22 && !inMock) {
      errors.push(`timeline event "${ev.id}" not found in sql/22_timeline_events.sql or lib/mock-data.ts`);
    }
  }

  // Scan all Phase 4 runtime files (including lib/jfk-storyboard.ts and topic pages).
  const phase4Files = Array.from(
    new Set([
      "lib/story-contracts.ts",
      "lib/jfk-timeline-tracks.ts",
      "lib/jfk-stories.ts",
      "lib/jfk-storyboard.ts",
      "app/topics/page.tsx",
      "app/topic/[slug]/page.tsx",
      "components/timeline/dallas-view.tsx",
      "components/timeline/category-filter-chips.tsx",
      "components/timeline/zoomable-timeline.tsx",
      "components/topics/topic-body.tsx",
      "components/research/research-brief-builder.tsx",
      ...collectCodeFiles("app/stories"),
      ...collectCodeFiles("components/stories"),
    ]),
  ).filter((rel) => existsSync(path.resolve(ROOT, rel)));

  for (const rel of phase4Files) {
    const content = readFileSync(path.resolve(ROOT, rel), "utf8");
    const runtimeCode = stripTypeOnlyImports(content, rel);
    if (content.includes(RAW_HTML_INJECTION_TOKEN)) {
      errors.push(`Forbidden raw HTML injection token in ${rel}`);
    }
    if (FORBIDDEN_COST_IMPORT_RE.test(runtimeCode)) {
      errors.push(`Forbidden BigQuery/warehouse import in ${rel}`);
    }
    if (FORBIDDEN_THREE_IMPORT_RE.test(runtimeCode)) {
      errors.push(`Forbidden three/@react-three import in ${rel}`);
    }
  }

  if (errors.length > 0) {
    console.error(`verify:topics FAILED (${errors.length} error(s)):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    [
      "verify:topics OK",
      `dossiers=${result.stats.publishedDossierCount}`,
      `seedTopics=${result.stats.seedTopicCount}`,
      `events=${result.stats.eventCount}`,
      `marqueeWindows=${result.stats.marqueeWindowCount}`,
      `stories=${result.stats.storyCount}`,
      `docRefs=${result.stats.uniqueDocRefCount}`,
      `tracks=${result.stats.trackCount}`,
      `scannedFiles=${phase4Files.length}`,
      `warnings=${result.warnings.length}`,
    ].join(" | "),
  );
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
