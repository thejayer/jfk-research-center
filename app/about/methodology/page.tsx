import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { fetchCorpusManifest } from "@/lib/api-client";
import {
  methodologyPendingLimitation,
  ocrCoverageSentence,
  ocrSearchLimitationSentence,
} from "@/lib/corpus-coverage";
import { formatNumber } from "@/lib/format";
import { publicPageMetadata } from "@/lib/seo";
import {
  AboutHero,
  AboutNav,
  AboutSection,
  BackLink,
  StatGrid,
  type AboutNavItem,
} from "../about-components";
import styles from "../about.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/about/methodology",
  title: "Methodology",
  description:
    "How the JFK Research Center ingests, indexes, and generates analysis over the JFK Assassination Records Collection.",
});

const NAV_ITEMS: AboutNavItem[] = [
  {
    href: "#scope",
    label: "Scope",
    detail: "Indexed releases, OCR coverage, and current gaps.",
  },
  {
    href: "#pipeline",
    label: "Pipeline",
    detail: "Metadata, OCR, chunking, entities, and topics.",
  },
  {
    href: "#models",
    label: "Models",
    detail: "Pre-generated synthesis vs request-time tools.",
  },
  {
    href: "#editorial-posture",
    label: "Editorial posture",
    detail: "Neutral framing and source-backed citations.",
  },
  {
    href: "#limitations",
    label: "Limitations",
    detail: "Known quality and coverage caveats.",
  },
];

