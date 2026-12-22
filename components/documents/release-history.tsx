import { hasVisibleReleases } from "@/lib/release-visibility";
import type { ReleaseHistoryEntry } from "@/lib/api-types";
import { formatDate } from "@/lib/format";

/**
 * Renders the per-record release history as a compact left-to-right strip.
 * Earliest appearance on the left, latest on the right. The 2025 OCR-source
 * node is highlighted so readers see where the indexed text actually came
 * from, a key disclosure when an older "released 2018" tag sits next to
 * content that only became readable after the March 2025 unredaction.
 */
export function ReleaseHistory({
  entries,
}: {
  entries: ReleaseHistoryEntry[];
}) {
  if (!hasVisibleReleases(entries)) return null;

  const dated = entries.filter((e) => e.releaseSet !== "unassigned");
  const undated = entries.find((e) => e.releaseSet === "unassigned");
  if (!dated.length) {
    return (
      <section id="release-history" aria-label="Release history">
        <h2 className="eyebrow">Release history</h2>
        <p className="muted">
          The National Archives lists the scan. Its release date has not been verified.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Release history"
      id="release-history"
      style={{
        marginTop: 32,
        padding: "16px 18px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md, 8px)",
        background: "var(--surface)",
      }}
    >
      <div
        className="eyebrow"
        style={{
          fontSize: "0.72rem",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--text-muted)",
          marginBottom: 10,
        }}
      >
        Release history
      </div>
      <ol
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {dated.map((e, i) => (
          <li
            key={`${e.releaseSet}-${i}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 2,
                padding: "6px 12px",
                border: e.isOcrSource
                  ? "1px solid var(--text)"
                  : "1px solid var(--border-strong)",
                borderRadius: 999,
                background: e.isOcrSource
                  ? "var(--text)"
                  : "transparent",
                color: e.isOcrSource ? "var(--bg)" : "var(--text)",
                minWidth: 0,
              }}
              title={
                e.isOcrSource
                  ? `OCR text on this page was sourced from the ${e.releaseSet} release`
                  : `Record appeared in the ${e.releaseSet} release`
              }
            >
              <span
                className="num"
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 500,
                  letterSpacing: "0.02em",
                }}
              >
                {e.releaseSet}
              </span>
              {e.isOcrSource && (
                <span
                  style={{
                    fontSize: "0.64rem",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    fontWeight: 600,
                  }}
                >
                  Transcript source
                </span>
              )}
              {e.releaseDate && (
                <span
                  style={{
                    fontSize: "0.7rem",
                    opacity: 0.85,
                  }}
                >
                  {formatDate(e.releaseDate)}
                </span>
              )}
            </div>
            {i < dated.length - 1 && (
              <span
                aria-hidden="true"
                className="muted"
                style={{ display: "inline-flex", color: "var(--text-muted)" }}
              >
                <ArrowRightIcon />
              </span>
            )}
          </li>
        ))}
      </ol>
      {undated && (
        <p className="muted" style={{ marginTop: 10, marginBottom: 0 }}>
          {undated.isOcrSource
            ? "The transcript comes from a separate NARA scan. Its release date has not been verified. Page numbers refer to that scan."
            : "A separate NARA scan is available. Its release date has not been verified."}
        </p>
      )}
      {dated.some((e) => e.isOcrSource) && (
        <p
          className="muted"
          style={{
            fontSize: "0.8rem",
            lineHeight: 1.5,
            marginTop: 10,
            marginBottom: 0,
          }}
        >
          The highlighted release supplied the transcript. Other releases may have
          different text or redactions. A year without a date identifies the release batch.
        </p>
      )}
    </section>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
