export const SHORTCUTS_DISABLED_STORAGE_KEY = "jfkrc.shortcutsDisabled";
export const SHORTCUTS_PREF_EVENT = "jfkrc:shortcuts-pref-change";
export const SHORTCUTS_OPEN_HELP_EVENT = "jfkrc:open-shortcuts-help";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

let memoryDisabled: boolean | null = null;

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readShortcutsDisabled(storage?: StorageLike | null): boolean {
  const useDefault = storage === undefined;
  const target = useDefault ? getDefaultStorage() : storage;
  if (!target) return useDefault ? (memoryDisabled ?? false) : false;
  try {
    const raw = target.getItem(SHORTCUTS_DISABLED_STORAGE_KEY);
    if (raw === "1" || raw === "0") {
      const value = raw === "1";
      if (useDefault) memoryDisabled = value;
      return value;
    }
    return useDefault ? (memoryDisabled ?? false) : false;
  } catch {
    return useDefault ? (memoryDisabled ?? false) : false;
  }
}

export function writeShortcutsDisabled(
  disabled: boolean,
  storage?: StorageLike | null,
): void {
  const useDefault = storage === undefined;
  if (useDefault) memoryDisabled = disabled;
  const target = useDefault ? getDefaultStorage() : storage;
  if (target) {
    try {
      target.setItem(SHORTCUTS_DISABLED_STORAGE_KEY, disabled ? "1" : "0");
    } catch {
      // Ignore storage quota or privacy-mode errors; memory fallback + event keep listeners synced.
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
