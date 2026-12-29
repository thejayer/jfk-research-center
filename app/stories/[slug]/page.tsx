import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JFK_STORIES, getJfkStory } from "@/lib/jfk-stories";
import { Badge } from "@/components/ui/badge";
import { ScrollyWalkthrough } from "@/components/stories/scrolly-walkthrough";
import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbListJsonLd,
  notFoundMetadata,
  publicPageMetadata,
} from "@/lib/seo";

export function generateStaticParams() {
  return JFK_STORIES.map((story) => ({ slug: story.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = getJfkStory(slug);
  if (!story) return notFoundMetadata();
  return publicPageMetadata({
    path: `/stories/${encodeURIComponent(story.slug)}`,
    title: story.title,
    description: story.summary,
    ogType: "article",
  });
}

export default async function StoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = getJfkStory(slug);
  if (!story) notFound();
  const dataMode =
    process.env.JFK_DATA_SOURCE?.toLowerCase() === "mock"
      ? "mock"
      : "warehouse";

  return (
    <div className="container" style={{ paddingTop: 20, paddingBottom: 96 }}>
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Stories", path: "/stories" },
          { name: story.title, path: `/stories/${encodeURIComponent(story.slug)}` },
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
        <Link prefetch={false} href="/stories" style={{ color: "var(--text-muted)" }}>
          Stories
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" style={{ color: "var(--text)" }}>
          {story.title}
        </span>
      </nav>

      <header
        style={{
          paddingTop: 28,
          paddingBottom: 24,
          marginBottom: 24,
          borderBottom: "1px solid var(--border)",
          display: "grid",
          gap: 12,
          maxWidth: "74ch",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="eyebrow">{story.eyebrow}</span>
          <Badge tone="accent" size="sm">
            {story.readTimeLabel}
          </Badge>
          <Badge tone="muted" size="sm">
            Updated {story.updatedAt}
          </Badge>
        </div>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontWeight: 500,
            letterSpacing: "-0.02em",
            margin: 0,
          }}
        >
          {story.title}
        </h1>
        <p
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(1.04rem, 0.92rem + 0.35vw, 1.22rem)",
            lineHeight: 1.5,
            margin: 0,
            color: "var(--text)",
          }}
        >
          {story.subtitle}
        </p>
        <p className="muted" style={{ fontSize: "0.9rem", lineHeight: 1.55, margin: 0 }}>
          {story.attributionNote}
        </p>
        {story.relatedTopicSlugs.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <span className="eyebrow" style={{ marginRight: 4 }}>
              Related dossiers:
            </span>
            {story.relatedTopicSlugs.map((topicSlug) => (
              <Link
                key={topicSlug}
                prefetch={false}
                href={`/topic/${encodeURIComponent(topicSlug)}`}
                className="cite-chip"
              >
                {topicSlug}
              </Link>
            ))}
          </div>
        )}
      </header>

      <ScrollyWalkthrough story={story} dataMode={dataMode} />

      <div
        style={{
          marginTop: 48,
          padding: "20px 22px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--surface)",
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div className="eyebrow" style={{ marginBottom: 4 }}>
            Continue exploring
          </div>
          <p className="muted" style={{ fontSize: "0.88rem", margin: 0 }}>
            Inspect all saved citations inside your local research brief or compare timelines directly.
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Link
            prefetch={false}
            href="/stories"
            style={{
              padding: "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: "0.82rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            All stories
          </Link>
          <Link
            prefetch={false}
            href="/research/brief"
            style={{
              padding: "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--text)",
              background: "var(--text)",
              color: "var(--bg)",
              fontSize: "0.82rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Open research brief →
          </Link>
        </div>
      </div>
    </div>
  );
}
