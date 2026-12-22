import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function collectTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (entry.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

function findLinksWithoutPrefetchFalse(source: string): number[] {
  const lines: number[] = [];
  let i = 0;
  while (i < source.length) {
    const match = /<Link(?=[\s>])/.exec(source.slice(i));
    if (!match) break;
    const start = i + match.index;
    let pos = start + 5;
    let brace = 0;
    let quote: string | null = null;
    while (pos < source.length) {
      const ch = source[pos];
      if (quote) {
        if (ch === "\\") {
          pos += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'" || ch === "`") {
          quote = ch;
        } else if (ch === "{") {
          brace += 1;
        } else if (ch === "}") {
          brace -= 1;
        } else if (ch === ">" && brace === 0) {
          break;
        }
      }
      pos += 1;
    }
    const tag = source.slice(start, pos + 1);
    if (!/\bprefetch\s*=\s*\{\s*false\s*\}/.test(tag)) {
      lines.push(source.slice(0, start).split("\n").length);
    }
    i = pos + 1;
  }
  return lines;
}

describe("Next.js Link auto-prefetch guard", () => {
  it("sets prefetch={false} on every <Link> in app/ and components/", () => {
    const files = [
      ...collectTsxFiles(path.join(ROOT, "app")),
      ...collectTsxFiles(path.join(ROOT, "components")),
    ];
    const violations: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const lines = findLinksWithoutPrefetchFalse(source);
      for (const line of lines) {
        violations.push(`${path.relative(ROOT, file)}:${line}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
