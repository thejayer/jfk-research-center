"use client";

import Link from "next/link";
import { useLoginGateRuntime } from "./login-gate-runtime";

export function LegalFooterLinks({
  serverEnabled = false,
}: {
  serverEnabled?: boolean;
} = {}) {
  const runtimeEnabled = useLoginGateRuntime();
  if (!serverEnabled && !runtimeEnabled) return null;
  return (
    <>
      {" "}
      <Link prefetch={false} href="/privacy" style={{ color: "inherit" }}>
        Privacy
      </Link>
      {" · "}
      <Link prefetch={false} href="/terms" style={{ color: "inherit" }}>
        Terms
      </Link>
    </>
  );
}
