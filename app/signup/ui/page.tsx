import type { Metadata } from "next";
import { connection } from "next/server";
import { AuthForm } from "@/components/auth/auth-form";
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
    "Create a free account",
    "Create a free JFK Research Center account with an email link or Google.",
  );
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  requireLoginGatePage();
  const { next, error } = loginSearchValues(await searchParams);

  return (
    <main style={LOGIN_PAGE_SHELL_STYLE}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>
        Create a free account
      </h1>
      <p
        style={{
          color: "var(--muted, var(--text-muted))",
          fontSize: 14,
          marginBottom: 24,
          lineHeight: 1.5,
        }}
      >
        Sign-up is free. Verify your personal email or a dedicated agent inbox
        you control. You can also use Google. An account does not grant
        permission to crawl the site. Offline downloads require an invitation.
        Appearance in a public record is not an accusation.
      </p>
      <AuthForm mode="signup" nextPath={next} errorCode={error} />
    </main>
  );
}
