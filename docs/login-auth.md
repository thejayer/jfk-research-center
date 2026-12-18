# Login auth

Public user login is **inert** until a separate GO sets
`JFK_LOGIN_GATE_ENABLED=true`. Merging this code deploys live but
auth routes 404, the middleware gate is a no-op, and document HTML stays
on the existing ISR public cache while the flag is unset or not the
exact string `true`.

This document lists env vars and console steps that are **not set yet**.
Do not add them to `deploy.yml` from this PR. Firebase enablement,
OAuth clients, Secret Manager, Cloud Run env, and the flag flip are
each a separate Austin GO.

## What is in the app today

- Flag: `JFK_LOGIN_GATE_ENABLED` (runtime, bracket-read, exact `"true"`).
- HttpOnly session cookie `__Host-jfk_session` (Secure, SameSite=Lax,
  Path=/, 14 days) minted by `firebase-admin` from a Firebase ID token.
- Server-mediated email-link and Google sign-in so the browser only talks
  to `'self'`. `next.config.ts` (CSP/headers) is unchanged. There is no
  client Firebase SDK.
- `/login`, `/signup`, `/login/complete`, `/account`, `/privacy`, `/terms`
  and `/api/auth/*` export GET, HEAD, POST, PUT, PATCH, DELETE, and
  OPTIONS through one gated helper (`gatedAuthRoute` / `gatedAuthPage`).
  While the flag is off every method returns 404 JSON
  `Cache-Control: no-store`. While the flag is on, unsupported methods
  return 405. GET/HEAD on the public pages 307 to `/login/ui`,
  `/signup/ui`, `/login/complete/ui`, `/privacy/ui`, and `/terms/ui`.
  Unauthenticated GET `/account` 307s to `/login?next=/account`.
  UI pages stay `force-dynamic` and call `connection()`. Flag-off
  GET/HEAD on all six `/ui` pages (`/login/ui`, `/signup/ui`,
  `/login/complete/ui`, `/account/ui`, `/privacy/ui`, `/terms/ui`) fall
  through middleware to `requireLoginGatePage()` → Next `notFound()`.
  That is the **dynamic-page** `notFound()` tree, not the unknown-path
  HTML 404 (`app/not-found.tsx`). Other methods, OPTIONS included, 404
  JSON `no-store` so Next's default OPTIONS 400 cannot show that the
  route exists.
- Header "Sign in" / Account and footer Privacy/Terms render only when
  the flag is on. Statically prerendered pages probe `GET /api/auth/status`
  (same-origin, `no-store`, 404 while off) so a runtime flip can reveal
  those links without making every page dynamic. The browser may cache
  an explicit 200 (on) or 404 (off) in `sessionStorage` for 10 minutes;
  429 and 5xx are not stored as off. The endpoint itself stays
  `no-store`. After an on/off flip, tabs that already probed keep the
  old result for up to 10 minutes. Sign-in and sign-out invalidate the
  cache. SSR with the flag off still omits the links (no reserved gap).
- `/privacy` and `/terms` text is **draft, pending approval**. Austin
  must approve it before the flag flip.
- `POST /api/auth/email-link` starting limits: 5 / IP / 10 minutes
  (429 JSON) and 3 / email / hour (generic 200, anti-enumeration).
  Disposable-email domains get that same 200. A short-lived
  `__Host-jfk_email_link` cookie is a **prefill hint** for the
  complete form, not a verified nonce. Another device (or a later
  request for a different address) types the email; Firebase's
  oobCode-to-email check is the CSRF gate. The cookie is cleared after
  a successful complete, logout, or account delete. `continueUrl` does
  not include `email=`.
- Provider failures on send log
  `{"event":"auth_email_link_send_failed","severity":"ERROR","reason":"config"}`
  (or `provider`, or a sanitized Identity Toolkit error class such as
  `INTERNAL`). Provider/network failures and bad/expired/reused links
  on complete log
  `{"event":"auth_email_link_complete_failed","status":401|503,"reason":"…"}`.
  `reason` is an error code/class only — no email, token, oobCode, or
  other PII. A Cloud Logging log-based metric can match the event
  name; do not create the metric from this repo.
- Email-link responses pad to an 800ms floor from the start of the
  send/skip work so a denylist or per-email throttle is not obviously
  faster than a typical Identity Toolkit send. Account existence is
  not enumerable either way. Tune from logs before the flag flip.
- Session mint rejects ID tokens whose `auth_time` is older than 5
  minutes. Account deletion (`POST /api/auth/account`) requires CSRF, a
  fresh `auth_time`, a confirm step, and Firebase's revocation check.
  `auth/user-not-found` is treated as success (idempotent delete).

