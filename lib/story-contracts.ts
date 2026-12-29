/**
 * Shared Phase 4 contracts and pure validation/serialization helpers for JFK Research Center.
 * Zero runtime dependencies so browser components, server routes, unit tests,
 * and offline verification scripts share identical rules.
 */

export type TopicStatus = "published" | "seed";

export type MarkerShape = "circle" | "diamond" | "square" | "bar" | "triangle";

export type CitationFormatKey = "bluebook" | "chicago" | "apa";

export type TimelineTrackDefinition<TTrack extends string = string> = {
  id: TTrack;
  label: string;
  shortLabel: string;
  description: string;
  cssVar: string;
  markerShape: MarkerShape;
  order: number;
};

export type ArchiveDataMode = "mock" | "warehouse";

export type DocumentPreviewRef = {
  id: string;
  title: string;
  agency?: string;
  date?: string;
  dateLabel?: string;
  collectionName?: string;
  sourceUrl?: string;
  documentType?: string;
  hasExtractedText: boolean;
  /** Whether `/document/<id>` resolves when `JFK_DATA_SOURCE=mock`. */
  mockResolvable?: boolean;
  /** Whether `/document/<id>` resolves against live BigQuery (`sql/47` + warehouse aliases). */
  warehouseResolvable?: boolean;
  /** Bounded preview excerpt (strictly <= 320 chars). */
  previewExcerpt: string;
  citationNote?: string;
};

export function isDocumentRefResolvable(
  ref: DocumentPreviewRef,
  dataMode: ArchiveDataMode,
): boolean {
  return dataMode === "mock"
    ? ref.mockResolvable !== false
    : ref.warehouseResolvable !== false;
}

export type StoryTimelineEvent<TTrack extends string = string> = {
  id: string;
  date: string;
  endDate?: string;
  timeLocal: string | null;
  title: string;
  description: string;
  category:
    | "biographical"
    | "operational"
    | "investigation"
    | "release"
    | "death";
  trackId: TTrack;
  relatedEntityIds: string[];
  relatedTopicIds: string[];
  sourceExternal: string[];
  documentLinks: Array<{
    documentId: string;
    title: string | null;
    note: string | null;
  }>;
  importance: number;
  sourceLabel?: string;
  attributionNote?: string;
};

export type DossierChapter = {
  id: string;
  number: number;
  title: string;
  summary: string;
  prose: string[];
  keyTakeaways?: string[];
  linkedEventIds?: string[];
  documentIds: string[];
};

export type OpenTension = {
  id: string;
  title: string;
  summary: string;
  status: "open" | "partially_resolved" | "documented";
  documentIds: string[];
};

export type TopicDossier<TTrack extends string = string> = {
  slug: string;
  title: string;
  eyebrow: string;
  group: string;
  status: TopicStatus;
  summary: string;
  lead: string;
  scopeNote: string;
  updatedAt: string;
  relatedTopicSlugs: string[];
  relatedEntitySlugs: string[];
  featuredStorySlug?: string;
  eventIds: string[];
  primaryTrackId: TTrack;
  chapters: DossierChapter[];
  openTensions: OpenTension[];
  documentRefs: Record<string, DocumentPreviewRef>;
};

export type TopicSeedEntry = {
  slug: string;
  title: string;
  eyebrow: string;
  group: string;
  status: "seed";
  summary: string;
  relatedTopicSlugs: string[];
  plannedQuestions: string[];
};

export type MarqueeMilestone<TTrack extends string = string> = {
  id: string;
  date: string;
  timeLabel?: string;
  title: string;
  trackId: TTrack;
  summary: string;
  documentIds: string[];
  eventId?: string;
  discrepancyNote?: string;
};

export type MarqueeWindow<TTrack extends string = string> = {
  id: string;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  focusTrackIds: TTrack[];
  summary: string;
  attributionNote: string;
  milestones: Array<MarqueeMilestone<TTrack>>;
};

export type DealeySchematicLine = {
  id: string;
  bundleId: "official-baseline" | "files-outfit" | "fiester-plumlee" | "three-team-crossfire";
  presetId?: "tsbd-window-generic" | "tsbd-window-lower-elm" | "knoll-candidate-line";
  label: string;
  originLabel: string;
  targetLabel: string;
  statusNote: string;
  attribution: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  colorVar: string;
  dashed?: boolean;
};

