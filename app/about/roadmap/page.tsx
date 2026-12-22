import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { ROADMAP, type RoadmapStatus } from "@/lib/roadmap";
import { AboutHero, BackLink, ArrowRightIcon } from "../about-components";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/about/roadmap",
  title: "Roadmap",
  description:
    "Shipped, in-progress, and planned surfaces of the JFK Research Center.",
});

const STATUS_LABEL: Record<RoadmapStatus, string> = {
  shipped: "Shipped",
  in_progress: "In progress",
  planned: "Planned",
};

const STATUS_TONE: Record<
  RoadmapStatus,
  { bg: string; fg: string; border: string }
> = {
  shipped: {
    bg: "color-mix(in srgb, var(--accent) 14%, transparent)",
    fg: "var(--accent)",
    border: "color-mix(in srgb, var(--accent) 40%, transparent)",
  },
  in_progress: {
    bg: "color-mix(in srgb, #d97706 14%, transparent)",
    fg: "#b45309",
    border: "color-mix(in srgb, #d97706 40%, transparent)",
  },
  planned: {
    bg: "color-mix(in srgb, var(--text-muted) 12%, transparent)",
    fg: "var(--text-muted)",
    border: "var(--border-strong)",
  },
};

export default function RoadmapPage() {
  const groups: RoadmapStatus[] = ["in_progress", "planned", "shipped"];
  const counts = Object.fromEntries(
    groups.map((status) => [
      status,
      ROADMAP.filter((item) => item.status === status).length,
    ]),
  ) as Record<RoadmapStatus, number>;

  return (
    <div className="container" style={{ paddingTop: 20, paddingBottom: 96 }}>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "Roadmap" },
        ]}
        style={{ marginBottom: 24 }}
      />
      <AboutHero
        title="Roadmap"
        aside={
          <aside
            aria-label="Roadmap counts"
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              background: "var(--surface)",
              padding: 18,
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <div className="eyebrow" style={{ marginBottom: 14 }}>
              Status counts
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              {groups.map((status) => (
                <div
                  key={status}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    borderBottom: "1px solid var(--border)",
                    paddingBottom: 10,
                  }}
                >
                  <span>{STATUS_LABEL[status]}</span>
                  <span className="num">{counts[status]}</span>
                </div>
              ))}
            </div>
          </aside>
        }
      >
        <p>
          The site is built in waves. If you have probed a route like{" "}
          <code>/ask</code> or <code>/compare</code> and seen a 404, this page
          tells you whether it is coming. Items are grouped by status, then by
          gameplan phase.
        </p>
      </AboutHero>

      <div
        style={{
          marginTop: 30,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        {groups.map((status) => (
          <a
            key={status}
            href={`#${status}`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              padding: "12px 14px",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
              background: "var(--surface)",
              color: "var(--text)",
              textDecoration: "none",
            }}
          >
            <span>{STATUS_LABEL[status]}</span>
            <span className="muted num">{counts[status]}</span>
          </a>
        ))}
      </div>

      {groups.map((status) => {
        const items = ROADMAP.filter((i) => i.status === status);
        if (items.length === 0) return null;
        const tone = STATUS_TONE[status];
        return (
          <section
            key={status}
            id={status}
            aria-label={STATUS_LABEL[status]}
            style={{ marginTop: 42, scrollMarginTop: 96 }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "1.4rem",
                  letterSpacing: 0,
                  margin: 0,
                }}
              >
                {STATUS_LABEL[status]}
              </h2>
              <span
                className="muted num"
                style={{ fontSize: "0.85rem" }}
              >
                {items.length}
              </span>
            </div>
            <ul
              style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "grid",
                gap: 12,
              }}
            >
              {items.map((item) => {
                const isPath = item.surface.startsWith("/");
                const isShipped = status === "shipped";
                return (
                  <li
                    key={item.surface}
                    style={{
                      padding: "14px 16px",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      background: "var(--surface)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        marginBottom: 6,
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: tone.bg,
                          color: tone.fg,
                          border: `1px solid ${tone.border}`,
                          fontSize: "0.72rem",
                          letterSpacing: "0.05em",
                          textTransform: "uppercase",
                        }}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                      <span
                        className="muted"
                        style={{ fontSize: "0.78rem" }}
                      >
                        {item.phase}
                      </span>
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-serif)",
                        fontSize: "1.1rem",
                        letterSpacing: 0,
                        marginBottom: 4,
                      }}
                    >
                      {isShipped && isPath && !item.surface.includes("[") ? (
                        <Link
                          prefetch={false}
                          href={item.surface}
                          style={{ color: "var(--text)" }}
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <span>{item.label}</span>
                      )}
                    </div>
                    {isPath && (
                      <div
                        className="muted num"
                        style={{ fontSize: "0.82rem", marginBottom: 4 }}
                      >
                        {item.surface}
                      </div>
                    )}
                    <p
                      className="muted"
                      style={{
                        fontSize: "0.92rem",
                        lineHeight: 1.55,
                        margin: 0,
                        maxWidth: "68ch",
                      }}
                    >
                      {item.description}
                    </p>
                    {item.trackingUrl && (
                      <div style={{ marginTop: 6, fontSize: "0.85rem" }}>
                        <a
                          href={item.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          Tracking issue
                          <ArrowRightIcon />
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <BackLink href="/about" label="Back to About" />
    </div>
  );
}
