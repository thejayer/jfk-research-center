"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("[app] route error");
  }, []);

  const handleRetry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <div
      className="container"
      style={{
        paddingTop: 48,
        paddingBottom: 96,
        maxWidth: "62ch",
      }}
    >
      <div
        style={{
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-md)",
          background: "var(--surface)",
          padding: "28px 30px",
          display: "grid",
          gap: 14,
        }}
      >
        <div className="eyebrow" style={{ color: "var(--text-muted)" }}>
          Temporary issue
        </div>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "1.8rem",
            lineHeight: 1.2,
            margin: 0,
          }}
        >
          This page could not be loaded right now.
        </h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>
          The archive service encountered a temporary problem while rendering this
          view. Try again in a moment, or return to the homepage to continue
          browsing.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 6 }}>
          <button
            type="button"
            onClick={handleRetry}
            style={{
              padding: "9px 16px",
              borderRadius: 6,
              border: "1px solid var(--text)",
              background: "var(--text)",
              color: "var(--bg)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          <Link
            prefetch={false}
            href="/"
            style={{
              padding: "9px 16px",
              borderRadius: 6,
              border: "1px solid var(--border-strong)",
              background: "transparent",
              color: "var(--text)",
              textDecoration: "none",
              fontWeight: 500,
            }}
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}
