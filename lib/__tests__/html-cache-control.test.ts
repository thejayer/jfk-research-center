import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  PRIVATE_NO_STORE_CACHE_CONTROL,
  PUBLIC_HTML_CACHE_CONTROL,
  decideDocumentHtmlCache,
  decideEntityHtmlCache,
  decideTopicHtmlCache,
  htmlCacheControlForPage,
  middlewareHtmlCacheControl,
  publicHtmlCacheControl,
} from "../html-cache-control";
import { MOCK_DEGRADED_ENTITY_SLUG } from "../mock-data";
import { middleware } from "../../middleware";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function htmlRequest(pathname: string): NextRequest {
  return new NextRequest(`https://example.test${pathname}`, {
    headers: { "user-agent": BROWSER_UA },
  });
}

const completeEntity = {
  topicCountsUnavailable: false,
  mentionExcerptsFellBack: false,
};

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
    expect(publicHtmlCacheControl("/topic/warren-commission")).toBe(
      PUBLIC_HTML_CACHE_CONTROL,
    );
  });

  it("does not mark personalized or auth responses as publicly cacheable", () => {
    expect(publicHtmlCacheControl("/api/entity/oswald")).toBeNull();
    expect(publicHtmlCacheControl("/api/document/124-10190-10075")).toBeNull();
    expect(publicHtmlCacheControl("/admin")).toBeNull();
    expect(publicHtmlCacheControl("/admin/cost-console")).toBeNull();
    expect(publicHtmlCacheControl("/search")).toBeNull();
    expect(middlewareHtmlCacheControl("/api/entity/oswald")).toBeNull();
  });
});