export type StageFrame<TTrack extends string = string> =
  | {
      kind: "timeline-focus";
      title: string;
      caption: string;
      startDate: string;
      endDate: string;
      events: Array<{
        id: string;
        date: string;
        timeLabel?: string;
        title: string;
        trackId: TTrack;
        label: string;
      }>;
    }
  | {
      kind: "document-excerpt";
      title: string;
      caption: string;
      documentId: string;
      attribution: string;
      excerpt: string;
    }
  | {
      kind: "entity-network";
      title: string;
      caption: string;
      nodes: Array<{
        id: string;
        label: string;
        role: string;
        href?: string;
      }>;
      edges: Array<{
        from: string;
        to: string;
        label: string;
      }>;
    }
  | {
      kind: "spatial-diagram";
      title: string;
      caption: string;
      ariaTitle: string;
      ariaDesc: string;
      lanes: Array<{
        id: string;
        label: string;
        host: string;
        detail: string;
        tone: TTrack;
      }>;
      legend: Array<{
        label: string;
        meaning: string;
      }>;
    }
  | {
      kind: "dealey-plaza-schematic";
      title: string;
      caption: string;
      ariaTitle: string;
      ariaDesc: string;
      activeBundleId: "official-baseline" | "files-outfit" | "fiester-plumlee" | "three-team-crossfire";
      activePresetId: "tsbd-window-generic" | "tsbd-window-lower-elm" | "knoll-candidate-line";
      timestampLabel: string;
      lines: DealeySchematicLine[];
      attributionNote: string;
    }
  | {
      kind: "comparison-split";
      title: string;
      caption: string;
      left: {
        heading: string;
        items: string[];
        sourceNote: string;
      };
      right: {
        heading: string;
        items: string[];
        sourceNote: string;
      };
    };

export type StoryStep<TTrack extends string = string> = {
  id: string;
  stepNumber: number;
  kicker: string;
  title: string;
  prose: string[];
  citationIds: string[];
  eventIds?: string[];
  stage: StageFrame<TTrack>;
};

export type StoryWalkthrough<TTrack extends string = string> = {
  slug: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  summary: string;
  readTimeLabel: string;
  attributionNote: string;
  updatedAt: string;
  relatedTopicSlugs: string[];
  steps: Array<StoryStep<TTrack>>;
  documentRefs: Record<string, DocumentPreviewRef>;
};

export type StoryboardItemKind = "document" | "event" | "topic" | "story";

export type StoryboardItem = {
  id: string;
  kind: StoryboardItemKind;
  sourceId: string;
  title: string;
  href: string;
  date?: string;
  context?: string;
  note?: string;
  addedAt: number;
};

export type StoryboardState = {
  version: 1;
  title: string;
  updatedAt: number;
  items: StoryboardItem[];
};

export type CitationToken =
  | { kind: "text"; value: string }
  | { kind: "doc" | "event"; id: string; raw: string };

export const MAX_PREVIEW_EXCERPT_CHARS = 320;
export const STORYBOARD_HASH_PREFIX = "#sb=v1.";
export const STORYBOARD_MAX_HASH_CHARS = 16_384;
export const STORYBOARD_MAX_ITEMS = 60;
export const STORYBOARD_MAX_FIELD_CHARS = 400;
export const JFK_SITE_ORIGIN = "https://researchjfk.ai";

export const JFK_OFFICIAL_ALLOWED_HOSTS: readonly string[] = [
  "archives.gov",
  "jfklibrary.org",
  "govinfo.gov",
  "congress.gov",
  "cia.gov",
  "vault.fbi.gov",
  "maryferrell.org",
  "history-matters.com",
  "researchjfk.ai",
];

export const STORY_OFFICIAL_ALLOWED_HOSTS: readonly string[] =
  JFK_OFFICIAL_ALLOWED_HOSTS;

export const STORY_FORBIDDEN_HOST_TOKENS: readonly string[] = [
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
];

export const STORY_FORBIDDEN_SOURCE_TERMS: readonly string[] = [];

const CITATION_TOKEN_RE = /\[(doc|event):([a-zA-Z0-9._-]+)\]/g;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const CONTROL_CHAR_GLOBAL_RE = /[\u0000-\u001f\u007f]/g;
const HTML_TAG_LIKE_RE =
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|style|link|meta)\b/i;

export function hasDisallowedHtmlTag(value: string): boolean {
  return HTML_TAG_LIKE_RE.test(value);
}

/**
 * Splits prose containing `[doc:<id>]` / `[event:<id>]` markers into renderable tokens.
 */
export function parseCitationTokens(text: string): CitationToken[] {
  const out: CitationToken[] = [];
  let lastIndex = 0;
  CITATION_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CITATION_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push({ kind: "text", value: text.slice(lastIndex, match.index) });
    }
    out.push({
      kind: match[1] as "doc" | "event",
      id: match[2]!,
      raw: match[0],
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    out.push({ kind: "text", value: text.slice(lastIndex) });
  }
  return out;
}

export function extractCitationIds(text: string): {
  docIds: string[];
  eventIds: string[];
} {
  const docIds = new Set<string>();
  const eventIds = new Set<string>();
  for (const token of parseCitationTokens(text)) {
    if (token.kind === "doc") docIds.add(token.id);
    if (token.kind === "event") eventIds.add(token.id);
  }
  return {
    docIds: Array.from(docIds),
    eventIds: Array.from(eventIds),
  };
}

