import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { EmailLinkCompleteForm } from "@/components/auth/email-link-complete-form";
import {
  EMAIL_LINK_BINDING_COOKIE_NAME,
  parseEmailLinkPrefill,
} from "@/lib/email-link-binding";
import { requireLoginGatePage } from "@/lib/login-gate";
import {
  LOGIN_PAGE_SHELL_STYLE,
  loginPageMetadata,
  loginSearchValues,
} from "@/lib/login-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return loginPageMetadata(
    "Finish signing in",
    "Complete the email sign-in link for the JFK Research Center.",
  );
}

export default async function LoginCompletePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  requireLoginGatePage();
  const { next, oobCode, mode } = loginSearchValues(await searchParams);
  const modeOk = !mode || mode.toLowerCase() === "signin";
  const jar = await cookies();
  const prefill = parseEmailLinkPrefill(
    jar.get(EMAIL_LINK_BINDING_COOKIE_NAME)?.value,
  );
  const boundEmail = prefill?.email ?? "";
  const otherDevice = !prefill;

  return (
    <div style={LOGIN_PAGE_SHELL_STYLE}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>
        Finish signing in
      </h1>
      {!oobCode || !modeOk ? (
        <>
          <p
            style={{
              color: "var(--muted, var(--text-muted))",
              fontSize: 14,
              marginBottom: 24,
              lineHeight: 1.5,
            }}
          >
            This sign-in link is missing or expired. Request a new one from
            the sign-in page.
          </p>
          <p style={{ fontSize: 14 }}>
            <Link prefetch={false} href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`}>
              Back to sign in
            </Link>
          </p>
        </>
      ) : (
        <>
          <p
            style={{
              color: "var(--muted, var(--text-muted))",
              fontSize: 14,
              marginBottom: 24,
              lineHeight: 1.5,
            }}
          >
            {otherDevice
              ? "This browser did not request the link. Enter the email address that did, or open the link on the same device."
              : "Confirm the email address that requested this link."}
          </p>
          <EmailLinkCompleteForm
            email={boundEmail}
            oobCode={oobCode}
            nextPath={next}
          />
        </>
      )}
    </div>
  );
}
