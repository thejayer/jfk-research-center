import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

describe("header accessible names", () => {
  it("keeps the brand visible words in the accessible name", () => {
    const header = read("components/layout/site-header.tsx");
    expect(header).toContain("JFK Research Center");
    expect(header).toContain("Independent archive");
    expect(header).toContain("sr-only");
    expect(header).toContain("home");
    expect(header).not.toMatch(/aria-label=["']JFK Research Center home["']/);
  });

  it("keeps Research tray in the trigger name and omits aria-controls until the dialog exists", () => {
    const tray = read("components/research/research-tray.tsx");
    expect(tray).toContain('aria-label={`Research tray, ${savedItemLabel}`}');
    expect(tray).toContain("<span>Research tray </span>");
    expect(tray).toContain('aria-controls={open ? "research-tray-dialog" : undefined}');
    expect(tray).not.toMatch(/aria-controls="research-tray-dialog"/);
  });

  it("does not override homepage route-card names with a short aria-label", () => {
    const home = read("app/page.tsx");
    expect(home).not.toMatch(/aria-label=\{`\$\{route\.action\}: \$\{route\.title\}`\}/);
    expect(home).toContain("styles.routeCard");
  });

  it("does not use truncated Open … labels on media tiles", () => {
    const card = read("components/media/media-asset-card.tsx");
    expect(card).not.toMatch(/aria-label=\{`Open \$\{asset\.title\}`\}/);
    expect(card).toContain("sr-only");
    expect(card).toContain("{asset.title}");
  });
});

describe("landmarks and heading order", () => {
  it("wraps the masthead in a named region and site header in a sticky banner landmark", () => {
    const shell = read("components/layout/shell.tsx");
    expect(shell).toMatch(
      /<div role="region" aria-label="Collection masthead">[\s\S]*<MastheadStrip \/>[\s\S]*<\/div>/,
    );
    expect(shell).toMatch(
      /<header[^>]*position:\s*"sticky"[^>]*>[\s\S]*<SiteHeader[\s\S]*<\/header>/,
    );
    const header = read("components/layout/site-header.tsx");
    expect(header).not.toMatch(/<header className=\{styles\.header\}/);
    expect(header).toContain("<div className={styles.header}");
  });

  it("uses h2 for search result titles under the results h1", () => {
    const card = read("components/search/search-result-card.tsx");
    expect(card).toContain("<h2");
    expect(card).toContain("styles.resultCardTitle");
    expect(card).not.toMatch(/<h3[\s\S]*resultCardTitle/);
    const search = read("app/search/page.tsx");
    expect(search).toContain("<h1 className={styles.resultTitle}>");
  });

  it("gives aria-labelled search wrappers a group role", () => {
    const search = read("app/search/page.tsx");
    expect(search).toContain('role="group" aria-label="Suggested searches"');
    const card = read("components/search/search-result-card.tsx");
    expect(card).toContain('role="group"');
    expect(card).toContain('aria-label="Why this result matched"');
  });
});
