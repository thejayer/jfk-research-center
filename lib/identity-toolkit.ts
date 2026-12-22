/**
 * Identity Toolkit REST calls from our server so the browser never
 * talks to identitytoolkit.googleapis.com / securetoken.googleapis.com.
 *
 * CSP `connect-src 'self'` stays unchanged. Google sign-in is a
 * top-level navigation to accounts.google.com, then a server-side
 * code exchange + `signInWithIdp`.
 */
import "server-only";

import {
  AuthConfigError,
  isTruthyFlag,
  readFirebaseWebApiKey,
  readGoogleOAuthClientId,
  readGoogleOAuthClientSecret,
} from "./auth-config";

const IDENTITY_TOOLKIT_BASE =
  "https://identitytoolkit.googleapis.com/v1";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const FETCH_MS = 15_000;

export type IdentityToolkitSignIn = {
  idToken: string;
  localId: string;
  email: string | null;
  emailVerified: boolean;
  isNewUser: boolean;
};

/** Identity Toolkit HTTP or network failure. `code` is an error class only (no PII). */
export class IdentityToolkitError extends Error {
  readonly code: string;
  constructor(code: string) {
    super("identity toolkit request failed");
    this.name = "IdentityToolkitError";
    this.code = code;
  }
}

function toolkitFailureCode(
  json: Record<string, unknown>,
  status: number,
): string {
  const error = json.error;
  if (error && typeof error === "object") {
    const rec = error as Record<string, unknown>;
    const message = typeof rec.message === "string" ? rec.message : "";
    const code = message.split(/[\s:]/, 1)[0]?.trim() ?? "";
    if (/^[A-Z][A-Z0-9_]{2,80}$/.test(code)) return code;
  }
  if (status === 429) return "http_429";
  if (status >= 500) return "http_5xx";
  return "provider";
}

/**
 * Identity Toolkit codes that mean the email sign-in link is unusable
 * (invalid, expired, already used, or the typed address does not match).
 * These stay 401 on complete. Provider outages and network errors do not
 * belong here.
 */
const EMAIL_LINK_CLIENT_ERROR_CODES = new Set([
  "INVALID_OOB_CODE",
  "EXPIRED_OOB_CODE",
  "INVALID_EMAIL",
  "EMAIL_NOT_FOUND",
  "USER_DISABLED",
]);

function identityToolkitErrorCode(error: unknown): string | null {
  if (error instanceof IdentityToolkitError) return error.code;
  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    (error as { name: unknown }).name === "IdentityToolkitError" &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return null;
}

/**
 * True when email-link complete failed because the link or email is
 * rejected, not because Identity Toolkit or the network is down.
 */
export function isEmailLinkClientError(error: unknown): boolean {
  const code = identityToolkitErrorCode(error);
  return code !== null && EMAIL_LINK_CLIENT_ERROR_CODES.has(code);
}

function webApiKey(): string {
  const key = readFirebaseWebApiKey();
  if (!key) {
    throw new AuthConfigError("JFK_FIREBASE_WEB_API_KEY is not set");
  }
  return key;
}

async function postJson(
  url: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(FETCH_MS),
    });
  } catch {
    throw new IdentityToolkitError("network");
  }
  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    json = {};
  }
  if (!res.ok) {
    throw new IdentityToolkitError(toolkitFailureCode(json, res.status));
  }
  return json;
}

function toolkitUrl(method: string): string {
  return `${IDENTITY_TOOLKIT_BASE}/${method}?key=${encodeURIComponent(webApiKey())}`;
}

function asSignIn(json: Record<string, unknown>): IdentityToolkitSignIn {
  const idToken = typeof json.idToken === "string" ? json.idToken : "";
  const localId = typeof json.localId === "string" ? json.localId : "";
  if (!idToken || !localId) {
    throw new AuthConfigError("identity toolkit sign-in returned no token");
  }
  return {
    idToken,
    localId,
    email: typeof json.email === "string" ? json.email : null,
    emailVerified: isTruthyFlag(json.emailVerified),
    isNewUser: isTruthyFlag(json.isNewUser),
  };
}

/**
 * Asks Firebase to email a passwordless sign-in link.
 *
 * Always treat caller-visible results as generic success; the route
 * layer maps errors so we do not enumerate accounts.
 */
export async function sendEmailSignInLink(
  email: string,
  continueUrl: string,
): Promise<void> {
  await postJson(toolkitUrl("accounts:sendOobCode"), {
    requestType: "EMAIL_SIGNIN",
    email,
    continueUrl,
    canHandleCodeInApp: true,
  });
}

export async function signInWithEmailLinkCode(
  email: string,
  oobCode: string,
): Promise<IdentityToolkitSignIn> {
  const json = await postJson(toolkitUrl("accounts:signInWithEmailLink"), {
    email,
    oobCode,
  });
  const signedIn = asSignIn(json);
  // This REST method omits emailVerified. mintSessionCookie verifies
  // the signed ID token and requires email_verified before issuing a cookie.
  if ("emailVerified" in json && !signedIn.emailVerified) {
    throw new AuthConfigError("email is not verified");
  }
  return signedIn;
}

export function googleAuthorizationUrl(input: {
  redirectUri: string;
  state: string;
}): string {
  const clientId = readGoogleOAuthClientId();
  if (!clientId) {
    throw new AuthConfigError("JFK_GOOGLE_OAUTH_CLIENT_ID is not set");
  }
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("include_granted_scopes", "false");
  return url.toString();
}

export async function exchangeGoogleAuthorizationCode(input: {
  code: string;
  redirectUri: string;
}): Promise<string> {
  const clientId = readGoogleOAuthClientId();
  const clientSecret = readGoogleOAuthClientSecret();
  if (!clientId || !clientSecret) {
    throw new AuthConfigError("Google OAuth client is not configured");
  }
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(FETCH_MS),
  });
  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    json = {};
  }
  const idToken = typeof json.id_token === "string" ? json.id_token : "";
  if (!res.ok || !idToken) {
    throw new AuthConfigError("google token exchange failed");
  }
  return idToken;
}

export async function signInWithGoogleIdToken(
  googleIdToken: string,
  requestUri: string,
): Promise<IdentityToolkitSignIn> {
  const json = await postJson(toolkitUrl("accounts:signInWithIdp"), {
    postBody: `id_token=${encodeURIComponent(googleIdToken)}&providerId=google.com`,
    requestUri,
    returnSecureToken: true,
    returnIdpCredential: true,
  });
  const signedIn = asSignIn(json);
  if (!signedIn.emailVerified) {
    throw new AuthConfigError("email is not verified");
  }
  return signedIn;
}
