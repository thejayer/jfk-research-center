import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { publicPageMetadata } from "@/lib/seo";
import { PUBLIC_API_DOCS, formatRateWindow } from "@/lib/public-api-docs";
import { publicApiDefaultKeyedLimit } from "@/lib/public-api-access";
import { JFK_STORIES, JFK_TOPIC_DOSSIERS } from "@/lib/jfk-stories";
import { JFK_TIMELINE_TRACKS } from "@/lib/jfk-timeline-tracks";
import styles from "./docs.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/docs",
  title: "Documentation",
  description:
    "Developer and AI agent documentation for the JFK Research Center: Public API v1, crawler policy, /llms.txt, citation rules, and offline archive tools.",
});

const QUICK_LINKS = [
  {
    href: "/api/v1/openapi.json",
    label: "OpenAPI 3.1 spec (JSON)",
    detail: "Anonymous machine-readable contract for /api/v1/*.",
    plainAnchor: true,
  },
  {
    href: "/api/docs",
    label: "Standalone API reference",
    detail: "Lightweight single-file HTML summary generated from the same policy.",
    plainAnchor: true,
  },
  {
    href: "/llms.txt",
    label: "Agent instructions (/llms.txt)",
    detail: "Live plain-text policy and offline snapshot status.",
    plainAnchor: true,
  },
  {
    href: "/about/methodology",
    label: "Methodology & models",
    detail: "Ingest pipeline, OCR layers, Gemini panels, and embeddings.",
    plainAnchor: false,
  },
] as const;

const GUIDES = [
  {
    href: "/docs/api",
    eyebrow: "HTTP API",
    title: "Public API v1",
    description:
      "Authentication headers, all 9 read-only endpoints, query parameters, rate limits, error codes, and curl examples.",
  },
  {
    href: "/docs/ai-agents",
    eyebrow: "Agents & snapshots",
    title: "AI agents & offline archive",
    description:
      "Crawler policy, /llms.txt instructions, citation and untrusted-evidence guardrails, and visitor-side CLI / local stdio MCP tooling.",
  },
] as const;

const RESEARCH_SURFACES = [
  {
    href: "/topics",
    eyebrow: `${JFK_TOPIC_DOSSIERS.length} published dossiers`,
    title: "Topic dossiers",
    description:
      "Chaptered dossiers across core and expanded subjects, compiled from checked-in primary record references and archival timelines.",
  },
  {
    href: "/stories",
    eyebrow: `${JFK_STORIES.length} guided walkthroughs`,
    title: "Guided stories",
    description:
      "Interactive walkthroughs covering Dealey Plaza (12:29–12:35 CST), Mexico City 1963 to the 2025 release waves, and Oswald from Minsk to New Orleans.",
  },
  {
    href: "/timeline",
    eyebrow: `${JFK_TIMELINE_TRACKS.length}-track & Dallas 72h view`,
    title: "Case timeline",
    description:
      "Multi-track chronology (biographical, operational, investigation, release, and death) with the November 22–25, 1963 72-hour Dallas view, reading list, and custom comparison.",
  },
  {
    href: "/research/brief",
    eyebrow: "#sb=v1 local brief builder",
    title: "Research brief",
    description:
      "Assemble saved citations, notes, and research questions locally in the browser, export JSON, or share bounded #sb=v1 URL-fragment links with zero server upload.",
  },
] as const;

