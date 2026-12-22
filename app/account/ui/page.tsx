import { archiveConfig, member } from "@/lib/agent-archive";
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

  const archive = archiveConfig();
  return (
    <main style={LOGIN_PAGE_SHELL_STYLE}>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 16 }}>
        Account
      </h1>
      {archive && member(archive, session) && (
        <section aria-labelledby="archive-title" style={{ marginBottom: 28 }}>
          <h2 id="archive-title">Research with your own AI</h2>
          <p>Download the metadata once and search it locally. The file contains public record
            titles, identifiers, agencies and citation links. It contains no OCR text.</p>
          <form method="post" action="/api/auth/archive">
            <button type="submit" style={{ padding: "10px 16px", cursor: "pointer" }}>Download metadata</button>
          </form>
          <p style={{ overflowWrap: "anywhere" }}>SHA-256 <code>{archive.hash}</code></p>
          <p>Give your assistant the file and <a href="/llms.txt">agent instructions</a>.
            Keep your sign-in link and session private. Daily transfer limits apply.</p>
        </section>
      )}
      <AccountPanel email={session.email} />
    </main>
  );
}
