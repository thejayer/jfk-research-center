"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  LOGIN_GATE_STATUS_PATH,
  invalidateLoginGateStatusCache,
  loginGateStatusCacheDecision,
  readLoginGateStatusCache,
  writeLoginGateStatusCache,
} from "@/lib/login-gate-status";

const LoginGateRuntimeContext = createContext(false);

/**
 * Lets statically prerendered chrome learn a runtime flag flip.
 *
 * When the server already knows the gate is on, this does not fetch
 * (dynamic pages). When the server baked the flag off (static pages, or
 * a true off), it probes `/api/auth/status` unless sessionStorage already
 * has a result younger than 10 minutes. That endpoint 404s while off and
 * stays `no-store`; the browser cache is only a hint. Sign-in and
 * sign-out call `invalidateLoginGateStatusCache`. The probe is
 * same-origin only (`connect-src 'self'`).
 */
export function LoginGateRuntimeProvider({
  serverEnabled,
  children,
}: {
  serverEnabled: boolean;
  children: ReactNode;
}) {
  const [enabled, setEnabled] = useState(serverEnabled);

  useEffect(() => {
    if (serverEnabled) return;
    const cached = readLoginGateStatusCache();
    if (cached === true) {
      setEnabled(true);
      return;
    }
    if (cached === false) return;
    const ctrl = new AbortController();
    fetch(LOGIN_GATE_STATUS_PATH, {
      cache: "no-store",
      credentials: "same-origin",
      signal: ctrl.signal,
    })
      .then((res) => {
        const decision = loginGateStatusCacheDecision(res);
        if (decision === null) return;
        writeLoginGateStatusCache(decision);
        if (decision) setEnabled(true);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [serverEnabled]);

  return (
    <LoginGateRuntimeContext.Provider value={enabled}>
      {children}
    </LoginGateRuntimeContext.Provider>
  );
}

export function useLoginGateRuntime(): boolean {
  return useContext(LoginGateRuntimeContext);
}
