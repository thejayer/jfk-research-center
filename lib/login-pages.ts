import type { Metadata } from "next";
import { isLoginGateEnabled } from "./login-flag";
import { notFoundMetadata } from "./seo";
import { safeUserNextPath } from "./user-next-path";

export const LOGIN_PAGE_SHELL_STYLE = {
  maxWidth: 420,
  margin: "120px auto",
  padding: "0 20px",
} as const;

function firstString(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return null;
}

export function loginSearchValues(
  params: Record<string, string | string[] | undefined>,
): { next: string; email: string; oobCode: string; error: string | null; mode: string | null } {
  return {
    next: safeUserNextPath(firstString(params.next)),
    email: (firstString(params.email) ?? "").trim(),
    oobCode: (firstString(params.oobCode) ?? firstString(params.oobcode) ?? "").trim(),
    error: firstString(params.error),
    mode: firstString(params.mode),
  };
}

export function loginPageMetadata(title: string, description: string): Metadata {
  if (!isLoginGateEnabled()) {
    return notFoundMetadata();
  }
  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
      googleBot: {
        index: false,
        follow: false,
      },
    },
  };
}
