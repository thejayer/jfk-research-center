"use client";

import { useLinkStatus } from "next/link";
import styles from "./search-workspace.module.css";

/**
 * Displays a subtle inline pending status while an un-prefetched search result
 * link is navigating to a dynamic document route.
 */
export function LinkPendingIndicator() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className={styles.linkPending} aria-live="polite">
      {" "}
      Opening…
    </span>
  );
}