describe("HTML page Cache-Control after the outcome is known", () => {
  it("advertises a shared cache only for a complete 200 render", () => {
    expect(htmlCacheControlForPage("complete")).toBe(PUBLIC_HTML_CACHE_CONTROL);
    expect(
      decideEntityHtmlCache({
        fetchStatus: "fulfilled",
        entity: completeEntity,
      }),
    ).toEqual({
      action: "render",
      kind: "complete",
      cacheControl: PUBLIC_HTML_CACHE_CONTROL,
    });
    expect(
      decideDocumentHtmlCache({
        fetchStatus: "fulfilled",
        document: { id: "124-10190-10075" },
      }),
    ).toEqual({
      action: "render",
      kind: "complete",
      cacheControl: PUBLIC_HTML_CACHE_CONTROL,
    });
    expect(
      decideDocumentHtmlCache({
        fetchStatus: "fulfilled",
        document: { document: { ocrBodyUnavailable: true } },
      }),
    ).toEqual({
      action: "render",
      kind: "degraded",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideEntityHtmlCache({
        fetchStatus: "fulfilled",
        entity: { ...completeEntity, detailsUnavailable: true },
      }),
    ).toEqual({
      action: "render",
      kind: "degraded",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideTopicHtmlCache({
        fetchStatus: "fulfilled",
        topic: { slug: "warren-commission" },
      }),
    ).toEqual({
      action: "render",
      kind: "complete",
      cacheControl: PUBLIC_HTML_CACHE_CONTROL,
    });
  });

  it("keeps 404 HTML private, no-store", () => {
    expect(htmlCacheControlForPage("not-found")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(
      decideEntityHtmlCache({ fetchStatus: "fulfilled", entity: null }),
    ).toEqual({
      action: "not-found",
      kind: "not-found",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideDocumentHtmlCache({ fetchStatus: "fulfilled", document: null }),
    ).toEqual({
      action: "not-found",
      kind: "not-found",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideTopicHtmlCache({ fetchStatus: "fulfilled", topic: null }),
    ).toEqual({
      action: "not-found",
      kind: "not-found",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
  });

  it("keeps 5xx HTML private, no-store", () => {
    expect(htmlCacheControlForPage("error")).toBe(PRIVATE_NO_STORE_CACHE_CONTROL);
    expect(
      decideEntityHtmlCache({ fetchStatus: "rejected", entity: null }),
    ).toEqual({
      action: "error",
      kind: "error",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideDocumentHtmlCache({ fetchStatus: "rejected", document: null }),
    ).toEqual({
      action: "error",
      kind: "error",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
    expect(
      decideTopicHtmlCache({ fetchStatus: "rejected", topic: null }),
    ).toEqual({
      action: "error",
      kind: "error",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
  });

  it("keeps degraded entity HTML private, no-store when sql/52 is missing", () => {
    expect(htmlCacheControlForPage("degraded")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(
      decideEntityHtmlCache({
        fetchStatus: "fulfilled",
        entity: {
          topicCountsUnavailable: true,
          mentionExcerptsFellBack: false,
        },
      }),
    ).toEqual({
      action: "render",
      kind: "degraded",
      cacheControl: PRIVATE_NO_STORE_CACHE_CONTROL,
    });
  });

  it("keeps degraded entity HTML private, no-store when excerpts fell back", () => {
    expect(
      decideEntityHtmlCache({
        fetchStatus: "fulfilled",
        entity: {
          topicCountsUnavailable: false,
          mentionExcerptsFellBack: true,
        },
      }).kind,
    ).toBe("degraded");
  });
});

describe("bundle boundaries for HTML cache-control", () => {
  it("keeps the middleware helper free of Node built-ins and next/headers", () => {
    const helper = readFileSync(
      path.join(process.cwd(), "lib/html-cache-control.ts"),
      "utf8",
    );
    const middlewareSource = readFileSync(
      path.join(process.cwd(), "middleware.ts"),
      "utf8",
    );
    const apply = readFileSync(
      path.join(process.cwd(), "lib/html-cache-control-apply.ts"),
      "utf8",
    );
    const response = readFileSync(
      path.join(process.cwd(), "lib/html-cache-control-response.ts"),
      "utf8",
    );
    const instrumentation = readFileSync(
      path.join(process.cwd(), "instrumentation.ts"),
      "utf8",
    );
    expect(helper).not.toMatch(/from ["']node:http["']/);
    expect(helper).not.toMatch(/from ["']http["']/);
    expect(helper).not.toMatch(/from ["']next\/headers["']/);
    expect(helper).not.toContain("rememberHtmlCacheControl");
    expect(helper).not.toContain("pendingHtmlCacheControl");
    expect(middlewareSource).toContain('from "@/lib/html-cache-control"');
    expect(middlewareSource).toContain('"/document/:path*"');
    expect(middlewareSource).toContain('"/entity/:path*"');
    expect(middlewareSource).toContain('"/topic/:path*"');
    expect(middlewareSource).not.toContain("html-cache-control-apply");
    expect(middlewareSource).not.toContain("html-cache-control-response");
    expect(middlewareSource).not.toContain("html-cache-control-node-patch");
    expect(apply).toContain("html-cache-control-response");
    expect(apply).not.toContain("html-cache-control-node-patch");
    expect(response).toContain("AsyncLocalStorage");
    expect(response).toContain("AsyncResource");
    expect(response).toContain("globalThis");
    expect(response).toContain("__jfkHtmlCacheControl");
    expect(response).toContain("setHtmlResponseStatus");
    expect(apply).toContain("applyHtmlNotFoundResponse");
    expect(apply).toContain("unstable_noStore");
    expect(response).not.toContain("ServerResponse.prototype");
    expect(instrumentation).not.toMatch(/from ["']node:http["']/);
    expect(instrumentation).not.toMatch(/from ["']http["']/);
    expect(instrumentation).toContain('NEXT_RUNTIME === "nodejs"');
    expect(instrumentation).toContain("html-cache-control-response");
    const nodejsBranch = instrumentation.slice(
      instrumentation.indexOf('NEXT_RUNTIME === "nodejs"'),
    );
    expect(nodejsBranch).toContain("html-cache-control-response");
    expect(
      existsSync(path.join(process.cwd(), "lib/html-cache-control-node-patch.ts")),
    ).toBe(false);
  });
});

describe("entity, document, and topic HTML routes", () => {
  const entityPage = readFileSync(
    path.join(process.cwd(), "app/entity/[slug]/page.tsx"),
    "utf8",
  );
  const documentPage = readFileSync(
    path.join(process.cwd(), "app/document/[id]/page.tsx"),
    "utf8",
  );
  const topicPage = readFileSync(
    path.join(process.cwd(), "app/topic/[slug]/page.tsx"),
    "utf8",
  );

  it.each([
    ["entity", entityPage],
    ["document", documentPage],
    ["topic", topicPage],
  ])("%s HTML applies Cache-Control only after the outcome is known", (
    _label,
    source,
  ) => {
    expect(source).toContain("export const revalidate = 3600");
    expect(source).not.toMatch(/export const dynamic = ["']force-dynamic["']/);
    expect(source).toContain('from "@/lib/html-cache-control-apply"');
    expect(source).toContain("applyHtmlPageCacheControl");
    expect(source).not.toMatch(/["']no-cache["']/);
    expect(source).toContain("No loading.tsx");
  });

  it("entity HTML treats a rejected fetch as 5xx and a missing slug as 404", () => {
    expect(entityPage).toContain('applyHtmlPageCacheControl("error")');
    expect(entityPage).toContain("decideEntityHtmlCache");
    expect(entityPage).toContain("applyHtmlNotFoundResponse");
    expect(entityPage).toContain("ArchiveNotFound");
    expect(entityPage).toContain("notFound()");
  });

  it("document HTML throws on a rejected fetch instead of caching it as 404", () => {
    expect(documentPage).toContain("decideDocumentHtmlCache");
    expect(documentPage).toContain("throw documentResult.reason");
    expect(documentPage).toContain("applyHtmlNotFoundResponse");
    expect(documentPage).toContain("ArchiveNotFound");
    expect(documentPage).toContain("notFound()");
  });

  it("topic HTML treats a rejected fetch as 5xx and a missing slug as 404", () => {
    expect(topicPage).toContain('applyHtmlPageCacheControl("error")');
    expect(topicPage).toContain("decideTopicHtmlCache");
    expect(topicPage).toContain("applyHtmlNotFoundResponse");
    expect(topicPage).toContain("ArchiveNotFound");
    expect(topicPage).toContain("notFound()");
  });

  it("does not stream a loading shell above the 404 / cache decision", () => {
    expect(
      existsSync(path.join(process.cwd(), "app/entity/[slug]/loading.tsx")),
    ).toBe(false);
    expect(
      existsSync(path.join(process.cwd(), "app/document/[id]/loading.tsx")),
    ).toBe(false);
    expect(
      existsSync(path.join(process.cwd(), "app/topic/[slug]/loading.tsx")),
    ).toBe(false);
  });
});

describe("middleware Cache-Control on public HTML", () => {
  it("defaults entity, document, and topic HTML to no-store before the status is known", async () => {
    const entity = await middleware(htmlRequest("/entity/oswald"));
    const document = await middleware(
      htmlRequest("/document/124-10190-10075"),
    );
    const topic = await middleware(htmlRequest("/topic/warren-commission"));
    expect(entity.headers.get("cache-control")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(document.headers.get("cache-control")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(topic.headers.get("cache-control")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(middlewareHtmlCacheControl("/entity/oswald")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
    );
    expect(middlewareHtmlCacheControl("/topic/cia")).toBe(
      PRIVATE_NO_STORE_CACHE_CONTROL,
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

describe("mock degraded entity fixture", () => {
  it("is not listed as a catalog entity", () => {
    expect(MOCK_DEGRADED_ENTITY_SLUG).toBe("degraded-sql52");
    const mockData = readFileSync(
      path.join(process.cwd(), "lib/mock-data.ts"),
      "utf8",
    );
    expect(mockData).toContain("topicCountsUnavailable: true");
    expect(mockData).toContain("MOCK_DEGRADED_ENTITY_SLUG");
  });
});
