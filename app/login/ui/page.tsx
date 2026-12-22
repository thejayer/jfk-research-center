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
    "Sign in",
    "Sign in to the JFK Research Center with an email link or Google.",
  );
}

export default async function LoginPage({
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
        Sign in
      </h1>
      <p
        style={{
          color: "var(--muted, var(--text-muted))",
          fontSize: 14,
          marginBottom: 24,
          lineHeight: 1.5,
        }}
      >
        Use a personal or authorized agent inbox for an email link, or sign in with Google. Appearance in a
        public record is not an accusation.
      </p>
      <AuthForm mode="login" nextPath={next} errorCode={error} />
    </main>
  );
}
