"use client";

import { identifierLabel } from "@/lib/record-identifier";
import { useState } from "react";

export function CopyNaidButton({ naid }: { naid: string }) {
  const label = identifierLabel(naid);
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(naid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard blocked; the NAID is still visible so the user can
      // select it manually.
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      title={copied ? "Copied" : `Copy ${label}`}
      style={{
        marginLeft: 4,
        padding: "0 6px",
        border: "1px solid var(--border)",
        borderRadius: 4,
        background: "transparent",
        color: copied ? "var(--accent)" : "var(--text-muted)",
        fontSize: "0.72rem",
        lineHeight: 1.6,
        cursor: "pointer",
      }}
    >
      {copied ? "✓ copied" : "copy"}
    </button>
  );
}