export default async function MethodologyPage() {
  const manifest = await fetchCorpusManifest();
  const pendingLimitation = methodologyPendingLimitation(manifest);

  return (
    <div className={`container ${styles.page}`}>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "Methodology" },
        ]}
        className={styles.breadcrumb}
      />
      <AboutHero
        title="Methodology"
        aside={
          <AboutNav
            title="On this page"
            ariaLabel="Methodology sections"
            items={NAV_ITEMS}
          />
        }
      >
        <p>
          How records enter the site, how OCR and entity references are derived,
          where AI-generated summaries and embeddings fit, and where the current
          collection is incomplete.
        </p>
      </AboutHero>

      <StatGrid
        stats={[
          {
            label: "Records indexed",
            value: formatNumber(manifest.totalRecords),
            hint: "Curated subset of roughly 300,000 JFK Collection documents.",
          },
          {
            label: "OCR passages",
            value: formatNumber(manifest.ocrPassages),
            hint: "Chunked full-text passages available for search and citation.",
          },
          {
            label: "Pending releases",
            value: manifest.releasesPending.join(", ") || "none",
            hint: "Release years not yet represented in the local index.",
          },
        ]}
      />

      <div className={styles.proseColumn}>
        <AboutSection id="scope" title="Scope and ingest cutoff">
          <p>
            This research tool indexes{" "}
            <strong>{formatNumber(manifest.totalRecords)}</strong> records - a
            curated subset of the roughly 300,000 documents in the{" "}
            <em>JFK Assassination Records Collection</em> held at the U.S.
            National Archives. {ocrCoverageSentence(manifest)} Those OCR
            records produce{" "}
            <strong>{formatNumber(manifest.ocrPassages)}</strong> indexed
            passages. The remainder are metadata-only.
          </p>
          <p>
            Latest indexed release date:{" "}
            <strong>{manifest.latestIndexedReleaseDate ?? "unknown"}</strong>.
            Releases indexed:{" "}
            <strong>{manifest.releasesIndexed.join(", ") || "none"}</strong>.
            Releases <em>not yet indexed</em>:{" "}
            <strong>{manifest.releasesPending.join(", ") || "none"}</strong>.
          </p>
          {manifest.recordsWith2025Ocr > 0 && (
            <p>
              <strong>2025 re-release layer:</strong> for{" "}
              {formatNumber(manifest.recordsWith2025Ocr)} records, the OCR text
              shown on this site was sourced from the March 2025 unredaction
              (EO 14176). NARA has not yet published an XLSX manifest for the
              2025 release, so the archival metadata fields still come from the
              latest prior XLSX appearance of each record. Every document page
              shows the full release history as a strip.
            </p>
          )}
        </AboutSection>

        <AboutSection id="pipeline" title="Data pipeline">
          <p>
            Record metadata is loaded from the NARA JFK Records XLSX manifests
            and normalized into a unified schema. OCR is streamed from ABBYY's
            public{" "}
            <a
              href="https://github.com/abbyy/JFK-OCR"
              target="_blank"
              rel="noopener noreferrer"
            >
              JFK-OCR
            </a>{" "}
            repository rather than regenerated in-house; this keeps the VM
            footprint small and defers OCR cost to an upstream provider. Where
            records were updated in the March 2025 unredaction (EO 14176), the
            newer OCR layer is preferred while preserving prior release history
            on every document page.
          </p>
          <p>
            OCR text is chunked at 1,200 characters with page labels preserved.
            Entity mentions are produced by tiered substring matching against
            hand-curated alias lists. Topic membership is rule-based against
            agency, title tokens, and record groups - not model-derived.
          </p>
        </AboutSection>

        <AboutSection id="models" title="Models">
          <p>
            The site separates pre-generated editorial synthesis from
            request-time retrieval and document tools:
          </p>
          <ul>
            <li>
              <strong>Pre-generated editorial synthesis</strong> (Vertex AI via
              BigQuery ML remote models, stored in BigQuery rather than
              regenerated per page view): <strong>Gemini 2.5 Flash</strong>{" "}
              produces short topic summaries (140-200 words), and{" "}
              <strong>Gemini 2.5 Pro</strong> produces long-form topic
              articles (600-900 words), release addenda, and Open Questions
              map-reduce synthesis.
            </li>
            <li>
              <strong>Semantic search</strong> (
              <code>/search?mode=semantic</code>,{" "}
              <code>/api/v1/search/semantic</code>): embeds the query at request
              time with Vertex AI <code>text-embedding-005</code> (
              <code>RETRIEVAL_QUERY</code>) and runs cosine{" "}
              <code>VECTOR_SEARCH</code> over pre-embedded OCR chunks when
              warehouse semantic search is enabled; degrades transparently when
              unavailable.
            </li>
            <li>
              <strong>Query this record</strong> (on <code>/document/[id]</code>
              ): deterministic local extractive passage scoring over that
              record's metadata and the OCR page currently loaded on screen (not
              the entire multi-page file), with no generative language model
              call at request time.
            </li>
          </ul>
          <p>
            Every pre-generated AI panel on the site displays the model name,
            generation date, and source-record count inline.
          </p>
        </AboutSection>

        <AboutSection id="editorial-posture" title="Editorial posture">
          <p>
            The site surfaces tensions and anomalies visible in the records but
            does not advocate for any theory of the assassination. Open Questions
            threads are paired with primary-source citations; readers are
            expected to cross-check against the underlying documents.
          </p>
          <p>
            Entity bios and timeline entries are curated from Warren Commission,
            HSCA, and ARRB materials. Factual errors should be reported via the{" "}
            <Link prefetch={false} href="/corrections">
              corrections form
            </Link>
            .
          </p>
        </AboutSection>

        <AboutSection id="limitations" title="Known limitations">
          <ul>
            <li>
              {ocrCoverageSentence(manifest)}{" "}
              {ocrSearchLimitationSentence(manifest)}
            </li>
            {pendingLimitation ? (
              <li>
                {pendingLimitation} Consult the{" "}
                <a
                  href="https://www.archives.gov/research/jfk"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  National Archives JFK collection
                </a>{" "}
                for documents outside this index.
              </li>
            ) : null}
            <li>
              OCR quality varies by document; expect noise in older typewritten
              or hand-annotated pages.
            </li>
            <li>
              Entity extraction is alias-based, not model-based; rare spellings
              and redacted cryptonyms may be under-counted.
            </li>
          </ul>
        </AboutSection>

        <BackLink href="/about" label="Back to About" />
      </div>
    </div>
  );
}