export function isOfficialSourceUrl(
  rawUrl: string,
  allowedHosts: readonly string[] = STORY_OFFICIAL_ALLOWED_HOSTS,
): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (STORY_FORBIDDEN_HOST_TOKENS.some((token) => lower.includes(token))) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  return allowedHosts.some((allowed) => {
    const clean = allowed.trim().toLowerCase().replace(/^\.+/, "");
    return host === clean || host.endsWith(`.${clean}`);
  });
}

export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    CONTROL_CHAR_RE.test(trimmed) ||
    HTML_TAG_LIKE_RE.test(trimmed) ||
    trimmed.length > 320
  ) {
    return null;
  }
  return trimmed;
}

export function sanitizePlainText(
  value: unknown,
  maxChars = STORYBOARD_MAX_FIELD_CHARS,
): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(CONTROL_CHAR_GLOBAL_RE, " ").trim();
  return cleaned.slice(0, maxChars);
}

function base64UrlEncode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(input: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  if (mod === 1) return null;
  const full = mod === 0 ? padded : `${padded}${"=".repeat(4 - mod)}`;
  try {
    if (typeof atob === "function") {
      const binary = atob(full);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(full, "base64").toString("utf8");
  } catch {
    return null;
  }
}

export function normalizeStoryboardState(raw: unknown): StoryboardState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (
    !Object.hasOwn(obj, "version") ||
    obj.version !== 1 ||
    !Object.hasOwn(obj, "items") ||
    !Array.isArray(obj.items)
  ) {
    return null;
  }

  const seen = new Set<string>();
  const items: StoryboardItem[] = [];
  for (const entry of obj.items) {
    if (items.length >= STORYBOARD_MAX_ITEMS) break;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const kind = Object.hasOwn(item, "kind") ? item.kind : undefined;
    if (
      kind !== "document" &&
      kind !== "event" &&
      kind !== "topic" &&
      kind !== "story"
    ) {
      continue;
    }
    const sourceId = sanitizePlainText(
      Object.hasOwn(item, "sourceId") ? item.sourceId : "",
      160,
    );
    const title = sanitizePlainText(
      Object.hasOwn(item, "title") ? item.title : "",
      200,
    );
    const href = safeInternalPath(
      Object.hasOwn(item, "href") ? item.href : "",
    );
    if (!sourceId || !title || !href) continue;
    if (HTML_TAG_LIKE_RE.test(title) || HTML_TAG_LIKE_RE.test(sourceId)) {
      continue;
    }
    if (
      sourceId === "__proto__" ||
      sourceId === "constructor" ||
      sourceId === "prototype"
    ) {
      continue;
    }
    const id = `${kind}:${sourceId}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const dateRaw = sanitizePlainText(
      Object.hasOwn(item, "date") ? item.date : "",
      40,
    );
    const contextRaw = sanitizePlainText(
      Object.hasOwn(item, "context") ? item.context : "",
      180,
    );
    const noteRaw = sanitizePlainText(
      Object.hasOwn(item, "note") ? item.note : "",
      400,
    );
    const rawAddedAt = Object.hasOwn(item, "addedAt") ? item.addedAt : 0;
    const addedAt =
      typeof rawAddedAt === "number" && Number.isFinite(rawAddedAt)
        ? rawAddedAt
        : 0;
    if (
      HTML_TAG_LIKE_RE.test(dateRaw) ||
      HTML_TAG_LIKE_RE.test(contextRaw) ||
      HTML_TAG_LIKE_RE.test(noteRaw)
    ) {
      continue;
    }
    items.push({
      id,
      kind,
      sourceId,
      title,
      href,
      date: dateRaw || undefined,
      context: contextRaw || undefined,
      note: noteRaw || undefined,
      addedAt,
    });
  }

  const rawTitle = sanitizePlainText(
    Object.hasOwn(obj, "title") ? obj.title : "",
    120,
  );
  const title =
    rawTitle && !HTML_TAG_LIKE_RE.test(rawTitle)
      ? rawTitle
      : "JFK research brief";
  const rawUpdatedAt = Object.hasOwn(obj, "updatedAt") ? obj.updatedAt : 0;
  const updatedAt =
    typeof rawUpdatedAt === "number" && Number.isFinite(rawUpdatedAt)
      ? rawUpdatedAt
      : 0;
  return { version: 1, title, updatedAt, items };
}

/**
 * Encodes a storyboard state into a bounded `#sb=v1.<base64url>` hash and reports
 * how many items were truncated to fit `STORYBOARD_MAX_ITEMS` or `STORYBOARD_MAX_HASH_CHARS`.
 */
export function encodeStoryboardHashWithMeta(state: StoryboardState): {
  hash: string;
  truncatedCount: number;
} {
  const inputCount = Array.isArray(state?.items) ? state.items.length : 0;
  const safe = normalizeStoryboardState(state) ?? {
    version: 1,
    title: "JFK research brief",
    updatedAt: 0,
    items: [],
  };
  const capped = safe.items.slice(0, STORYBOARD_MAX_ITEMS);
  const encodeItems = (items: StoryboardItem[]): string => {
    const payload = JSON.stringify({
      v: 1,
      t: safe.title,
      u: safe.updatedAt,
      i: items.map((item) => ({
        k: item.kind,
        s: item.sourceId,
        l: item.title,
        h: item.href,
        d: item.date ?? "",
        c: item.context ?? "",
        n: item.note ?? "",
        a: item.addedAt,
      })),
    });
    return `${STORYBOARD_HASH_PREFIX}${base64UrlEncode(payload)}`;
  };
  const encoded = encodeItems(capped);
  if (encoded.length <= STORYBOARD_MAX_HASH_CHARS) {
    return {
      hash: encoded,
      truncatedCount: Math.max(0, inputCount - capped.length),
    };
  }
  const truncated = [...capped];
  while (truncated.length > 0) {
    truncated.pop();
    const attempt = encodeItems(truncated);
    if (attempt.length <= STORYBOARD_MAX_HASH_CHARS) {
      return {
        hash: attempt,
        truncatedCount: Math.max(0, inputCount - truncated.length),
      };
    }
  }
  return {
    hash: `${STORYBOARD_HASH_PREFIX}${base64UrlEncode(
      JSON.stringify({ v: 1, t: "JFK research brief", u: 0, i: [] }),
    )}`,
    truncatedCount: inputCount,
  };
}

/**
 * Encodes a storyboard state into a bounded `#sb=v1.<base64url>` hash.
 */
export function encodeStoryboardHash(state: StoryboardState): string {
  return encodeStoryboardHashWithMeta(state).hash;
}

const STORYBOARD_TOP_LEVEL_KEYS = new Set(["v", "t", "u", "i"]);
const STORYBOARD_ITEM_KEYS = new Set(["k", "s", "l", "h", "d", "c", "n", "a"]);

/**
 * Scans raw JSON text for duplicate keys within any object (nested or top-level).
 * Returns true if malformed or if any duplicate key is detected.
 */
function hasDuplicateOrInvalidJsonKeys(raw: string): boolean {
  let i = 0;
  const n = raw.length;

  const skipWs = () => {
    while (
      i < n &&
      (raw[i] === " " || raw[i] === "\n" || raw[i] === "\r" || raw[i] === "\t")
    ) {
      i += 1;
    }
  };

  const readString = (): string | null => {
    if (raw[i] !== '"') return null;
    const start = i;
    i += 1;
    while (i < n) {
      const ch = raw[i];
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === '"') {
        i += 1;
        try {
          return JSON.parse(raw.slice(start, i)) as string;
        } catch {
          return null;
        }
      }
      i += 1;
    }
    return null;
  };

  const walk = (depth: number): boolean => {
    if (depth > 32) return true;
    skipWs();
    if (i >= n) return true;
    const ch = raw[i];
    if (ch === "{") {
      i += 1;
      skipWs();
      const seenKeys = new Set<string>();
      if (raw[i] === "}") {
        i += 1;
        return false;
      }
      while (i < n) {
        skipWs();
        const key = readString();
        if (key === null) return true;
        if (
          key === "__proto__" ||
          key === "constructor" ||
          key === "prototype"
        ) {
          return true;
        }
        if (seenKeys.has(key)) return true;
        seenKeys.add(key);
        skipWs();
        if (raw[i] !== ":") return true;
        i += 1;
        if (walk(depth + 1)) return true;
        skipWs();
        if (raw[i] === ",") {
          i += 1;
          continue;
        }
        if (raw[i] === "}") {
          i += 1;
          return false;
        }
        return true;
      }
      return true;
    }
    if (ch === "[") {
      i += 1;
      skipWs();
      if (raw[i] === "]") {
        i += 1;
        return false;
      }
      while (i < n) {
        if (walk(depth + 1)) return true;
        skipWs();
        if (raw[i] === ",") {
          i += 1;
          continue;
        }
        if (raw[i] === "]") {
          i += 1;
          return false;
        }
        return true;
      }
      return true;
    }
    if (ch === '"') {
      return readString() === null;
    }
    const rest = raw.slice(i);
    const primMatch =
      /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
        rest,
      );
    if (!primMatch) return true;
    i += primMatch[0].length;
    return false;
  };

  if (walk(0)) return true;
  skipWs();
  return i !== n;
}

