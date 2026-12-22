import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireLoginGatePage } from "@/lib/login-gate";
import {
  LEGAL_DRAFT_NOTICE,
  LOGIN_LEGAL_SHELL_STYLE,
  legalPageMetadata,
} from "@/lib/legal-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return legalPageMetadata(
    "/terms",
    "Terms of use",
    "Acceptable use for a free JFK Research Center account.",
  );
}

export default async function TermsPage() {
  await connection();
  requireLoginGatePage();

  return (
    <div style={LOGIN_LEGAL_SHELL_STYLE}>
      {/* Draft, pending approval. Austin approves this text before the flag flip. */}
      <p
        className="eyebrow"
        style={{ color: "var(--text-muted)", marginBottom: 12 }}
      >
        {LEGAL_DRAFT_NOTICE}
      </p>
      <h1
        style={{
          fontFamily: "var(--font-serif)",
          fontSize: "2rem",
          letterSpacing: "-0.015em",
          marginBottom: 16,
        }}
      >
        Terms of use
      </h1>
      <p
        style={{
          color: "var(--text-muted)",
          fontSize: 14,
          lineHeight: 1.6,
          marginBottom: 28,
        }}
      >
        This draft describes v1 of free sign-up. It is not in force until
        approved. Appearance in a public record is not an accusation.
      </p>
      <LegalSection title="The site">
        <p>
          The JFK Research Center is a research reading room for records
          related to the assassination of President John F. Kennedy, drawn
          from the U.S. National Archives Catalog. It is a non-commercial
          research MVP. Records should be traced to official source URLs.
        </p>
      </LegalSection>
      <LegalSection title="Accounts">
        <p>
          Sign-up is free. We offer an email sign-in link and Sign in with
          Google. There is no password stored here. You must be able to
          receive mail at the address you use, or complete Google sign-in
          with a verified email. You may use a dedicated inbox for an agent you authorize and supervise.
          You are responsible for its use. Disposable-email addresses may be refused.
        </p>
      </LegalSection>
      <LegalSection title="Acceptable use">
        <p>
          Use the site to read and cite public records. An authorized agent may
          complete sign-in and download the designated metadata file for an
          invited account. Search the downloaded copy locally and follow the
          agent instructions. All other automated access, scraping and bulk
          harvesting are prohibited. Do not attempt to bypass rate limits, crawler
          blocks, or the login gate. Do not use the service to harass, dox,
          or republish material that this archive withholds for privacy.
        </p>
      </LegalSection>
      <LegalSection title="Account termination">
        <p>
          We may disable or delete an account that abuses sign-up, scraping,
          or these terms. You may delete your own account from the{" "}
          <Link prefetch={false} href="/account">account</Link> page. Deletion removes the
          Firebase Auth user; browser-local saved research is not deleted
          from your device.
        </p>
      </LegalSection>
      <LegalSection title="No legal advice">
        <p>
          Indexed text can include OCR errors. Nothing on this site is legal
          advice, and appearance in a document does not imply wrongdoing.
        </p>
      </LegalSection>
    </div>
  );
}

function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section style={{ marginBottom: 28 }}>
      <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>
        {title}
      </h2>
      <div
        style={{
          display: "grid",
          gap: 12,
          fontSize: 15,
          lineHeight: 1.65,
          color: "var(--text)",
        }}
      >
        {children}
      </div>
    </section>
  );
}
