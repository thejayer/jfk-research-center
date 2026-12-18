"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { invalidateLoginGateStatusCache } from "@/lib/login-gate-status";

export function EmailLinkCompleteForm({
  email: initialEmail,
  oobCode,
  nextPath,
}: {
  email: string;
  oobCode: string;
  nextPath: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    const res = await fetch("/api/auth/email-link/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, oobCode, next: nextPath }),
    });
    setSubmitting(false);
    if (!res.ok) {
      if (res.status === 503) {
        setErr(
          "Sign-in is temporarily unavailable. Please try again in a moment.",
        );
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setErr(
        body.error === "invalid sign-in link"
          ? "This sign-in link is missing or expired."
          : "Sign-in did not complete. Request a new link.",
      );
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { next?: string };
    invalidateLoginGateStatusCache();
    router.replace(typeof body.next === "string" ? body.next : nextPath);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <label
        htmlFor="complete-email"
        style={{ display: "block", fontSize: 13, marginBottom: 6 }}
      >
        Email that requested this link
      </label>
      <input
        id="complete-email"
        type="email"
        autoComplete="email"
        autoFocus={!initialEmail}
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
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
      <button
        type="submit"
        disabled={submitting || !email.trim() || !oobCode}
        style={{
          marginTop: 16,
          padding: "10px 16px",
          border: "1px solid var(--border-strong)",
          borderRadius: 6,
          background: "var(--fg, var(--text))",
          color: "var(--bg)",
          fontSize: 14,
          cursor: submitting ? "wait" : "pointer",
          opacity: !email.trim() || !oobCode ? 0.6 : 1,
        }}
      >
        {submitting ? "…" : "Finish signing in"}
      </button>
    </form>
  );
}