/**
 * Decodes and strictly validates a `#sb=v1.<base64url>` fragment.
 * Rejects extra query/fragment params, duplicate JSON object keys,
 * prototype keys, unexpected object keys, invalid/non-string/non-finite fields,
 * and duplicate `kind:sourceId` entries instead of silently dropping bad items.
 */
export function decodeStoryboardHash(hash: string): StoryboardState | null {
  if (typeof hash !== "string") return null;
  const trimmed = hash.trim();
  if (!trimmed || trimmed.length > STORYBOARD_MAX_HASH_CHARS) return null;
  const normalized = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (!normalized.startsWith(STORYBOARD_HASH_PREFIX)) return null;
  const token = normalized.slice(STORYBOARD_HASH_PREFIX.length);
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const decoded = base64UrlDecode(token);
  if (!decoded) return null;
  if (hasDuplicateOrInvalidJsonKeys(decoded)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!STORYBOARD_TOP_LEVEL_KEYS.has(key)) return null;
  }
  if (
    !Object.hasOwn(obj, "v") ||
    obj.v !== 1 ||
    !Object.hasOwn(obj, "i") ||
    !Array.isArray(obj.i)
  ) {
    return null;
  }
  if (obj.i.length > STORYBOARD_MAX_ITEMS) return null;
  if (Object.hasOwn(obj, "t") && typeof obj.t !== "string") return null;
  if (
    Object.hasOwn(obj, "u") &&
    (typeof obj.u !== "number" || !Number.isFinite(obj.u))
  ) {
    return null;
  }
  if (Object.hasOwn(obj, "t") && HTML_TAG_LIKE_RE.test(obj.t as string)) {
    return null;
  }

  const seenItemKeys = new Set<string>();
  const mappedItems: Array<Record<string, unknown>> = [];
  for (const raw of obj.i) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const entry = raw as Record<string, unknown>;
    for (const key of Object.keys(entry)) {
      if (!STORYBOARD_ITEM_KEYS.has(key)) return null;
    }
    const kind = Object.hasOwn(entry, "k") ? entry.k : undefined;
    if (
      kind !== "document" &&
      kind !== "event" &&
      kind !== "topic" &&
      kind !== "story"
    ) {
      return null;
    }
    if (
      !Object.hasOwn(entry, "s") ||
      typeof entry.s !== "string" ||
      !Object.hasOwn(entry, "l") ||
      typeof entry.l !== "string" ||
      !Object.hasOwn(entry, "h") ||
      typeof entry.h !== "string"
    ) {
      return null;
    }
    if (Object.hasOwn(entry, "d") && typeof entry.d !== "string") return null;
    if (Object.hasOwn(entry, "c") && typeof entry.c !== "string") return null;
    if (Object.hasOwn(entry, "n") && typeof entry.n !== "string") return null;
    if (
      Object.hasOwn(entry, "a") &&
      (typeof entry.a !== "number" || !Number.isFinite(entry.a))
    ) {
      return null;
    }
    const cleanSource = sanitizePlainText(entry.s, 160);
    const cleanTitle = sanitizePlainText(entry.l, 200);
    const cleanHref = safeInternalPath(entry.h);
    if (!cleanSource || !cleanTitle || !cleanHref) return null;
    if (
      cleanSource === "__proto__" ||
      cleanSource === "constructor" ||
      cleanSource === "prototype"
    ) {
      return null;
    }
    if (HTML_TAG_LIKE_RE.test(cleanSource) || HTML_TAG_LIKE_RE.test(cleanTitle)) {
      return null;
    }
    const cleanId = `${kind}:${cleanSource}`;
    if (seenItemKeys.has(cleanId)) return null;
    seenItemKeys.add(cleanId);

    const dateRaw = Object.hasOwn(entry, "d")
      ? sanitizePlainText(entry.d, 40)
      : "";
    const contextRaw = Object.hasOwn(entry, "c")
      ? sanitizePlainText(entry.c, 180)
      : "";
    const noteRaw = Object.hasOwn(entry, "n")
      ? sanitizePlainText(entry.n, 400)
      : "";
    if (
      HTML_TAG_LIKE_RE.test(dateRaw) ||
      HTML_TAG_LIKE_RE.test(contextRaw) ||
      HTML_TAG_LIKE_RE.test(noteRaw)
    ) {
      return null;
    }

    mappedItems.push({
      kind,
      sourceId: cleanSource,
      title: cleanTitle,
      href: cleanHref,
      date: dateRaw || undefined,
      context: contextRaw || undefined,
      note: noteRaw || undefined,
      addedAt: Object.hasOwn(entry, "a") ? entry.a : 0,
    });
  }

  const state = normalizeStoryboardState({
    version: 1,
    title: Object.hasOwn(obj, "t") ? obj.t : undefined,
    updatedAt: Object.hasOwn(obj, "u") ? obj.u : undefined,
    items: mappedItems,
  });
  if (!state || state.items.length !== obj.i.length) return null;
  return state;
}

