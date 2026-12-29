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
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();

export const FORBIDDEN_COST_IMPORT_RE =
  /@google-cloud\/bigquery|(?:from|import\s*\(|require\s*\()\s*["'](?:[^"']*\/)?warehouse(?:\.(?:ts|tsx|js|mjs|cjs))?["']/;

export const FORBIDDEN_THREE_IMPORT_RE =
  /(?:from|import\s*\(|require\s*\()\s*["'](?:three(?:\/[^"']*)?|@react-three(?:\/[^"']*)?)["']/;

const RAW_HTML_INJECTION_TOKEN = ["dangerously", "SetInnerHTML"].join("");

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

function main() {
  const contracts = loadTsModule("lib/story-contracts.ts");
  const tracks = loadTsModule("lib/jfk-timeline-tracks.ts");
  const stories = loadTsModule("lib/jfk-stories.ts");
  const sitemap = {
    SITEMAP_ENTITY_SLUGS: readSitemapArray("SITEMAP_ENTITY_SLUGS"),
    SITEMAP_TOPIC_SLUGS: readSitemapArray("SITEMAP_TOPIC_SLUGS"),
    SITEMAP_EXPANDED_TOPIC_SLUGS: readSitemapArray("SITEMAP_EXPANDED_TOPIC_SLUGS"),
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

  // Enforce 25-topic taxonomy: 11 core + 6 expanded = 17 published + 8 seed.
  if (stories.JFK_TOPIC_DOSSIERS.length !== 17) {
    errors.push(`Expected 17 published dossiers, got ${stories.JFK_TOPIC_DOSSIERS.length}`);
  }
  if (stories.JFK_SEED_TOPICS.length !== 8) {
    errors.push(`Expected 8 seed topics, got ${stories.JFK_SEED_TOPICS.length}`);
  }

  // Ensure every live sitemap topic slug and expanded topic slug has a published dossier.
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

  // Verify every cited doc ID exists verbatim in lib/mock-data.ts or sql/47_timeline_event_documents.sql.
  const mockData = readFileSync(path.resolve(ROOT, "lib/mock-data.ts"), "utf8");
  const sql47 = readFileSync(
    path.resolve(ROOT, "sql/47_timeline_event_documents.sql"),
    "utf8",
  );
  for (const docId of Object.keys(stories.JFK_DOCUMENT_REFS)) {
    const inMock = mockData.includes(`id: "${docId}"`) || mockData.includes(`"${docId}":`);
    const inSql47 = sql47.includes(`'${docId}'`);
    if (!inMock && !inSql47) {
      errors.push(`documentRef "${docId}" not found in lib/mock-data.ts or sql/47_timeline_event_documents.sql`);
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

  // Scan all Phase 4 runtime files (including lib/jfk-storyboard.ts).
  const phase4Files = Array.from(
    new Set([
      "lib/story-contracts.ts",
      "lib/jfk-timeline-tracks.ts",
      "lib/jfk-stories.ts",
      "lib/jfk-storyboard.ts",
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
    if (content.includes(RAW_HTML_INJECTION_TOKEN)) {
      errors.push(`Forbidden raw HTML injection token in ${rel}`);
    }
    if (FORBIDDEN_COST_IMPORT_RE.test(content)) {
      errors.push(`Forbidden BigQuery/warehouse import in ${rel}`);
    }
    if (FORBIDDEN_THREE_IMPORT_RE.test(content)) {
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

main();
