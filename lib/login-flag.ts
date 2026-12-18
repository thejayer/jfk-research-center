/**
 * Runtime flag for the public login gate (PR-1 foundation).
 *
 * Must stay a tiny module with no firebase-admin or warehouse imports so
 * layout/header can read it without pulling the Admin SDK into the
 * client graph. Bracket access prevents Next.js from inlining the value
 * at `next build`. ON only for the exact string `"true"`. Unset, `"1"`,
 * `"TRUE"`, and anything else is off.
 *
 * Firebase enablement, Cloud Run env, and flipping this flag are
 * separate GOs. Do not add this to deploy.yml from this PR.
 */
export function isLoginGateEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env["JFK_LOGIN_GATE_ENABLED"] === "true";
}
