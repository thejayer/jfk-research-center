/**
 * Runtime Firebase / Google OAuth config. All values come from env
 * (bracket access so Next cannot inline them at `next build`).
 *
 * None of these are set in deploy.yml yet. Firebase enablement, OAuth
 * client creation, Secret Manager, and Cloud Run env are separate GOs.
 * Do not ship a service-account JSON key.
 */

export class AuthConfigError extends Error {
  constructor(message = "auth is not configured") {
    super(message);
    this.name = "AuthConfigError";
  }
}

function readEnv(
  env: Record<string, string | undefined>,
  key: string,
): string | null {
  const raw = env[key];
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

/**
 * Firebase / GCP project id for the Admin SDK.
 *
 * Preference: dedicated auth project id, then Cloud Run ADC project,
 * then the warehouse project id. Never hardcode `jfk-vault`.
 */
export function readFirebaseProjectId(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return (
    readEnv(env, "JFK_FIREBASE_PROJECT_ID") ??
    readEnv(env, "GOOGLE_CLOUD_PROJECT") ??
    readEnv(env, "GCLOUD_PROJECT") ??
    readEnv(env, "JFK_BQ_PROJECT")
  );
}

export function readFirebaseWebApiKey(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return readEnv(env, "JFK_FIREBASE_WEB_API_KEY");
}

export function readGoogleOAuthClientId(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return readEnv(env, "JFK_GOOGLE_OAUTH_CLIENT_ID");
}

export function readGoogleOAuthClientSecret(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return readEnv(env, "JFK_GOOGLE_OAUTH_CLIENT_SECRET");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Trims, lowercases, and validates an email for sign-in forms.
 *
 * @returns Canonical email, or null when unusable.
 */
export function normalizeSignInEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (!EMAIL_RE.test(email)) return null;
  return email;
}

export function isTruthyFlag(value: unknown): boolean {
  return value === true || value === "true";
}
