import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SITEMAP_STATIC_PATHS } from "../sitemap-catalog";

const ROOT = process.cwd();

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === ".next" ||
      entry.name === "legacy"
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe("login client isolation and CSP", () => {
  it("does not import firebase-admin or Google identity origins from client modules", () => {
    const files = walk(ROOT);
    const clientFiles = files.filter((file) => {
      const src = readFileSync(file, "utf8");
      return /^["']use client["'];?/m.test(src);
    });
    expect(clientFiles.length).toBeGreaterThan(5);
    for (const file of clientFiles) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/firebase-admin/);
      expect(src, file).not.toMatch(/identitytoolkit\.googleapis\.com/);
      expect(src, file).not.toMatch(/securetoken\.googleapis\.com/);
    }
  });

  it("keeps SiteHeader Sign in behind displaySignIn so flag-off SSR matches today", () => {
    const header = readFileSync(
      path.join(ROOT, "components/layout/site-header.tsx"),
      "utf8",
    );
    const shell = readFileSync(
      path.join(ROOT, "components/layout/shell.tsx"),
      "utf8",
    );
    const runtime = readFileSync(
      path.join(ROOT, "components/layout/login-gate-runtime.tsx"),
      "utf8",
    );
    const footer = readFileSync(
      path.join(ROOT, "components/layout/site-footer.tsx"),
      "utf8",
    );
    expect(header).toMatch(/displaySignIn &&/);
    expect(header).toContain("useLoginGateRuntime");
    expect(shell).toContain("isLoginGateEnabled");
    expect(shell).toContain("<SiteHeader />");
    expect(shell).toContain("<SiteHeader showSignIn />");
    expect(shell).toContain("LoginGateRuntimeProvider");
    expect(runtime).toContain("LOGIN_GATE_STATUS_PATH");
    expect(runtime).toContain('credentials: "same-origin"');
    expect(runtime).toContain("if (serverEnabled) return");
    expect(runtime).toContain("readLoginGateStatusCache");
    expect(runtime).toContain("writeLoginGateStatusCache");
    expect(runtime).toContain("invalidateLoginGateStatusCache");
    expect(footer).toContain("LegalFooterLinks");
    expect(footer).toContain("showLegalLinks");
  });

  it("does not list login pages in the editorial sitemap", () => {
    expect(SITEMAP_STATIC_PATHS).not.toContain("/login");
    expect(SITEMAP_STATIC_PATHS).not.toContain("/signup");
    expect(SITEMAP_STATIC_PATHS).not.toContain("/login/complete");
    expect(SITEMAP_STATIC_PATHS).not.toContain("/account");
    expect(SITEMAP_STATIC_PATHS).not.toContain("/privacy");
    expect(SITEMAP_STATIC_PATHS).not.toContain("/terms");
  });

  it("does not import firebase-admin from middleware or login-gate source", () => {
    const middlewareSrc = readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
    const gateSrc = readFileSync(path.join(ROOT, "lib/login-gate.ts"), "utf8");
    const accessSrc = readFileSync(path.join(ROOT, "lib/login-access.ts"), "utf8");
    expect(middlewareSrc).not.toMatch(/firebase-admin/);
    expect(gateSrc).not.toMatch(/firebase-admin/);
    expect(gateSrc).not.toMatch(/user-session/);
    expect(accessSrc).not.toMatch(/firebase-admin/);
    expect(accessSrc).toContain("readUserSession");
    expect(accessSrc).toContain("stripLoginAccessRequestHeaders");
    const documentPage = readFileSync(
      path.join(ROOT, "app/document/[id]/page.tsx"),
      "utf8",
    );
    const documentApi = readFileSync(
      path.join(ROOT, "app/api/document/[id]/route.ts"),
      "utf8",
    );
    const ocrApi = readFileSync(
      path.join(ROOT, "app/api/document/[id]/ocr/route.ts"),
      "utf8",
    );
    expect(documentPage).toContain("readLoginDocumentAccess");
    expect(documentApi).toContain("readLoginDocumentAccess");
    expect(ocrApi).toContain("readLoginDocumentAccess");
    expect(accessSrc).not.toContain("randomUUID");
    expect(accessSrc).not.toContain("login-test");
    expect(middlewareSrc).not.toContain("login-test");
    expect(middlewareSrc).toContain("readUserSession");
    expect(middlewareSrc).toContain("stripLoginAccessRequestHeaders");
    expect(middlewareSrc).toContain("login-gate");
  });

  it("does not add Identity Toolkit origins to next.config.ts", () => {
    const src = readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
    expect(src).not.toMatch(/identitytoolkit\.googleapis\.com/);
    expect(src).not.toMatch(/securetoken\.googleapis\.com/);
    expect(src).not.toMatch(/firebase-admin/);
  });
});
