import { readCostRateLimitRule } from "./cost-controls";
import {
  findPublicApiEndpointPolicy,
  type PublicApiEndpointPolicy,
  type PublicApiRateWindow,
} from "./public-api-access";
import { DOCUMENT_TYPE_LABELS } from "./search-document-types";

export type PublicApiParamDoc = {
  name: string;
  location: "path" | "query";
  type: "string" | "integer";
  required?: boolean;
  repeatable?: boolean;
  note: string;
};

export type PublicApiMiddlewareThrottleDoc = {
  key: string;
  maxRequests: number;
  windowSeconds: number;
  scopeNote: string;
};

export type PublicApiEndpointDoc = {
  id: string;
  method: "GET";
  path: string;
  relativePath: string;
  summary: string;
  description: string;
  responseShape: string;
  params: readonly PublicApiParamDoc[];
  exampleQueryPath: string;
  policy: PublicApiEndpointPolicy;
  middlewareThrottle: PublicApiMiddlewareThrottleDoc | null;
};

export type PublicApiAuthHeaderDoc = {
  header: string;
  format: string;
  preference: string;
  note: string;
};

export type PublicApiStatusCodeDoc = {
  code: string;
  label: string;
  detail: string;
};

export const DOCUMENT_TYPE_BUCKETS: readonly string[] =
  Object.keys(DOCUMENT_TYPE_LABELS);

function requirePolicy(path: string): PublicApiEndpointPolicy {
  const policy = findPublicApiEndpointPolicy("GET", path);
  if (!policy) {
    throw new Error(`Missing public API policy for GET ${path}`);
  }
  return policy;
}

function defaultMiddlewareThrottle(
  samplePath: string,
  scopeNote: string,
): PublicApiMiddlewareThrottleDoc | null {
  const rule = readCostRateLimitRule(samplePath, {});
  if (!rule) return null;
  return {
    key: rule.key,
    maxRequests: rule.maxRequests,
    windowSeconds: Math.round(rule.windowMs / 1000),
    scopeNote,
  };
}

export const PUBLIC_API_AUTH_HEADERS: readonly PublicApiAuthHeaderDoc[] = [
  {
    header: "Authorization",
    format: "Authorization: Bearer <key>",
    preference: "Preferred",
    note: "Standard bearer header for server-side scripts and HTTP clients.",
  },
  {
    header: "X-JFKRC-API-Key",
    format: "X-JFKRC-API-Key: <key>",
    preference: "Alternative",
    note: "Script-friendly header when a client cannot set Authorization.",
  },
];

export const PUBLIC_API_STATUS_CODES: readonly PublicApiStatusCodeDoc[] = [
  {
    code: "200",
    label: "OK",
    detail:
      "JSON response. Keyed routes emit Cache-Control: private, no-store and Vary: Authorization, X-JFKRC-API-Key; /api/v1/openapi.json emits public, s-maxage=3600, stale-while-revalidate=18000.",
  },
  {
    code: "400",
    label: "Bad Request",
    detail:
      "Missing required query parameter (for example, omitting q on /api/v1/search/semantic). Body: { \"error\": \"...\" }.",
  },
  {
    code: "401",
    label: "Unauthorized",
    detail:
      "Key required and none supplied. Body: { \"error\": \"api key required\" }.",
  },
  {
    code: "403",
    label: "Forbidden",
    detail:
      "Route handler: unrecognized, paused, or revoked API key returns JSON { \"error\": \"api key not allowed\" }. Upstream middleware (on unkeyed /api/v1/documents, /api/v1/documents/{naid}, and /api/v1/search/semantic requests): blocked crawler or legacy-mobile User-Agent returns JSON { \"error\": \"automated access disabled for cost control\" } with CORS headers. Requests carrying Authorization: Bearer or X-JFKRC-API-Key bypass the middleware UA block so API-key auth runs.",
  },
  {
    code: "404",
    label: "Not Found",
    detail:
      "Requested document NAID, entity slug, or topic slug is not present in the indexed subset. Body: { \"error\": \"<resource> not found\" }.",
  },
  {
    code: "429",
    label: "Too Many Requests",
    detail:
      "Route handler: per-key (or anonymous OpenAPI) window exceeded returns JSON { \"error\": \"rate limit exceeded\" } with Retry-After (seconds), X-RateLimit-* (X-RateLimit-Reset as ISO-8601 UTC), and CORS headers. Upstream middleware (on /api/v1/documents* and /api/v1/search/semantic): per-IP burst cap exceeded returns JSON { \"error\": \"too many requests for cost-controlled route\" } with Retry-After, X-RateLimit-*, and CORS headers.",
  },
  {
    code: "500",
    label: "Internal Server Error",
    detail:
      "Unexpected warehouse or Vertex AI failure on lookup, list, timeline, or semantic search endpoints. Body: { \"error\": \"...\" }.",
  },
  {
    code: "503",
    label: "Service Unavailable",
    detail:
      "Endpoint kill switch active (JFK_API_DISABLE_DOCUMENT_SEARCH or JFK_API_DISABLE_SEMANTIC_SEARCH) or document search failure. Body: { \"error\": \"...\" }.",
  },
];

