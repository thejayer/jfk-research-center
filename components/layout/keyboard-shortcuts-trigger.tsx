"use client";

import { openShortcutsHelp } from "@/lib/keyboard-shortcuts-pref";

export function KeyboardShortcutsTrigger() {
  return (
    <button
      type="button"
      onClick={openShortcutsHelp}
      style={{
        background: "transparent",
        border: "none",
        padding: 0,
        marginLeft: 10,
        color: "var(--text-muted)",
        font: "inherit",
        textDecoration: "underline",
        textUnderlineOffset: 3,
        cursor: "pointer",
      }}
    >
      Keyboard shortcuts
    </button>
  );
}
