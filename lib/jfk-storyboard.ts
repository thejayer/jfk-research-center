import { changeEvent, storageKey } from "./constants";
import {
  addSavedResearchItem,
  listSavedResearchItems,
  type SavedResearchItem,
  type SavedResearchType,
} from "./saved-research";
import {
  STORYBOARD_MAX_ITEMS,
  decodeStoryboardHash,
  encodeStoryboardHashWithMeta,
  normalizeStoryboardState,
  type StoryboardItem,
  type StoryboardItemKind,
  type StoryboardState,
} from "./story-contracts";

export const STORYBOARD_STORAGE_KEY = "jfkrc-storyboard-v1";
export const STORYBOARD_CHANGE_EVENT = "jfkrc:storyboard-changed";
export { storageKey as SAVED_RESEARCH_STORAGE_KEY, changeEvent as SAVED_RESEARCH_CHANGE_EVENT };

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type StoryboardInput = Omit<StoryboardItem, "id" | "addedAt">;

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function notifyChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(STORYBOARD_CHANGE_EVENT));
}

function emptyState(now = Date.now()): StoryboardState {
  return {
    version: 1,
    title: "JFK research brief",
    updatedAt: now,
    items: [],
  };
}

export function getStoryboardState(
  storage: StorageLike | null = browserStorage(),
): StoryboardState {
  if (!storage) return emptyState(0);
  try {
    const raw = storage.getItem(STORYBOARD_STORAGE_KEY);
    if (!raw) return emptyState(0);
    return normalizeStoryboardState(JSON.parse(raw)) ?? emptyState(0);
  } catch {
    return emptyState(0);
  }
}

export function listStoryboardItems(
  storage: StorageLike | null = browserStorage(),
): StoryboardItem[] {
  return getStoryboardState(storage).items;
}

export function persistStoryboardState(
  state: StoryboardState,
  storage: StorageLike | null = browserStorage(),
): StoryboardState {
  const safe = normalizeStoryboardState(state) ?? emptyState();
  if (storage) {
    try {
      storage.setItem(STORYBOARD_STORAGE_KEY, JSON.stringify(safe));
      notifyChanged();
    } catch {
      // Storage may be unavailable or full; degrade without breaking reading.
    }
  }
  return safe;
}

export function savedResearchTypeForStoryboardKind(
  kind: StoryboardItemKind,
): SavedResearchType {
  switch (kind) {
    case "document":
      return "document";
    case "event":
      return "timeline";
    case "topic":
      return "topic";
    case "story":
      return "topic";
  }
}

export function storyboardKindForSavedResearchType(
  type: SavedResearchType,
): StoryboardItemKind {
  switch (type) {
    case "document":
    case "evidence":
    case "media":
      return "document";
    case "timeline":
      return "event";
    case "topic":
    case "entity":
    case "question":
      return "topic";
  }
}

export function addStoryboardItem(
  input: StoryboardInput,
  storage: StorageLike | null = browserStorage(),
  now = Date.now(),
  options: { syncSavedTray?: boolean } = { syncSavedTray: true },
): StoryboardState {
  const current = getStoryboardState(storage);
  const candidate = normalizeStoryboardState({
    version: 1,
    title: current.title || "JFK research brief",
    updatedAt: now,
    items: [
      {
        kind: input.kind,
        sourceId: input.sourceId,
        title: input.title,
        href: input.href,
        date: input.date,
        context: input.context,
        note: input.note,
        addedAt: now,
      },
    ],
  });
  const normalizedItem = candidate?.items[0];
  if (!normalizedItem) return current;

  const existing = current.items.find((entry) => entry.id === normalizedItem.id);
  const item: StoryboardItem = {
    ...normalizedItem,
    note: normalizedItem.note ?? existing?.note,
    addedAt: existing?.addedAt || now,
  };
  const nextItems = [
    item,
    ...current.items.filter((entry) => entry.id !== item.id),
  ].slice(0, STORYBOARD_MAX_ITEMS);
  const saved = persistStoryboardState(
    {
      version: 1,
      title: current.title || "JFK research brief",
      updatedAt: now,
      items: nextItems,
    },
    storage,
  );
  if (options.syncSavedTray !== false && storage) {
    addSavedResearchItem(
      {
        type: savedResearchTypeForStoryboardKind(item.kind),
        sourceId: item.sourceId,
        title: item.title,
        href: item.href,
        context: item.context ?? item.date,
      },
      storage,
      now,
    );
  }
  return saved;
}

