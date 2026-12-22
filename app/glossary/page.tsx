import type { Metadata } from "next";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { GlossaryExplorer } from "@/components/glossary/glossary-explorer";
import { fetchCryptonymGlossary } from "@/lib/api-client";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  path: "/glossary",
  title: "Cryptonym & Archival Glossary",
  description:
    "Plain-language guide to declassified CIA cryptonyms, digraph prefixes, and National Archives abbreviations found across JFK assassination records.",
});

export const dynamic = "force-dynamic";

export default async function GlossaryPage() {
  const cryptonyms = await fetchCryptonymGlossary();

  return (
    <div className="container" style={{ paddingTop: 20, paddingBottom: 96 }}>
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Glossary" }]}
      />

      <header style={{ maxWidth: "68ch", paddingTop: 32, paddingBottom: 28 }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Reference guide
        </div>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontWeight: 500,
            letterSpacing: 0,
            marginBottom: 14,
          }}
        >
          Cryptonym &amp; archival glossary
        </h1>
        <p
          className="muted"
          style={{ fontSize: "1rem", lineHeight: 1.65, margin: 0 }}
        >
          Decipher declassified CIA code names and National Archives shorthand
          encountered across memos, cables, and investigation files. Entries
          summarize published public records without speculating on unresolved
          operations.
        </p>
      </header>

      <GlossaryExplorer cryptonyms={cryptonyms} />
    </div>
  );
}
