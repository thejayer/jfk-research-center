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
    "/privacy",
    "Privacy notice",
    "What the JFK Research Center stores when you create a free account.",
  );
}

export default async function PrivacyPage() {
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
        Privacy notice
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
      <LegalSection title="Who processes sign-in">
        <p>
          Sign-in is provided by Google Firebase Authentication / Identity
          Platform in the <code>jfk-vault</code> Google Cloud project.
          Google stores the account email, a unique user id (UID), the
          sign-in provider, creation and last sign-in times, and whether the
          email is verified. Google sign-in may also include a display name
          and photo from that provider. Google processes sign-in metadata
          such as IP address and user agent under its own terms.
        </p>
      </LegalSection>
      <LegalSection title="What this site stores">
        <p>
          In v1 we do not store a server-side user profile, saved searches, or
          research history. The only thing we set is a strictly necessary
          session cookie (<code>__Host-jfk_session</code>): HttpOnly,
          Secure, SameSite=Lax, Path=/, about 14 days. There are no analytics
          or tracking cookies from this feature.
        </p>
        <p>
          Saved searches, saved research, and recently viewed items stay in
          this browser&apos;s <code>localStorage</code> only. They are not
          uploaded and they do not follow you to another device.
        </p>
      </LegalSection>
      <LegalSection title="Private metadata downloads">
        <p>Whether you use a personal or agent inbox, we count reserved download
          bytes against a hashed account identifier and a shared daily total.
          Reservations may include interrupted transfers. Counters expire under
          the archive storage lifecycle policy. Local queries are not sent to
          the archive. Your chosen AI provider may receive data you give it.</p>
      </LegalSection>
      <LegalSection title="Why we use an account">
        <p>
          A free account is meant to raise the cost of automated scraping of
          expensive search and document surfaces. It is not a paywall and it
          is not a public identity. We do not sell account data.
        </p>
      </LegalSection>
      <LegalSection title="Retention and deletion">
        <p>
          The session cookie expires or is cleared on sign-out. You can delete
          the Firebase Auth user from the{" "}
          <Link prefetch={false} href="/account">account</Link> page. That removes the UID and
          email from Firebase Auth and clears the cookie. Local saved items
          remain in the browser until you clear site data.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          For a factual error in the public record, use the{" "}
          <Link prefetch={false} href="/corrections">corrections</Link> page. For this privacy
          draft, wait for operator approval before treating it as the live
          notice.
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
