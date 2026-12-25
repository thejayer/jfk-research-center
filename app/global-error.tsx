"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const handleRetry = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <html lang="en">
      <head>
        <style>{`
          :root {
            color-scheme: light dark;
            --ge-bg: #f6f3ee;
            --ge-surface: #fffdf9;
            --ge-text: #1f1b17;
            --ge-muted: #5a5248;
            --ge-border: #d7cfc2;
            --ge-btn-border: #c9bfb0;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --ge-bg: #12100e;
              --ge-surface: #1b1815;
              --ge-text: #f1ebe2;
              --ge-muted: #c2b8aa;
              --ge-border: #3a342d;
              --ge-btn-border: #4f473e;
            }
          }
        `}</style>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "var(--ge-bg)",
          color: "var(--ge-text)",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            width: "100%",
            border: "1px solid var(--ge-border)",
            borderRadius: 10,
            background: "var(--ge-surface)",
            padding: 28,
          }}
        >
          <div
            style={{
              fontSize: 12,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "var(--ge-muted)",
              marginBottom: 8,
            }}
          >
            JFK Research Center
          </div>
          <h1 style={{ fontSize: 24, margin: "0 0 10px" }}>
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 20px", lineHeight: 1.6, color: "var(--ge-muted)" }}>
            The application hit an unexpected error while rendering this page.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={handleRetry}
              style={{
                padding: "9px 16px",
                borderRadius: 6,
                border: "1px solid var(--ge-text)",
                background: "var(--ge-text)",
                color: "var(--ge-bg)",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                padding: "9px 16px",
                borderRadius: 6,
                border: "1px solid var(--ge-btn-border)",
                color: "var(--ge-text)",
                textDecoration: "none",
                fontWeight: 500,
              }}
            >
              Return home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
