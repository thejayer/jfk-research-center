/**
 * Same-origin flag probe for statically prerendered chrome (header Sign in,
 * footer legal links). 404 while the login gate is off. No Firebase.
 *
 * The HTTP endpoint stays `Cache-Control: no-store`. The browser may
 * remember the last result in sessionStorage for ~10 minutes so a full
 * document load does not turn every CDN-cached page into an origin hit.
 * Sign-in and sign-out clear that cache.
 */
export const LOGIN_GATE_STATUS_PATH = "/api/auth/status";
export const LOGIN_GATE_STATUS_CACHE_KEY = "jfk.loginGateStatus.v2";
export const LOGIN_GATE_STATUS_CACHE_TTL_MS = 10 * 60 * 1000;

export function loginGateStatusIsOn(res: {
  ok: boolean;
  status: number;
}): boolean {
  return res.ok && res.status === 200;
}

/**
 * Only a 200 (on) or 404 (off) is a cacheable probe result. 429, 5xx,
 * and network failures must not store `false` or Sign in stays hidden
 * for the TTL.
 */
export function loginGateStatusCacheDecision(res: {
  status: number;
}): boolean | null {
  if (res.status === 200) return true;
  if (res.status === 404) return false;
  return null;
}

type LoginGateStatusCache = {
  enabled: boolean;
  expiresAt: number;
};

function sessionStore(): Storage | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}

export function readLoginGateStatusCache(
  now: number = Date.now(),
): boolean | null {
  const store = sessionStore();
  if (!store) return null;
  try {
    const raw = store.getItem(LOGIN_GATE_STATUS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoginGateStatusCache;
    if (
      typeof parsed.enabled !== "boolean" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }
    if (parsed.expiresAt <= now) return null;
    return parsed.enabled;
  } catch {
    return null;
  }
}

export function writeLoginGateStatusCache(
  enabled: boolean,
  now: number = Date.now(),
): void {
  const store = sessionStore();
  if (!store) return;
  try {
    const payload: LoginGateStatusCache = {
      enabled,
      expiresAt: now + LOGIN_GATE_STATUS_CACHE_TTL_MS,
    };
    store.setItem(LOGIN_GATE_STATUS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Private mode / quota: skip the cache; the next load probes again.
  }
}

export function invalidateLoginGateStatusCache(): void {
  const store = sessionStore();
  if (!store) return;
  try {
    store.removeItem(LOGIN_GATE_STATUS_CACHE_KEY);
  } catch {
    // ignore
  }
}
