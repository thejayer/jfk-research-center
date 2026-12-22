import { describe, expect, it } from "vitest";
import {
  readShortcutsDisabled,
  resetDefaultStorageUnavailable,
  SHORTCUTS_DISABLED_STORAGE_KEY,
  writeShortcutsDisabled,
} from "../keyboard-shortcuts-pref";

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("keyboard shortcuts preference", () => {
  it("defaults to enabled when storage is empty or absent", () => {
    expect(readShortcutsDisabled(null)).toBe(false);
    expect(readShortcutsDisabled(memoryStorage())).toBe(false);
  });

  it("round-trips disabled and enabled states", () => {
    const storage = memoryStorage();
    writeShortcutsDisabled(true, storage);
    expect(storage.getItem(SHORTCUTS_DISABLED_STORAGE_KEY)).toBe("1");
    expect(readShortcutsDisabled(storage)).toBe(true);

    writeShortcutsDisabled(false, storage);
    expect(storage.getItem(SHORTCUTS_DISABLED_STORAGE_KEY)).toBe("0");
    expect(readShortcutsDisabled(storage)).toBe(false);
  });

  it("fails safe when storage throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(readShortcutsDisabled(broken)).toBe(false);
    expect(() => writeShortcutsDisabled(true, broken)).not.toThrow();
  });

  it("keeps in-memory default preference when setItem throws over stale '0' and resets when cleared", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const data = new Map<string, string>([
      [SHORTCUTS_DISABLED_STORAGE_KEY, "0"],
    ]);
    let throwOnSet = true;
    const fakeWindow = {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (throwOnSet) throw new Error("quota exceeded");
          data.set(key, value);
        },
      },
      dispatchEvent: () => true,
    };
    (globalThis as { window?: unknown }).window = fakeWindow;
    try {
      writeShortcutsDisabled(true);
      expect(readShortcutsDisabled()).toBe(true);

      throwOnSet = false;
      writeShortcutsDisabled(true);
      expect(data.get(SHORTCUTS_DISABLED_STORAGE_KEY)).toBe("1");
      expect(readShortcutsDisabled()).toBe(true);

      data.delete(SHORTCUTS_DISABLED_STORAGE_KEY);
      expect(readShortcutsDisabled()).toBe(false);
    } finally {
      resetDefaultStorageUnavailable();
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });

  it("re-reads default storage on cross-tab storage event reset after a failed setItem", () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const data = new Map<string, string>([
      [SHORTCUTS_DISABLED_STORAGE_KEY, "0"],
    ]);
    const fakeWindow = {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: () => {
          throw new Error("quota exceeded");
        },
      },
      dispatchEvent: () => true,
    };
    (globalThis as { window?: unknown }).window = fakeWindow;
    try {
      writeShortcutsDisabled(true);
      expect(readShortcutsDisabled()).toBe(true);

      data.clear();
      // Without a storage event reset, the fallback keeps the in-memory state.
      expect(readShortcutsDisabled()).toBe(true);

      // A cross-tab storage event clears the unavailable flag and syncs from storage.
      resetDefaultStorageUnavailable();
      expect(readShortcutsDisabled()).toBe(false);
    } finally {
      resetDefaultStorageUnavailable();
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
    }
  });
});