export function buildStoryboardJsonPacket(
  state: StoryboardState,
  siteOrigin = JFK_SITE_ORIGIN,
  now = new Date(),
) {
  const origin = siteOrigin.replace(/\/+$/, "");
  const safe = normalizeStoryboardState(state) ?? {
    version: 1,
    title: "JFK research brief",
    updatedAt: 0,
    items: [],
  };
  return {
    schema: "jfkrc-research-brief/v1",
    generatedAt: now.toISOString(),
    site: `${origin}/`,
    title: safe.title,
    disclaimer:
      "Neutral archival research brief. Appearance in a record is not an accusation.",
    itemCount: safe.items.length,
    items: safe.items.map((item) => ({
      id: item.id,
      kind: item.kind,
      sourceId: item.sourceId,
      title: item.title,
      href: item.href,
      canonicalUrl: `${origin}${item.href}`,
      date: item.date ?? null,
      context: item.context ?? null,
      note: item.note ?? null,
      addedAt: item.addedAt > 0 ? new Date(item.addedAt).toISOString() : null,
    })),
  };
}

export function formatStoryboardMarkdown(
  state: StoryboardState,
  siteOrigin = JFK_SITE_ORIGIN,
): string {
  const origin = siteOrigin.replace(/\/+$/, "");
  const safe = normalizeStoryboardState(state) ?? {
    version: 1,
    title: "JFK research brief",
    updatedAt: 0,
    items: [],
  };
  const lines = [
    `# ${safe.title}`,
    "",
    `> Compiled at ${origin}/research/brief. Neutral archival record; appearance in a record is not an accusation.`,
    "",
  ];
  if (safe.items.length === 0) {
    lines.push("_No items saved yet._");
    return `${lines.join("\n")}\n`;
  }
  safe.items.forEach((item, index) => {
    const meta = [item.kind.toUpperCase(), item.date, item.context]
      .filter(Boolean)
      .join(" · ");
    lines.push(`${index + 1}. **${item.title}** (${meta})`);
    lines.push(`   - Source: ${origin}${item.href}`);
    if (item.note) lines.push(`   - Research note: ${item.note}`);
    lines.push("");
  });
  return `${lines.join("\n")}\n`;
}

