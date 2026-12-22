"use client";

import { useEffect, useRef, useState } from "react";

export function CopyCitationButton({
  text,
  ariaLabel,
}: {
  text: string;
  ariaLabel: string;
}) {
  const [status, setStatus] = useState("");
  const lastStatusRef = useRef("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const copyGenRef = useRef(0);

  useEffect(() => () => {
    copyGenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const announce = (message: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const next = message === lastStatusRef.current ? `${message}\u00A0` : message;
    lastStatusRef.current = next;
    setStatus("");
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setStatus(next);
    });
    timerRef.current = setTimeout(() => setStatus(""), 2000);
  };

  const onCopy = async () => {
    const gen = ++copyGenRef.current;
    try {
      await navigator.clipboard.writeText(text);
      if (gen === copyGenRef.current) announce("Copied");
    } catch {
      if (gen === copyGenRef.current) announce("Copy failed");
    }
  };

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
      <button
        type="button"
        onClick={onCopy}
        aria-label={ariaLabel}
        style={{
          minWidth: 28,
          minHeight: 28,
          padding: "3px 9px",
          fontSize: "0.74rem",
          border: "1px solid var(--border)",
          borderRadius: 6,
          background: "var(--bg)",
          color: "var(--text)",
          cursor: "pointer",
        }}
      >
        Copy
      </button>
      <span
        role="status"
        style={{
          fontSize: "0.72rem",
          color: status.trim() === "Copy failed" ? "var(--accent)" : "var(--text-muted)",
          opacity: status ? 1 : 0,
          minWidth: 44,
        }}
      >
        {status}
      </span>
    </span>
  );
}
