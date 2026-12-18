"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACCOUNT_DELETE_CONFIRM } from "@/lib/account-delete";
import { invalidateLoginGateStatusCache } from "@/lib/login-gate-status";

export function AccountPanel({ email }: { email: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"logout" | "delete" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function onLogout() {
    setErr(null);
    setBusy("logout");
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
    setBusy(null);
    if (!res.ok) {
      setErr("Sign out did not complete. Try again.");
      return;
    }
    invalidateLoginGateStatusCache();
    router.replace("/");
    router.refresh();
  }

  async function onDelete() {
    setErr(null);
    setBusy("delete");
    const res = await fetch("/api/auth/account", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: ACCOUNT_DELETE_CONFIRM }),
    });
    setBusy(null);
    if (res.status === 403) {
      setErr("Sign in again to delete this account.");
      router.replace("/login?next=/account");
      return;
    }
    if (res.status === 401) {
      router.replace("/login?next=/account");
      return;
    }
    if (!res.ok) {
      setErr("The account could not be deleted. Try again.");
      return;
    }
    invalidateLoginGateStatusCache();
    router.replace("/");
    router.refresh();
  }

  return (
    <div>
      <p style={{ fontSize: 14, marginBottom: 24, lineHeight: 1.5 }}>
        Signed in as{" "}
        <strong>{email || "an account without a stored email"}</strong>.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <button
          type="button"
          onClick={onLogout}
          disabled={busy !== null}
          style={buttonStyle}
        >
          {busy === "logout" ? "Signing out…" : "Sign out"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(true);
            setErr(null);
          }}
          disabled={busy !== null}
          style={{ ...buttonStyle, color: "var(--danger, #c33)" }}
        >
          Delete account
        </button>
      </div>
      {confirming && (
        <div
          style={{
            marginTop: 24,
            padding: 16,
            border: "1px solid var(--border)",
            borderRadius: 6,
          }}
        >
          <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 12 }}>
            This permanently deletes the Firebase Auth user for this email and
            clears the session cookie. Saved searches and research history stay
            in this browser until you clear site data. Type{" "}
            <strong>DELETE</strong> to confirm.
          </p>
          <label
            htmlFor="account-delete-confirm"
            style={{ display: "block", fontSize: 13, marginBottom: 6 }}
          >
            Confirmation
          </label>
          <input
            id="account-delete-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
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
          <button
            type="button"
            onClick={onDelete}
            disabled={
              busy !== null || confirmText.trim().toUpperCase() !== "DELETE"
            }
            style={{ ...buttonStyle, marginTop: 12 }}
          >
            {busy === "delete" ? "Deleting…" : "Delete account now"}
          </button>
        </div>
      )}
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
    </div>
  );
}

const buttonStyle = {
  padding: "10px 16px",
  border: "1px solid var(--border-strong)",
  borderRadius: 6,
  background: "var(--surface)",
  color: "var(--fg, var(--text))",
  fontSize: 14,
  cursor: "pointer",
} as const;