export type CatalogValidationInput<TTrack extends string = string> = {
  tracks: ReadonlyArray<TimelineTrackDefinition<TTrack>>;
  dossiers: ReadonlyArray<TopicDossier<TTrack>>;
  seedTopics: ReadonlyArray<TopicSeedEntry>;
  events: ReadonlyArray<StoryTimelineEvent<TTrack>>;
  marqueeWindows: ReadonlyArray<MarqueeWindow<TTrack>>;
  stories: ReadonlyArray<StoryWalkthrough<TTrack>>;
  allowedExternalHosts?: readonly string[];
  allowedEntitySlugs?: readonly string[];
  forbiddenTerms?: readonly string[];
  requireNeutralityCheck?: boolean;
};

export type CatalogValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    trackCount: number;
    publishedDossierCount: number;
    seedTopicCount: number;
    eventCount: number;
    marqueeWindowCount: number;
    storyCount: number;
    uniqueDocRefCount: number;
  };
};

const ACCUSATORY_PHRASES: readonly RegExp[] = [
  /\bsmoking gun\b/i,
  /\bcover-?up proven\b/i,
  /\bproven guilty beyond doubt in secret\b/i,
  /\bsecret cabal\b/i,
  /\bproves? (?:a )?conspiracy\b/i,
  /\bproves? oswald acted alone\b/i,
  /\bundeniably murdered by\b/i,
];

const PII_PATTERNS: readonly RegExp[] = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b[A-Za-z0-9._%+-]+@(?!archives\.gov\b|jfklibrary\.org\b|govinfo\.gov\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
];