export default function DocsHubPage() {
  return (
    <div className={`container ${styles.page}`}>
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Documentation" }]}
        className={styles.breadcrumb}
      />

      <header className={`${styles.hero} ${styles.heroWithAside}`}>
        <div className={styles.heroCopy}>
          <div className={`eyebrow ${styles.heroEyebrow}`}>Documentation</div>
          <h1 className={styles.heroTitle}>
            Developer &amp; AI documentation
          </h1>
          <div className={`muted ${styles.heroLead}`}>
            <p>
              Reference guides for programmatic access to the JFK Research
              Center, crawler and automated-agent boundaries, citation
              requirements, and visitor-side offline research tools.
            </p>
          </div>
        </div>

        <nav aria-label="Quick documentation links" className={styles.panel}>
          <div className={`eyebrow ${styles.panelEyebrow}`}>
            Quick references
          </div>
          <div className={styles.navList}>
            {QUICK_LINKS.map((item) => {
              const inner = (
                <>
                  <span className={styles.navLinkBody}>
                    <span className={styles.navLabel}>{item.label}</span>
                    <span className={`muted ${styles.navDetail}`}>
                      {item.detail}
                    </span>
                  </span>
                  <ArrowRightIcon />
                </>
              );
              return item.plainAnchor ? (
                <a key={item.href} href={item.href} className={styles.navLink}>
                  {inner}
                </a>
              ) : (
                <Link
                  key={item.href}
                  prefetch={false}
                  href={item.href}
                  className={styles.navLink}
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <div className={`num ${styles.statValue}`}>v1 (read-only)</div>
          <div className={`eyebrow ${styles.statLabel}`}>API version</div>
          <p className={`muted ${styles.statHint}`}>
            {PUBLIC_API_DOCS.length} documented endpoints backed by the shared
            access policy.
          </p>
        </div>
        <div className={styles.statCard}>
          <div className={`num ${styles.statValue}`}>
            {formatRateWindow(publicApiDefaultKeyedLimit)}
          </div>
          <div className={`eyebrow ${styles.statLabel}`}>Default quota</div>
          <p className={`muted ${styles.statHint}`}>
            Starting per-key limit for warehouse and semantic routes; OpenAPI is
            anonymous.
          </p>
        </div>
        <div className={styles.statCard}>
          <div className={`num ${styles.statValue}`}>/llms.txt</div>
          <div className={`eyebrow ${styles.statLabel}`}>Agent entry</div>
          <p className={`muted ${styles.statHint}`}>
            Plain-text anti-crawling notice and current offline archive access
            status.
          </p>
        </div>
      </div>

      <section
        aria-labelledby="docs-guides-heading"
        className={styles.cardsSection}
      >
        <h2 id="docs-guides-heading" className={styles.cardsHeading}>
          Documentation guides
        </h2>
        <ul role="list" className={styles.cardGrid}>
          {GUIDES.map((guide) => (
            <li key={guide.href} className={styles.cardItem}>
              <Link
                prefetch={false}
                href={guide.href}
                className={styles.card}
              >
                <span className={styles.cardBody}>
                  <span className={`eyebrow ${styles.cardEyebrow}`}>
                    {guide.eyebrow}
                  </span>
                  <span className={styles.cardTitle}>{guide.title}</span>
                  <span className={`muted ${styles.cardDesc}`}>
                    {guide.description}
                  </span>
                </span>
                <ArrowRightIcon />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="research-surfaces-heading"
        className={styles.cardsSection}
      >
        <h2 id="research-surfaces-heading" className={styles.cardsHeading}>
          Curated research surfaces
        </h2>
        <ul
          role="list"
          className={`${styles.cardGrid} ${styles.cardGridTwoCol}`}
        >
          {RESEARCH_SURFACES.map((surface) => (
            <li key={surface.href} className={styles.cardItem}>
              <Link
                prefetch={false}
                href={surface.href}
                className={styles.card}
              >
                <span className={styles.cardBody}>
                  <span className={`eyebrow ${styles.cardEyebrow}`}>
                    {surface.eyebrow}
                  </span>
                  <span className={styles.cardTitle}>{surface.title}</span>
                  <span className={`muted ${styles.cardDesc}`}>
                    {surface.description}
                  </span>
                </span>
                <ArrowRightIcon />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="access-model-heading" className={styles.section}>
        <h2 id="access-model-heading" className={styles.sectionHeading}>
          Access model at a glance
        </h2>
        <div className={styles.kvTable}>
          <div className={styles.kvRow}>
            <div className={styles.kvKey}>Public web reading room</div>
            <div className={styles.kvValue}>
              Interactive research pages, dossiers, timelines, and search are
              built for human reading. First-party <code>/api/*</code> routes
              support the site UI and are not a public scraping contract.
            </div>
          </div>
          <div className={styles.kvRow}>
            <div className={styles.kvKey}>Public API v1</div>
            <div className={styles.kvValue}>
              Read-only JSON endpoints under <code>/api/v1/*</code>.{" "}
              <code>GET /api/v1/openapi.json</code> stays anonymous; all
              warehouse and Vertex endpoints require an API key and enforce
              rate limits.
            </div>
          </div>
          <div className={styles.kvRow}>
            <div className={styles.kvKey}>Automated agents &amp; crawlers</div>
            <div className={styles.kvValue}>
              Follow <a href="/robots.txt">/robots.txt</a> and{" "}
              <a href="/llms.txt">/llms.txt</a>. Do not crawl search, reader,
              graph, or API paths, and stop on any 401, 403, 429, or 503
              response.
            </div>
          </div>
          <div className={styles.kvRow}>
            <div className={styles.kvKey}>Offline archive snapshots</div>
            <div className={styles.kvValue}>
              No public bulk dump or hosted MCP server is exposed. Separately
              approved snapshots are searched locally via Python CLI or stdio
              MCP after SHA-256 verification.
            </div>
          </div>
        </div>
      </section>
    </div>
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
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M3 8h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m8.75 4.25 3.75 3.75-3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