Middleware gates `/search`, `/compare`, `/graph` and
`/api/search`, `/api/compare`, `/api/graph`, plus full document text,
only when the flag is exact `"true"`. Flag off, existing routes are
unchanged except that non-GET methods on the six `/ui` pages (nested
and trailing-slash forms included) return 404 JSON `no-store`, and
GET/HEAD on those paths 404 as the dynamic `notFound()` HTML (not the
unknown-path `app/not-found.tsx` page). `/api/v1` keys are unchanged.
Admin login (`/admin/*`, `/api/admin/*`) is unchanged and keeps its
own session. Cost-control 403/429 and search-bot verification still
run first.

Public (not gated): `/`, `/about/*`, `/bibliography`, `/corrections`,
`/dealey-plaza*`, `/entities`, `/entity/*`, `/established-facts`,
`/evidence`, `/media`, `/open-questions`, `/releases`,
`/research-paths`, `/research/brief`, `/tensions`, `/timeline`,
`/topics`, `/topic/*`, `/api/entity/*`, `/api/topic/*`, `/api/v1/*`,
auth/legal pages, and `/admin/*`.

### Document access (no shared stamp)

Next bundles middleware separately from App Router page/route chunks, so a
process-local token cannot be shared. Full OCR and page images are never
granted on a request header.

- Middleware still 302s gated HTML and 401s gated search/compare/graph
  APIs, and sets cache headers. It does **not** run a Firebase
  revocation check on document HTML, `/api/document/[id]`, or
  `/api/document/[id]/ocr` (those handlers verify themselves). It
  **strips** incoming `x-jfk-login-access` /
  `x-jfk-login-access-token` before forwarding (even while the flag is
  off).
- `app/document/[id]/page.tsx`, `GET /api/document/[id]`, and
  `GET /api/document/[id]/ocr` each call `readLoginDocumentAccess` →
  `readUserSession` on the session cookie and fail closed. OCR returns
  401 on preview. `readUserSession` is wrapped in React `cache()` so
  metadata and the page share one revocation round trip per request.
  While the flag is off the document page does **not** call `headers()`,
  so ISR (`revalidate = 3600`) is unchanged.
- Forged access headers from a logged-out client stay on the public
  preview (OCR 401).

HTML 302 Location is an absolute URL pinned to `authPublicOrigin()`
(`SITE_URL` or `https://researchjfk.ai`). The public `/login` →
`/login/ui` (and the other `/ui`) 307s use the same origin. Logged-out
`GET /account` 307s to `{authPublicOrigin()}/login?next=%2Faccount`.
The Google OAuth callback 302s (login on failure, `next` on success)
are pinned the same way — they do not use `req.nextUrl`. Next.js Node
middleware throws `TypeError: Invalid URL` on a relative Location, so
this cannot be `/login?next=…`. It never uses `Host` or
`X-Forwarded-Proto`.

**Staging / `*.run.app`:** `authPublicOrigin()` ignores Cloud Run hosts
and falls back to `https://researchjfk.ai` when `SITE_URL` is unset
or is a `*.run.app` URL. Login 302s, `/account` 307s, Google callback
302s, and `/login` → `/ui` 307s from staging therefore land on
production. That is intentional until a staging `SITE_URL` is set at
Firebase enablement.

### Email-link complete (`POST /api/auth/email-link/complete`)

Responses are `Cache-Control: no-store`. Status is split so a bad link
is not reported as an outage, and a provider outage is not reported as
an invalid/expired link:

- **400** `{"error":"invalid sign-in link"}` — malformed request: missing
  or empty `email` / `oobCode`, or invalid JSON. The provider is not
  called.
- **401** `{"error":"sign-in failed"}` — the link or typed address is
  unusable. Covers:
  - **malformed / invalid code:** Identity Toolkit `INVALID_OOB_CODE`
  - **expired code:** `EXPIRED_OOB_CODE`
  - **reused / already-used code:** `INVALID_OOB_CODE` (Firebase uses
    the same class after a successful redeem)
  - **mismatched email:** `INVALID_EMAIL` (typed address does not match
    the link)
  - `EMAIL_NOT_FOUND` and `USER_DISABLED` stay 401: those are
    account/credential states, not an Identity Toolkit outage, and the
    body stays generic so we do not enumerate addresses. Disposable
    domains are 401 without calling the provider.
- **503** `{"error":"sign-in is unavailable"}` — `fetch` throws
  (network, timeout), HTTP 5xx, HTTP 429, an unclassified provider
  4xx, missing Firebase config (`AuthConfigError`), or any other
  unexpected error. Callers should retry later; they should not treat
  this as "that link is bad." The complete form shows “Sign-in is
  temporarily unavailable. Please try again in a moment.” on 503, not
  “Request a new link.”

Both 401 and 503 emit `auth_email_link_complete_failed` with `status`
and a sanitized `reason` (error class only).

### Cache and Vary (flag off vs flag on)

