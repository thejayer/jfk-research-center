import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  PUBLIC_HTML_CACHE_CONTROL,
  publicHtmlCacheControl,
} from "../html-cache-control";
import { middleware } from "../../middleware";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function htmlRequest(pathname: string): NextRequest {
  return new NextRequest(`https://example.test${pathname}`, {
    headers: { "user-agent": BROWSER_UA },
  });
}

describe("public HTML cache-control", () => {
  it("uses a one-hour shared max-age and a one-day stale-while-revalidate", () => {
    expect(PUBLIC_HTML_CACHE_CONTROL).toBe(
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
    expect(publicHtmlCacheControl("/entity/oswald")).toBe(
      PUBLIC_HTML_CACHE_CONTROL,
    );
    expect(publicHtmlCacheControl("/document/124-10190-10075")).toBe(
      PUBLIC_HTML_CACHE_CONTROL,
    );
  });

  it("does not mark personalized or auth responses as publicly cacheable", () => {
    expect(publicHtmlCacheControl("/api/entity/oswald")).toBeNull();
    expect(publicHtmlCacheControl("/api/document/124-10190-10075")).toBeNull();
    expect(publicHtmlCacheControl("/admin")).toBeNull();
    expect(publicHtmlCacheControl("/admin/cost-console")).toBeNull();
    expect(publicHtmlCacheControl("/search")).toBeNull();
  });
});

describe("entity and document HTML routes", () => {
  const entityPage = readFileSync(
    path.join(process.cwd(), "app/entity/[slug]/page.tsx"),
    "utf8",
  );
  const documentPage = readFileSync(
    path.join(process.cwd(), "app/document/[id]/page.tsx"),
    "utf8",
  );

  it.each([
    ["entity", entityPage],
    ["document", documentPage],
  ])("%s HTML no longer opts into no-cache force-dynamic", (_label, source) => {
    expect(source).toContain("export const revalidate = 3600");
    expect(source).not.toMatch(/export const dynamic = ["']force-dynamic["']/);
    expect(source).not.toMatch(/["']no-cache["']/);
    expect(source).not.toMatch(/["']no-store["']/);
  });
});

describe("middleware Cache-Control on public HTML", () => {
  it("advertises a shared cache on entity and document HTML", async () => {
    const entity = await middleware(htmlRequest("/entity/oswald"));
    const document = await middleware(
      htmlRequest("/document/124-10190-10075"),
    );
    expect(entity.headers.get("cache-control")).toBe(PUBLIC_HTML_CACHE_CONTROL);
    expect(document.headers.get("cache-control")).toBe(
      PUBLIC_HTML_CACHE_CONTROL,
    );
  });

  it("does not attach the HTML cache header to JSON or blocked responses", async () => {
    const api = await middleware(htmlRequest("/api/entity/oswald"));
    expect(api.headers.get("cache-control")).toBeNull();

    const blocked = await middleware(
      new NextRequest("https://example.test/document/124-10190-10075", {
        headers: { "user-agent": "GPTBot/1.0" },
      }),
    );
    expect(blocked.status).toBe(403);
    expect(blocked.headers.get("cache-control")).toBe("no-store");
  });
});
