export const SHORTCUTS_DISABLED_STORAGE_KEY = "jfkrc.shortcutsDisabled";
export const SHORTCUTS_PREF_EVENT = "jfkrc:shortcuts-pref-change";
export const SHORTCUTS_OPEN_HELP_EVENT = "jfkrc:open-shortcuts-help";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readShortcutsDisabled(storage?: StorageLike | null): boolean {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return false;
  try {
    return target.getItem(SHORTCUTS_DISABLED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeShortcutsDisabled(
  disabled: boolean,
  storage?: StorageLike | null,
): void {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (target) {
    try {
      target.setItem(SHORTCUTS_DISABLED_STORAGE_KEY, disabled ? "1" : "0");
    } catch {
      // Ignore storage quota or privacy-mode errors; still notify listeners.
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(SHORTCUTS_PREF_EVENT, { detail: { disabled } }),
    );
  }
}

export function openShortcutsHelp(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SHORTCUTS_OPEN_HELP_EVENT));
}