export function isItemInStoryboard(
  kind: StoryboardItemKind,
  sourceId: string,
  storage: StorageLike | null = browserStorage(),
): boolean {
  const id = `${kind}:${sourceId.trim()}`;
  return getStoryboardState(storage).items.some((item) => item.id === id);
}

/**
 * Builds a bounded `#sb=v1.<base64url>` hash from JFK's `jfkrc-saved-research`
 * items and reports how many items were dropped to respect limits.
 */
export function buildStoryboardHashResultFromSavedItems(
  title: string,
  items: ReadonlyArray<SavedResearchItem>,
  updatedAt = Date.now(),
): { hash: string; truncatedCount: number } {
  const safeState = normalizeStoryboardState({
    version: 1,
    title,
    updatedAt,
    items: items.slice(0, STORYBOARD_MAX_ITEMS).map((item) => ({
      kind: storyboardKindForSavedResearchType(item.type),
      sourceId: item.sourceId,
      title: item.title,
      href: item.href,
      context: item.context,
      addedAt: item.savedAt,
    })),
  });
  const encoded = encodeStoryboardHashWithMeta(
    safeState ?? emptyState(updatedAt),
  );
  const droppedBeforeEncode = Math.max(0, items.length - (safeState?.items.length ?? 0));
  return {
    hash: encoded.hash,
    truncatedCount: droppedBeforeEncode + encoded.truncatedCount,
  };
}

/**
 * Builds a bounded `#sb=v1.<base64url>` hash from JFK's `jfkrc-saved-research`
 * items (plus optional notes/title). Normalizes before encoding.
 */
export function buildStoryboardHashFromSavedItems(
  title: string,
  items: ReadonlyArray<SavedResearchItem>,
  updatedAt = Date.now(),
): string {
  return buildStoryboardHashResultFromSavedItems(title, items, updatedAt).hash;
}

/**
 * Decodes, validates, normalizes, and imports a `#sb=v1.<base64url>` hash
 * directly into both `jfkrc-storyboard-v1` and `jfkrc-saved-research`.
 * Returns `null` when the hash is invalid or contains disallowed keys/payloads.
 */
export function importStoryboardHashToSavedResearch(
  hash: string,
  storage: StorageLike | null = browserStorage(),
  now = Date.now(),
): { state: StoryboardState; importedCount: number } | null {
  const decoded = decodeStoryboardHash(hash);
  if (!decoded) return null;
  const safe = normalizeStoryboardState(decoded);
  if (!safe) return null;

  persistStoryboardState({ ...safe, updatedAt: now }, storage);
  let importedCount = 0;
  if (storage) {
    const existingIds = new Set(listSavedResearchItems(storage).map((i) => i.id));
    for (const item of safe.items) {
      const targetType = savedResearchTypeForStoryboardKind(item.kind);
      const targetId = `${targetType}:${item.sourceId}`;
      addSavedResearchItem(
        {
          type: targetType,
          sourceId: item.sourceId,
          title: item.title,
          href: item.href,
          context: item.context ?? item.date,
        },
        storage,
        item.addedAt > 0 ? item.addedAt : now,
      );
      if (!existingIds.has(targetId)) {
        importedCount += 1;
        existingIds.add(targetId);
      }
    }
  } else {
    importedCount = safe.items.length;
  }
  return { state: safe, importedCount };
}
