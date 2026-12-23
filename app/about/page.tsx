import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { fetchCorpusManifest } from "@/lib/api-client";
import { ocrCoverageSentence } from "@/lib/corpus-coverage";
import { formatNumber } from "@/lib/format";
import { publicPageMetadata } from "@/lib/seo";
import {
  AboutHero,
  AboutNav,
  ArrowRightIcon,
  StatGrid,
  type AboutNavItem,
} from "./about-components";
import styles from "./about.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/about",
  title: "About",
  description:
    "How the JFK Research Center is built, edited, and what's coming next.",
});

const RELATED_ITEMS: AboutNavItem[] = [
  {
    href: "/releases",
    label: "Release history",
    detail: "Declassification milestones and indexed counts.",
  },
  {
    href: "/bibliography",
    label: "Bibliography",
    detail: "Allowlisted primary sources and citation registry.",
  },
  {
    href: "/corrections",
    label: "Corrections",
    detail: "Report factual errors in records, bios, or summaries.",
  },
  {
    href: "/docs",
    label: "Documentation & API",
    detail: "Public API v1 reference, AI agent policy, and /llms.txt.",
  },
];

const CARDS: Array<{
  href: string;
  eyebrow: string;
  title: string;
  description: string;
}> = [
  {
    href: "/about/methodology",
    eyebrow: "How it works",
    title: "Methodology",
    description:
      "Ingest pipeline, OCR provenance, model usage, and the current indexed scope versus the full collection.",
  },
  {
    href: "/about/editorial-policy",
    eyebrow: "How it is written",
    title: "Editorial policy",
    description:
      "Neutrality posture, source allowlist, AI disclosure rules, and how corrections are handled.",
  },
  {
    href: "/about/roadmap",
    eyebrow: "What is next",
    title: "Roadmap",
    description:
      "Shipped, in-progress, and planned archive surfaces, grouped by status and delivery phase.",
  },
];

export default async function AboutHubPage() {
  const manifest = await fetchCorpusManifest();

  return (
    <div className={`container ${styles.page}`}>
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "About" }]}
        className={styles.breadcrumb}
      />
      <AboutHero
        title="About the JFK Research Center"
        aside={
          <AboutNav
            title="Related surfaces"
            ariaLabel="Related archive surfaces"
            items={RELATED_ITEMS}
          />
        }
      >
        <p>
          A research reading room for declassified records related to the
          assassination of President John F. Kennedy. These pages explain what is
          indexed, how the site handles AI-generated panels, and what standards
          guide the editorial layer.
        </p>
      </AboutHero>

      <StatGrid
        stats={[
          {
            label: "Records indexed",
            value: formatNumber(manifest.totalRecords),
            hint: "Curated subset of the JFK Assassination Records Collection.",
          },
          {
            label: "OCR records",
            value: formatNumber(manifest.recordsWithOcr),
            hint: "Records with full-text OCR available for passage search.",
          },
          {
            label: "Releases indexed",
            value: manifest.releasesIndexed.join(", ") || "none",
            hint: "Release manifests currently represented in the local corpus.",
          },
        ]}
      />
      <p className={`muted ${styles.coverageNote}`}>
        {ocrCoverageSentence(manifest)}
      </p>

      <section
        aria-labelledby="about-pages-heading"
        className={styles.cardsSection}
      >
        <h2 id="about-pages-heading" className={styles.cardsHeading}>
          Governance and documentation
        </h2>
        <div className={styles.cardGrid}>
          {CARDS.map((card) => (
            <Link
              prefetch={false}
              key={card.href}
              href={card.href}
              className={styles.card}
            >
              <span className={styles.cardBody}>
                <span className={`eyebrow ${styles.cardEyebrow}`}>
                  {card.eyebrow}
                </span>
                <span className={styles.cardTitle}>{card.title}</span>
                <span className={`muted ${styles.cardDesc}`}>
                  {card.description}
                </span>
              </span>
              <ArrowRightIcon />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