**Flag off** (today’s public cache): entity, document, and topic HTML
keep the existing archival policy. Middleware defaults those routes to
`private, no-store`; the page overwrites a complete 200 with
`public, s-maxage=3600, stale-while-revalidate=86400`. Document JSON
stays `public, s-maxage=3600, stale-while-revalidate=3600`. There is
no HTML publisher / `Vary: Accept` loopback.

**Flag on:** document HTML and JSON, OCR, and gated search/compare/graph
200s are `private, no-store` with `Vary: Cookie`. Redirects and 401s
use `no-store`. Middleware still stamps `private, no-store` on that
`next()` response; Next’s renderer may replace `Vary` with
`rsc, next-router-*` and drop `Cookie`. **Known caveat:** those two
shapes therefore omit `Cookie` from `Vary`. They stay uncacheable
(`private, no-store`) and are not publicly cached.

### Integration test (mocked session, not production)

`lib/__tests__/login-next-start-gate.test.ts` (also `npm run test:login-gate`)
builds if needed and starts `next start` with
`node --import ./scripts/login-test-hooks.mjs`. That hook mocks
`firebase-admin` so one test cookie verifies. Production `next start` /
Cloud Run never pass `--import`, and there is no env-var session
backdoor. The test proves signed-in full document access, logged-out
preview + OCR 401, and a forged access header staying on preview.

## Env vars (not set yet; separate GO)

| Name | Purpose |
|---|---|
| `JFK_LOGIN_GATE_ENABLED` | Exact `"true"` enables login pages and `/api/auth/*`. Anything else is off. |
| `JFK_FIREBASE_PROJECT_ID` | Firebase / Identity Platform project id. Falls back to `GOOGLE_CLOUD_PROJECT`, `GCLOUD_PROJECT`, then `JFK_BQ_PROJECT`. Intended project: `jfk-vault`. |
| `JFK_FIREBASE_WEB_API_KEY` | Firebase **web** API key used only on the server for Identity Toolkit REST (`accounts:sendOobCode`, `signInWithEmailLink`, `signInWithIdp`). Not a secret in the Firebase sense, but keep it in env rather than source. |
| `JFK_GOOGLE_OAUTH_CLIENT_ID` | Google OAuth 2.0 Web client id. |
| `JFK_GOOGLE_OAUTH_CLIENT_SECRET` | Google OAuth 2.0 Web client secret (Secret Manager later). |
| `SITE_URL` | Public origin for auth redirects. Defaults to `https://researchjfk.ai`. Cloud Run `*.run.app` hosts are ignored. |

The Admin SDK uses Application Default Credentials on Cloud Run. Do **not**
download or check in a service-account JSON key. Creating session cookies
may need the runtime SA to sign JWTs (`iam.serviceAccounts.signBlob` on
itself). Verify that in a dry run before relying on it.

## Console steps (not done; separate GO)

1. Enable `identitytoolkit.googleapis.com` in `jfk-vault`. Optionally add Firebase.
2. Enable Email/Password with **email link** sign-in, and the Google provider.
   Add authorized domain `researchjfk.ai`.
3. Set the email action handler URL to
   `https://researchjfk.ai/login/complete` so `oobCode` lands on our
   origin (otherwise Firebase's `__/auth/action` interstitial is used).
4. Register OAuth redirect URI
   `https://researchjfk.ai/api/auth/google/callback`.
5. Add the env vars above to Cloud Run **without** flipping the flag, smoke
   `/api/auth/me` and a test sign-in, then a later GO sets
   `JFK_LOGIN_GATE_ENABLED=true`. Keep rollback: unset/off.

Do not change Cloud Armor, IAM, Dockerfile, `next.config.ts`, or deploy
workflows from this work. No CAPTCHA / App Check in v1.

## Local notes

`npm run dev:mock` does not enable login. The flag stays off unless you set
it. Session cookies use the `__Host-` prefix (Secure + Path=/). Chrome
treats `http://localhost` as a trustworthy origin for Secure cookies; other
browsers may need HTTPS.

Auth `continueUrl` and Google `redirect_uri` use `SITE_URL` (or
`NEXT_PUBLIC_SITE_URL`) when set and not a Cloud Run host; otherwise
`https://researchjfk.ai`. They never take the request `Host` header.
Local Google/email-link redirects need `SITE_URL=http://localhost:3000`.

`next` query/body values are capped at 512 characters. Session cookies are
verified with Firebase's revocation check (`verifySessionCookie(cookie, true)`),
once per App Router request via React `cache()`. Deleting an Auth user treats
`auth/user-not-found` as success and always clears the session and email-link
prefill cookies. Preview excerpts slice on Unicode code points (`Array.from`)
so a 400-character cut cannot split a UTF-16 surrogate pair.

`firebase-admin@13.5.0` is pinned for Node 20. `npm audit` reports moderate
`uuid` findings via google-gax/gaxios; npm's fix is a breaking Admin SDK
downgrade, so they are accepted. There are no `@firebase/util` or
`@firebase/database-types` overrides.