function collectStrings(
  value: unknown,
  path: string,
  out: Array<{ path: string; text: string }>,
): void {
  if (typeof value === "string") {
    out.push({ path, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, i) => collectStrings(entry, `${path}[${i}]`, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      collectStrings(v, `${path}.${k}`, out);
    }
  }
}

export function validateStoryCatalog<TTrack extends string = string>(
  input: CatalogValidationInput<TTrack>,
): CatalogValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const allowedHosts =
    input.allowedExternalHosts ?? STORY_OFFICIAL_ALLOWED_HOSTS;
  const trackIds = new Set<string>();
  const eventIds = new Set<string>();
  const dossierSlugs = new Set<string>();
  const seedSlugs = new Set<string>();
  const storySlugs = new Set<string>();
  const marqueeIds = new Set<string>();
  const allDocIds = new Set<string>();
  const allowedEntitySet = input.allowedEntitySlugs
    ? new Set(input.allowedEntitySlugs)
    : null;

  for (const track of input.tracks) {
    if (trackIds.has(track.id)) {
      errors.push(`Duplicate track id: ${track.id}`);
    }
    trackIds.add(track.id);
  }

  for (const event of input.events) {
    if (eventIds.has(event.id)) {
      errors.push(`Duplicate event id: ${event.id}`);
    }
    eventIds.add(event.id);
    if (!trackIds.has(event.trackId)) {
      errors.push(
        `Event ${event.id} references unknown trackId: ${event.trackId}`,
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) {
      errors.push(`Event ${event.id} has invalid date format: ${event.date}`);
    }
    for (const url of event.sourceExternal) {
      if (!isOfficialSourceUrl(url, allowedHosts)) {
        errors.push(
          `Event ${event.id} has disallowed or non-HTTPS sourceExternal: ${url}`,
        );
      }
    }
    if (allowedEntitySet) {
      for (const entityId of event.relatedEntityIds) {
        if (!allowedEntitySet.has(entityId)) {
          errors.push(
            `Event ${event.id} references unallowlisted entity: ${entityId}`,
          );
        }
      }
    }
  }

  const validateDocRefs = (
    owner: string,
    refs: Record<string, DocumentPreviewRef>,
  ) => {
    for (const [key, ref] of Object.entries(refs)) {
      if (key !== ref.id) {
        errors.push(
          `${owner} documentRef key "${key}" does not match id "${ref.id}"`,
        );
      }
      allDocIds.add(ref.id);
      if (ref.previewExcerpt.length > MAX_PREVIEW_EXCERPT_CHARS) {
        errors.push(
          `${owner} documentRef ${ref.id} previewExcerpt exceeds ${MAX_PREVIEW_EXCERPT_CHARS} chars (${ref.previewExcerpt.length})`,
        );
      }
      if (ref.sourceUrl && !isOfficialSourceUrl(ref.sourceUrl, allowedHosts)) {
        errors.push(
          `${owner} documentRef ${ref.id} has disallowed or non-HTTPS sourceUrl: ${ref.sourceUrl}`,
        );
      }
    }
  };

  for (const dossier of input.dossiers) {
    if (dossierSlugs.has(dossier.slug)) {
      errors.push(`Duplicate dossier slug: ${dossier.slug}`);
    }
    dossierSlugs.add(dossier.slug);
    if (dossier.status !== "published") {
      errors.push(`Dossier ${dossier.slug} must have status="published"`);
    }
    if (!trackIds.has(dossier.primaryTrackId)) {
      errors.push(
        `Dossier ${dossier.slug} references unknown primaryTrackId: ${dossier.primaryTrackId}`,
      );
    }
    if (dossier.chapters.length < 2) {
      warnings.push(`Dossier ${dossier.slug} has fewer than 2 chapters`);
    }
    validateDocRefs(`dossier:${dossier.slug}`, dossier.documentRefs);
    if (allowedEntitySet) {
      for (const entitySlug of dossier.relatedEntitySlugs) {
        if (!allowedEntitySet.has(entitySlug)) {
          errors.push(
            `Dossier ${dossier.slug} references unallowlisted entity: ${entitySlug}`,
          );
        }
      }
    }
    for (const eventId of dossier.eventIds) {
      if (!eventIds.has(eventId)) {
        errors.push(
          `Dossier ${dossier.slug} references missing event: ${eventId}`,
        );
      }
    }
    for (const chapter of dossier.chapters) {
      for (const docId of chapter.documentIds) {
        if (!Object.hasOwn(dossier.documentRefs, docId)) {
          errors.push(
            `Dossier ${dossier.slug} chapter ${chapter.id} references missing documentRef: ${docId}`,
          );
        }
      }
      for (const eventId of chapter.linkedEventIds ?? []) {
        if (!eventIds.has(eventId)) {
          errors.push(
            `Dossier ${dossier.slug} chapter ${chapter.id} references missing event: ${eventId}`,
          );
        }
      }
      for (const paragraph of chapter.prose) {
        const cited = extractCitationIds(paragraph);
        for (const docId of cited.docIds) {
          if (!Object.hasOwn(dossier.documentRefs, docId)) {
            errors.push(
              `Dossier ${dossier.slug} chapter ${chapter.id} cites unknown [doc:${docId}]`,
            );
          }
        }
        for (const eventId of cited.eventIds) {
          if (!eventIds.has(eventId)) {
            errors.push(
              `Dossier ${dossier.slug} chapter ${chapter.id} cites unknown [event:${eventId}]`,
            );
          }
        }
      }
    }
    for (const tension of dossier.openTensions) {
      for (const docId of tension.documentIds) {
        if (!Object.hasOwn(dossier.documentRefs, docId)) {
          errors.push(
            `Dossier ${dossier.slug} tension ${tension.id} references missing documentRef: ${docId}`,
          );
        }
      }
    }
  }

  for (const seed of input.seedTopics) {
    if (seedSlugs.has(seed.slug) || dossierSlugs.has(seed.slug)) {
      errors.push(`Duplicate topic slug across seed/published: ${seed.slug}`);
    }
    seedSlugs.add(seed.slug);
    if (seed.status !== "seed") {
      errors.push(`Seed topic ${seed.slug} must have status="seed"`);
    }
  }

  for (const win of input.marqueeWindows) {
    if (marqueeIds.has(win.id)) {
      errors.push(`Duplicate marquee window id: ${win.id}`);
    }
    marqueeIds.add(win.id);
    for (const trackId of win.focusTrackIds) {
      if (!trackIds.has(trackId)) {
        errors.push(
          `Marquee ${win.id} references unknown trackId: ${trackId}`,
        );
      }
    }
    for (const ms of win.milestones) {
      if (!trackIds.has(ms.trackId)) {
        errors.push(
          `Marquee ${win.id} milestone ${ms.id} references unknown trackId: ${ms.trackId}`,
        );
      }
      if (ms.eventId && !eventIds.has(ms.eventId)) {
        errors.push(
          `Marquee ${win.id} milestone ${ms.id} references missing event: ${ms.eventId}`,
        );
      }
    }
  }

  for (const story of input.stories) {
    if (storySlugs.has(story.slug)) {
      errors.push(`Duplicate story slug: ${story.slug}`);
    }
    storySlugs.add(story.slug);
    if (story.steps.length === 0) {
      errors.push(`Story ${story.slug} must have at least one step`);
    }
    validateDocRefs(`story:${story.slug}`, story.documentRefs);
    for (const step of story.steps) {
      for (const docId of step.citationIds) {
        if (!Object.hasOwn(story.documentRefs, docId)) {
          errors.push(
            `Story ${story.slug} step ${step.id} citationId missing from documentRefs: ${docId}`,
          );
        }
      }
      for (const eventId of step.eventIds ?? []) {
        if (!eventIds.has(eventId)) {
          errors.push(
            `Story ${story.slug} step ${step.id} references missing event: ${eventId}`,
          );
        }
      }
      for (const paragraph of step.prose) {
        const cited = extractCitationIds(paragraph);
        for (const docId of cited.docIds) {
          if (!Object.hasOwn(story.documentRefs, docId)) {
            errors.push(
              `Story ${story.slug} step ${step.id} cites unknown [doc:${docId}]`,
            );
          }
        }
        for (const eventId of cited.eventIds) {
          if (!eventIds.has(eventId)) {
            errors.push(
              `Story ${story.slug} step ${step.id} cites unknown [event:${eventId}]`,
            );
          }
        }
      }
      if (step.stage.kind === "document-excerpt") {
        if (!Object.hasOwn(story.documentRefs, step.stage.documentId)) {
          errors.push(
            `Story ${story.slug} step ${step.id} stage references missing doc: ${step.stage.documentId}`,
          );
        }
      }
      if (step.stage.kind === "timeline-focus") {
        for (const ev of step.stage.events) {
          if (!trackIds.has(ev.trackId)) {
            errors.push(
              `Story ${story.slug} step ${step.id} stage event ${ev.id} uses unknown trackId: ${ev.trackId}`,
            );
          }
        }
      }
      if (step.stage.kind === "spatial-diagram") {
        for (const lane of step.stage.lanes) {
          if (!trackIds.has(lane.tone)) {
            errors.push(
              `Story ${story.slug} step ${step.id} stage lane ${lane.id} uses unknown tone: ${lane.tone}`,
            );
          }
        }
      }
      if (step.stage.kind === "entity-network" && allowedEntitySet) {
        for (const node of step.stage.nodes) {
          if (node.href?.startsWith("/entity/")) {
            const slug = node.href.slice("/entity/".length).split(/[?#]/)[0] ?? "";
            if (!allowedEntitySet.has(slug)) {
              errors.push(
                `Story ${story.slug} step ${step.id} links unallowlisted entity page: ${slug}`,
              );
            }
          }
        }
      }
    }
  }

  const allStrings: Array<{ path: string; text: string }> = [];
  collectStrings(input.dossiers, "dossiers", allStrings);
  collectStrings(input.seedTopics, "seedTopics", allStrings);
  collectStrings(input.events, "events", allStrings);
  collectStrings(input.marqueeWindows, "marqueeWindows", allStrings);
  collectStrings(input.stories, "stories", allStrings);

  const forbiddenTerms = input.forbiddenTerms ?? [];
  for (const { path, text } of allStrings) {
    const lower = text.toLowerCase();
    for (const term of STORY_FORBIDDEN_SOURCE_TERMS) {
      if (lower.includes(term.toLowerCase())) {
        errors.push(`Disallowed source term "${term}" at ${path}`);
      }
    }
    for (const term of forbiddenTerms) {
      const clean = term.trim();
      if (!clean) continue;
      if (lower.includes(clean.toLowerCase())) {
        errors.push(`Forbidden term matched at ${path}`);
      }
    }
    for (const re of PII_PATTERNS) {
      if (re.test(text)) {
        errors.push(`Potential PII pattern at ${path}`);
      }
    }
    if (input.requireNeutralityCheck !== false) {
      for (const re of ACCUSATORY_PHRASES) {
        if (re.test(text)) {
          errors.push(`Non-neutral phrasing matched ${re.source} at ${path}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      trackCount: input.tracks.length,
      publishedDossierCount: input.dossiers.length,
      seedTopicCount: input.seedTopics.length,
      eventCount: input.events.length,
      marqueeWindowCount: input.marqueeWindows.length,
      storyCount: input.stories.length,
      uniqueDocRefCount: allDocIds.size,
    },
  };
}
