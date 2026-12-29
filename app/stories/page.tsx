import type { Metadata } from "next";
import Link from "next/link";
import {
  JFK_EXPANDED_DOSSIERS,
  JFK_SEED_TOPICS,
  JFK_STORIES,
  JFK_TOPIC_DOSSIERS,
} from "@/lib/jfk-stories";
import { JFK_TIMELINE_TRACKS } from "@/lib/jfk-timeline-tracks";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { TrackMarker } from "@/components/stories/track-marker";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbListJsonLd, publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  path: "/stories",
  title: "Guided Stories",
  description:
    "Interactive scrollytelling walkthroughs and source-cited research dossiers across the JFK Assassination Records Collection ($0 live warehouse queries).",
});

export default function StoriesIndexPage() {
  return (
    <div className="container" style={{ paddingTop: 20, paddingBottom: 96 }}>
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Stories", path: "/stories" },
        ])}
      />

      <nav
        aria-label="Breadcrumb"
        style={{
          color: "var(--text-muted)",
          fontSize: "0.85rem",
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <Link prefetch={false} href="/" style={{ color: "var(--text-muted)" }}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" style={{ color: "var(--text)" }}>
          Stories
        </span>
      </nav>

      <header
        style={{
          paddingTop: 32,
          paddingBottom: 28,
          borderBottom: "1px solid var(--border)",
          display: "grid",
          gap: 14,
          maxWidth: "72ch",
        }}
      >
        <div className="eyebrow">Interactive storytelling · Zero live queries</div>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontWeight: 500,
            letterSpacing: "-0.02em",
            margin: 0,
          }}
        >
          Guided walkthroughs grounded in primary records
        </h1>
        <p
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(1.04rem, 0.92rem + 0.35vw, 1.2rem)",
            lineHeight: 1.55,
            margin: 0,
            color: "var(--text)",
          }}
        >
          Step through timestamped chronologies, inspect inline citation previews
          without leaving the page, and compare official findings alongside
          explicitly attributed hypotheses. Appearance in a record is not an accusation.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <LinkButton href="/stories/dealey-plaza-1229-1235" size="sm" variant="primary">
            Start Dealey Plaza walkthrough
          </LinkButton>
          <LinkButton href="/topics" size="sm" variant="secondary">
            Browse 25-topic taxonomy
          </LinkButton>
          <LinkButton href="/timeline?view=dallas" size="sm" variant="secondary">
            Open 72-hour Dallas view
          </LinkButton>
        </div>
      </header>

      <section aria-label="Flagship walkthroughs" style={{ marginTop: 36 }}>
        <SectionHeading
          eyebrow={`${JFK_STORIES.length} interactive stories`}
          title="Flagship walkthroughs"
          description="Scroll-linked visual stages degrade cleanly to inline frames when reduced motion is enabled."
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
            gap: 18,
          }}
        >
          {JFK_STORIES.map((story) => (
            <article
              key={story.slug}
              style={{
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-md)",
                background: "var(--surface)",
                padding: "22px 24px",
                display: "grid",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span className="eyebrow">{story.eyebrow}</span>
                <Badge tone="neutral" size="sm">
                  {story.readTimeLabel}
                </Badge>
              </div>
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "1.38rem",
                  lineHeight: 1.25,
                  margin: 0,
                }}
              >
                <Link
                  prefetch={false}
                  href={`/stories/${encodeURIComponent(story.slug)}`}
                  style={{ color: "var(--text)", textDecoration: "none" }}
                >
                  {story.title}
                </Link>
              </h2>
              <p className="muted" style={{ fontSize: "0.92rem", lineHeight: 1.55, margin: 0 }}>
                {story.summary}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {story.relatedTopicSlugs.slice(0, 4).map((slug) => (
                  <Link
                    key={slug}
                    prefetch={false}
                    href={`/topic/${encodeURIComponent(slug)}`}
                    className="cite-chip"
                  >
                    {slug}
                  </Link>
                ))}
              </div>
              <div style={{ marginTop: "auto", paddingTop: 6 }}>
                <LinkButton
                  href={`/stories/${encodeURIComponent(story.slug)}`}
                  size="sm"
                  variant="primary"
                >
                  Open walkthrough →
                </LinkButton>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="Five timeline tracks legend" style={{ marginTop: 48 }}>
        <SectionHeading
          eyebrow="Non-color coding"
          title="Five case timeline lanes"
          description="Every lane uses a distinct geometric marker shape alongside its color variable for forced-colors and color-vision accessibility."
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
            gap: 12,
          }}
        >
          {JFK_TIMELINE_TRACKS.map((track) => (
            <div
              key={track.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                background: "var(--surface)",
                padding: "12px 14px",
                display: "grid",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <TrackMarker
                  shape={track.markerShape}
                  color={`var(${track.cssVar})`}
                  size={12}
                />
                <strong style={{ fontSize: "0.9rem" }}>{track.label}</strong>
              </div>
              <p className="muted" style={{ fontSize: "0.8rem", lineHeight: 1.45, margin: 0 }}>
                {track.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Expanded topic dossiers" style={{ marginTop: 48 }}>
        <SectionHeading
          eyebrow={
            JFK_SEED_TOPICS.length > 0
              ? `${JFK_TOPIC_DOSSIERS.length} published · ${JFK_SEED_TOPICS.length} planned`
              : `${JFK_TOPIC_DOSSIERS.length} published · ${JFK_SEED_TOPICS.length} seed`
          }
          title="Expanded archival dossiers"
          description={`${JFK_EXPANDED_DOSSIERS.length} chaptered archival dossiers served directly from checked-in metadata alongside the 11 core research topics.`}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: 14,
          }}
        >
          {JFK_EXPANDED_DOSSIERS.map((dossier) => (
            <article
              key={dossier.slug}
              style={{
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                background: "var(--surface)",
                padding: "16px 18px",
                display: "grid",
                gap: 8,
              }}
            >
              <span className="eyebrow">{dossier.group}</span>
              <h3
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "1.14rem",
                  margin: 0,
                }}
              >
                <Link
                  prefetch={false}
                  href={`/topic/${encodeURIComponent(dossier.slug)}`}
                  style={{ color: "var(--text)", textDecoration: "none" }}
                >
                  {dossier.title}
                </Link>
              </h3>
              <p className="muted" style={{ fontSize: "0.86rem", lineHeight: 1.5, margin: 0 }}>
                {dossier.summary}
              </p>
              <div style={{ marginTop: "auto" }}>
                <Link
                  prefetch={false}
                  href={`/topic/${encodeURIComponent(dossier.slug)}`}
                  style={{ fontSize: "0.82rem", fontWeight: 600 }}
                >
                  Open dossier →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