export const PUBLIC_API_DOCS: readonly PublicApiEndpointDoc[] = [
  {
    id: "openapi",
    method: "GET",
    path: "/api/v1/openapi.json",
    relativePath: "/openapi.json",
    summary: "OpenAPI 3.1 contract",
    description:
      "Machine-readable specification describing endpoints, parameters, security schemes, and error responses. Readable anonymously so clients can inspect the API contract without a key; servers is pinned to the canonical site origin.",
    responseShape: "OpenAPI 3.1.0 JSON document",
    params: [],
    exampleQueryPath: "/openapi.json",
    policy: requirePolicy("/api/v1/openapi.json"),
    middlewareThrottle: defaultMiddlewareThrottle("/api/v1/openapi.json", ""),
  },
  {
    id: "documents",
    method: "GET",
    path: "/api/v1/documents",
    relativePath: "/documents",
    summary: "List / search documents",
    description:
      "Keyword search over titles, descriptions, and OCR chunks with repeatable filters and an inclusive event-date range. Queries starting with an uppercase document-type label (such as MEMORANDUM:, MEMO:, CABLE:, AIRGRAM:, AIRTEL:, TELETYPE:, or FBI REPORT:) match titles only with no description or OCR fallback.",
    responseShape: "SearchResponse (records + facet sidebar counts)",
    params: [
      {
        name: "q",
        location: "query",
        type: "string",
        note: "Full-text query across title, description, and OCR (or title-only for uppercase document-type prefixes).",
      },
      {
        name: "topic",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Topic slug filter (e.g. warren-commission, mexico-city).",
      },
      {
        name: "entity",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Entity slug/id filter (e.g. oswald, cia).",
      },
      {
        name: "agency",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Originating agency name (e.g. CIA, FBI).",
      },
      {
        name: "releaseSet",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Release batch filter (e.g. 2025, 2023, 2022, 2021, 2017-2018, primary-source).",
      },
      {
        name: "documentType",
        location: "query",
        type: "string",
        repeatable: true,
        note: `Normalized document-type bucket (${DOCUMENT_TYPE_BUCKETS.join(", ")}).`,
      },
      {
        name: "confidence",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Match confidence tier: high | medium | low.",
      },
      {
        name: "sort",
        location: "query",
        type: "string",
        note: "Sort order: relevance | oldest | newest (default relevance).",
      },
      {
        name: "yearFrom",
        location: "query",
        type: "integer",
        note: "Inclusive start year (YYYY).",
      },
      {
        name: "yearTo",
        location: "query",
        type: "integer",
        note: "Inclusive end year (YYYY).",
      },
      {
        name: "limit",
        location: "query",
        type: "integer",
        note: "Maximum records returned: 1–200 (default 50).",
      },
    ],
    exampleQueryPath:
      "/documents?q=mexico+city&topic=mexico-city&yearFrom=1963&yearTo=1964&limit=10",
    policy: requirePolicy("/api/v1/documents"),
    middlewareThrottle: defaultMiddlewareThrottle(
      "/api/v1/documents",
      "shared per IP across /api/v1/documents and /api/v1/documents/{naid}",
    ),
  },
  {
    id: "document-by-naid",
    method: "GET",
    path: "/api/v1/documents/{naid}",
    relativePath: "/documents/{naid}",
    summary: "Fetch a single document",
    description:
      "Retrieves archival metadata, OCR excerpt/first page, release history, related entities, and related records for a single NARA record identifier (NAID) or canonical document id.",
    responseShape: "DocumentResponse",
    params: [
      {
        name: "naid",
        location: "path",
        type: "string",
        required: true,
        note: "NARA record identifier or canonical document id (e.g. 104-10535-10001).",
      },
    ],
    exampleQueryPath: "/documents/104-10535-10001",
    policy: requirePolicy("/api/v1/documents/{naid}"),
    middlewareThrottle: defaultMiddlewareThrottle(
      "/api/v1/documents/104-10535-10001",
      "shared per IP across /api/v1/documents and /api/v1/documents/{naid}",
    ),
  },
  {
    id: "entities",
    method: "GET",
    path: "/api/v1/entities",
    relativePath: "/entities",
    summary: "List curated entities",
    description:
      "Returns the curated catalog of people, organizations, locations, and concepts with summary metadata and mention counts.",
    responseShape: "{ entities: EntityCard[] }",
    params: [],
    exampleQueryPath: "/entities",
    policy: requirePolicy("/api/v1/entities"),
    middlewareThrottle: defaultMiddlewareThrottle("/api/v1/entities", ""),
  },
  {
    id: "entity-by-id",
    method: "GET",
    path: "/api/v1/entities/{id}",
    relativePath: "/entities/{id}",
    summary: "Fetch a single entity",
    description:
      "Returns Quick Facts, timeline events, related topics, top linked documents, and source references for one entity slug.",
    responseShape: "EntityResponse",
    params: [
      {
        name: "id",
        location: "path",
        type: "string",
        required: true,
        note: "Entity slug (e.g. oswald, warren-commission).",
      },
    ],
    exampleQueryPath: "/entities/oswald",
    policy: requirePolicy("/api/v1/entities/{id}"),
    middlewareThrottle: defaultMiddlewareThrottle("/api/v1/entities/oswald", ""),
  },
  {
    id: "topics",
    method: "GET",
    path: "/api/v1/topics",
    relativePath: "/topics",
    summary: "List curated topics",
    description:
      "Returns the curated topic catalog covering investigations, agencies, locations, and release waves.",
    responseShape: "{ topics: TopicCard[] }",
    params: [],
    exampleQueryPath: "/topics",
    policy: requirePolicy("/api/v1/topics"),
    middlewareThrottle: defaultMiddlewareThrottle("/api/v1/topics", ""),
  },
  {
    id: "topic-by-slug",
    method: "GET",
    path: "/api/v1/topics/{slug}",
    relativePath: "/topics/{slug}",
    summary: "Fetch a single topic",
    description:
      "Returns the topic dossier including pre-generated summary/article metadata (where available), related entities, and linked records.",
    responseShape: "TopicResponse",
    params: [
      {
        name: "slug",
        location: "path",
        type: "string",
        required: true,
        note: "Topic slug (e.g. warren-commission, mexico-city).",
      },
    ],
    exampleQueryPath: "/topics/warren-commission",
    policy: requirePolicy("/api/v1/topics/warren-commission"),
    middlewareThrottle: defaultMiddlewareThrottle(
      "/api/v1/topics/warren-commission",
      "",
    ),
  },
  {
    id: "timeline",
    method: "GET",
    path: "/api/v1/timeline",
    relativePath: "/timeline",
    summary: "Case-wide timeline events",
    description:
      "Returns curated chronological events filterable by inclusive ISO date bounds and event category. Pre-aggregated category and decade counts are always included alongside the filtered events.",
    responseShape:
      "{ events, countsByCategory, countsByDecade, applied: { from, to, categories } }",
    params: [
      {
        name: "from",
        location: "query",
        type: "string",
        note: "Inclusive start date in ISO format (YYYY-MM-DD).",
      },
      {
        name: "to",
        location: "query",
        type: "string",
        note: "Inclusive end date in ISO format (YYYY-MM-DD).",
      },
      {
        name: "category",
        location: "query",
        type: "string",
        repeatable: true,
        note: "Event category: biographical | operational | investigation | release | death.",
      },
    ],
    exampleQueryPath:
      "/timeline?from=1963-11-22&to=1963-11-25&category=investigation",
    policy: requirePolicy("/api/v1/timeline"),
    middlewareThrottle: defaultMiddlewareThrottle("/api/v1/timeline", ""),
  },
  {
    id: "semantic-search",
    method: "GET",
    path: "/api/v1/search/semantic",
    relativePath: "/search/semantic",
    summary: "Semantic vector search",
    description:
      "Embeds q at request time with Vertex AI text-embedding-005 (RETRIEVAL_QUERY) and runs cosine VECTOR_SEARCH over pre-embedded OCR chunks. Returns MentionExcerpt-shaped hits with similarity score in [0, 1]. Returns 503 when JFK_API_DISABLE_SEMANTIC_SEARCH=1.",
    responseShape: "SearchResponse (scored OCR chunks)",
    params: [
      {
        name: "q",
        location: "query",
        type: "string",
        required: true,
        note: "Natural-language search query.",
      },
      {
        name: "limit",
        location: "query",
        type: "integer",
        note: "Maximum chunks returned: 1–50 (default 20).",
      },
    ],
    exampleQueryPath:
      "/search/semantic?q=Oswald+Mexico+City+Cuban+consulate&limit=5",
    policy: requirePolicy("/api/v1/search/semantic"),
    middlewareThrottle: defaultMiddlewareThrottle(
      "/api/v1/search/semantic",
      "per IP on /api/v1/search/semantic",
    ),
  },
];

export function formatRateWindow(window: PublicApiRateWindow | null): string {
  if (!window) return "N/A";
  if (window.windowSeconds === 3600) {
    return `${window.requests} req / hour`;
  }
  if (window.windowSeconds === 60) {
    return `${window.requests} req / min`;
  }
  return `${window.requests} req / ${window.windowSeconds}s`;
}

export function formatMiddlewareThrottle(
  throttle: PublicApiMiddlewareThrottleDoc,
): string {
  return formatRateWindow({
    requests: throttle.maxRequests,
    windowSeconds: throttle.windowSeconds,
  });
}

export function buildCurlExample(
  origin: string,
  doc: PublicApiEndpointDoc,
): string {
  const url = `${origin}/api/v1${doc.exampleQueryPath}`;
  if (doc.policy.currentAccess === "anonymous") {
    return `curl -sS "${url}"`;
  }
  return `curl -sS -H "Authorization: Bearer $JFKRC_API_KEY" \\\n  "${url}"`;
}
