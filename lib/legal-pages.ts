import type { Metadata } from "next";
import { isLoginGateEnabled } from "./login-flag";
import { notFoundMetadata, publicPageMetadata } from "./seo";

/**
 * Draft, pending approval.
 *
 * Austin approves the text before JFK_LOGIN_GATE_ENABLED is flipped on.
 */
export const LEGAL_DRAFT_NOTICE = "Draft, pending approval";

export const LOGIN_LEGAL_SHELL_STYLE = {
  maxWidth: 720,
  margin: "48px auto 96px",
  padding: "0 20px",
} as const;

export function legalPageMetadata(
  pathname: "/privacy" | "/terms",
  title: string,
  description: string,
): Metadata {
  if (!isLoginGateEnabled()) {
    return notFoundMetadata();
  }
  return publicPageMetadata({ path: pathname, title, description });
}
