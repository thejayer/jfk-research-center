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
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#f6f3ee",
          color: "#1f1b17",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            width: "100%",
            border: "1px solid #d7cfc2",
            borderRadius: 10,
            background: "#fffdf9",
            padding: 28,
          }}
        >
          <div
            style={{
              fontSize: 12,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "#6b6257",
              marginBottom: 8,
            }}
          >
            JFK Research Center
          </div>
          <h1 style={{ fontSize: 24, margin: "0 0 10px" }}>
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 20px", lineHeight: 1.6, color: "#4f473e" }}>
            The application hit an unexpected error while rendering this page.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={handleRetry}
              style={{
                padding: "9px 16px",
                borderRadius: 6,
                border: "1px solid #1f1b17",
                background: "#1f1b17",
                color: "#f6f3ee",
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
                border: "1px solid #c9bfb0",
                color: "#1f1b17",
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
