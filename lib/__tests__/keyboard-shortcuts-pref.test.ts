import { describe, expect, it } from "vitest";
import {
  readShortcutsDisabled,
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
});
