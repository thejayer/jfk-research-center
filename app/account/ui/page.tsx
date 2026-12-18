import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountPanel } from "@/components/account/account-panel";
import { requireLoginGatePage } from "@/lib/login-gate";
import {
  LOGIN_PAGE_SHELL_STYLE,
  loginPageMetadata,
} from "@/lib/login-pages";
import {
  readUserSession,
  USER_SESSION_COOKIE_NAME,
} from "@/lib/user-session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return loginPageMetadata(
    "Account",
    "Manage your JFK Research Center account.",
  );
}

export default async function AccountPage() {
  await connection();
  requireLoginGatePage();
  const jar = await cookies();
  const session = await readUserSession(
    jar.get(USER_SESSION_COOKIE_NAME)?.value,
  );
  if (!session) {
    redirect("/login?next=/account");
  }

  return (
    <main style={LOGIN_PAGE_SHELL_STYLE}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>
        Account
      </h1>
      <AccountPanel email={session.email} />
    </main>
  );
}
