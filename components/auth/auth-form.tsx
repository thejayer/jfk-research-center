"use client";

import Link from "next/link";
import { useState } from "react";
import { invalidateLoginGateStatusCache } from "@/lib/login-gate-status";

const ERROR_COPY: Record<string, string> = {
  google: "Google sign-in did not complete. Try again or use an email link.",
  email: "That sign-in link is invalid or expired. Request a new one.",
  session: "Sign-in did not complete. Try again.",
};

export function AuthForm({
  mode,
  nextPath,
  errorCode,
}: {
  mode: "login" | "signup";
  nextPath: string;
  errorCode?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState<string | null>(
    errorCode && ERROR_COPY[errorCode] ? ERROR_COPY[errorCode] : null,
  );

  const googleHref =
    nextPath === "/"
      ? "/api/auth/google"
      : `/api/auth/google?next=${encodeURIComponent(nextPath)}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setStatus("sending");
    const res = await fetch("/api/auth/email-link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, next: nextPath }),
    });
    if (!res.ok) {
      setStatus("idle");
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setErr(body.error === "invalid email" ? "Enter a valid email address." : "Sign-in is unavailable right now.");
      return;
    }
    setStatus("sent");
  }

  return (
    <div>
      <a
        href={googleHref}
        onClick={() => invalidateLoginGateStatusCache()}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          padding: "10px 16px",
          border: "1px solid var(--border-strong)",
          borderRadius: 6,
          background: "var(--surface)",
          color: "var(--fg, var(--text))",
          fontSize: 14,
          textDecoration: "none",
        }}
      >
        Continue with Google
      </a>
      <p
        style={{
          textAlign: "center",
          color: "var(--muted, var(--text-muted))",
          fontSize: 13,
          margin: "20px 0 16px",
        }}
      >
        or use a sign-in link
      </p>
      <form onSubmit={onSubmit}>
        <label
          htmlFor="auth-email"
          style={{ display: "block", fontSize: 13, marginBottom: 6 }}
        >
          Email
        </label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          style={{
            width: "100%",
            padding: "10px 12px",
            border: "1px solid var(--border)",
            borderRadius: 6,
            fontSize: 14,
            background: "var(--bg)",
            color: "var(--fg, var(--text))",
          }}
        />
        {err && (
          <p
            role="alert"
            style={{
              color: "var(--danger, #c33)",
              fontSize: 13,
              marginTop: 12,
            }}
          >
            {err}
          </p>
        )}
        {status === "sent" && (
          <p
            role="status"
            style={{
              color: "var(--text)",
              fontSize: 13,
              marginTop: 12,
              lineHeight: 1.5,
            }}
          >
            If that address can receive mail, a sign-in link is on its way.
            The link expires after a short time.
          </p>
        )}
        <button
          type="submit"
          disabled={status === "sending" || !email.trim()}
          style={{
            marginTop: 16,
            padding: "10px 16px",
            border: "1px solid var(--border-strong)",
            borderRadius: 6,
            background: "var(--fg, var(--text))",
            color: "var(--bg)",
            fontSize: 14,
            cursor: status === "sending" ? "wait" : "pointer",
            opacity: !email.trim() ? 0.6 : 1,
          }}
        >
          {status === "sending"
            ? "Sending…"
            : mode === "signup"
              ? "Send sign-up link"
              : "Send sign-in link"}
        </button>
      </form>
      <p
        style={{
          fontSize: 13,
          marginTop: 16,
          lineHeight: 1.5,
          color: "var(--muted, var(--text-muted))",
        }}
      >
        By continuing you agree to the{" "}
        <Link prefetch={false} href="/privacy">Privacy notice</Link> and{" "}
        <Link prefetch={false} href="/terms">Terms of use</Link>.
      </p>
      <p style={{ fontSize: 13, marginTop: 24, color: "var(--muted, var(--text-muted))" }}>
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link prefetch={false} href={loginHref(nextPath)}>Sign in</Link>
          </>
        ) : (
          <>
            Need an account?{" "}
            <Link prefetch={false} href={signupHref(nextPath)}>Create a free account</Link>
          </>
        )}
      </p>
    </div>
  );
}

function loginHref(nextPath: string): string {
  return nextPath === "/" ? "/login" : `/login?next=${encodeURIComponent(nextPath)}`;
}

function signupHref(nextPath: string): string {
  return nextPath === "/"
    ? "/signup"
    : `/signup?next=${encodeURIComponent(nextPath)}`;
}
