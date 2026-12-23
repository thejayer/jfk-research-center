import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import {
  publicApiDefaultAnonymousLimit,
  publicApiDefaultKeyedLimit,
  publicApiSemanticKeyedLimit,
} from "@/lib/public-api-access";
import {
  PUBLIC_API_AUTH_HEADERS,
  PUBLIC_API_DOCS,
  PUBLIC_API_STATUS_CODES,
  buildCurlExample,
  formatMiddlewareThrottle,
  formatRateWindow,
} from "@/lib/public-api-docs";
import { authPublicOrigin } from "@/lib/public-site-url";
import { publicPageMetadata } from "@/lib/seo";
import styles from "../docs.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/docs/api",
  title: "Public API v1",
  description:
    "Authentication, endpoints, filter parameters, rate limits, caching, and error semantics for the read-only JFK Research Center HTTP API v1.",
});

const SECTIONS = [
  {
    href: "#authentication",
    label: "Authentication",
    detail: "API key headers, CORS, and OpenAPI discovery.",
  },
  {
    href: "#rate-limits",
    label: "Rate limits & kill switches",
    detail: "Starting windows, caching, and operational guards.",
  },
  {
    href: "#endpoints",
    label: "Endpoints",
    detail: "All 9 read-only routes with parameters and curl examples.",
  },
  {
    href: "#errors",
    label: "Status codes & errors",
    detail: "HTTP semantics and JSON error envelope.",
  },
  {
    href: "#citations",
    label: "Citation format",
    detail: "Canonical record and OCR chunk URLs.",
  },
] as const;

export default function ApiDocsPage() {
  const origin = authPublicOrigin();
  const baseUrl = `${origin}/api/v1`;

  return (
    <div className={`container ${styles.page}`}>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Documentation", href: "/docs" },
          { label: "Public API v1" },
        ]}
        className={styles.breadcrumb}
      />

      <header className={`${styles.hero} ${styles.heroWithAside}`}>
        <div className={styles.heroCopy}>
          <div className={`eyebrow ${styles.heroEyebrow}`}>Documentation</div>
          <h1 className={styles.heroTitle}>Public API v1</h1>
          <div className={`muted ${styles.heroLead}`}>
            <p>
              Read-only HTTP JSON endpoints over the curated JFK Assassination
              Records collection. Warehouse and Vertex endpoints require an API
              key; <code>GET /api/v1/openapi.json</code> stays readable without
              one.
            </p>
          </div>
          <div className={styles.inlineLinks}>
            <a href="/api/v1/openapi.json">OpenAPI 3.1 JSON</a>
            <a href="/api/docs">Standalone HTML reference</a>
            <Link prefetch={false} href="/docs/ai-agents">
              AI agents guide
            </Link>
          </div>
        </div>

        <nav aria-label="API documentation sections" className={styles.panel}>
          <div className={`eyebrow ${styles.panelEyebrow}`}>On this page</div>
          <div className={styles.navList}>
            {SECTIONS.map((item) => (
              <a key={item.href} href={item.href} className={styles.navLink}>
                <span className={styles.navLinkBody}>
                  <span className={styles.navLabel}>{item.label}</span>
                  <span className={`muted ${styles.navDetail}`}>
                    {item.detail}
                  </span>
                </span>
                <ArrowRightIcon />
              </a>
            ))}
          </div>
        </nav>
      </header>

      <div className={styles.proseColumn}>
        <section id="authentication" className={styles.section}>
          <h2 className={styles.sectionHeading}>Authentication &amp; base URL</h2>
          <div className={styles.sectionBody}>
            <p>
              All v1 endpoints are served from <code>{baseUrl}</code>.
              Route-handler responses set permissive CORS (
              <code>Access-Control-Allow-Origin: *</code> for{" "}
              <code>GET, OPTIONS</code>) so authorized browser clients can send
              API key headers, but permissive CORS is{" "}
              <strong>not anonymous access</strong>. Note that upstream
              middleware <code>403</code>/<code>429</code> rejections on{" "}
              <code>/api/v1/documents</code>,{" "}
              <code>/api/v1/documents/{`{naid}`}</code>, and{" "}
              <code>/api/v1/search/semantic</code> return plain text without{" "}
              <code>Access-Control-Allow-Origin</code>.
            </p>
            <div className={styles.kvTable}>
              {PUBLIC_API_AUTH_HEADERS.map((item) => (
                <div key={item.header} className={styles.kvRow}>
                  <div className={styles.kvKey}>
                    <code>{item.format}</code>
                  </div>
                  <div className={styles.kvValue}>
                    <strong>{item.preference}:</strong> {item.note}
                  </div>
                </div>
              ))}
            </div>
            <p>
              Start by fetching the anonymous OpenAPI contract without a key,
              then pass your researcher key via environment variable for data
              requests:
            </p>
            <pre className={styles.codeBlock}>
              <code>{`# Anonymous contract discovery\ncurl -sS "${baseUrl}/openapi.json" | head -c 400\n\n# Authenticated document search\ncurl -sS -H "Authorization: Bearer $JFKRC_API_KEY" \\\n  "${baseUrl}/documents?q=mexico+city&limit=5"`}</code>
            </pre>
          </div>
        </section>

        <section id="rate-limits" className={styles.section}>
          <h2 className={styles.sectionHeading}>
            Rate limits, caching &amp; kill switches
          </h2>
          <div className={styles.sectionBody}>
            <p>
              Two in-memory limiting layers protect the public API. Treat these
              windows as conservative starting points rather than contractual
              quotas:
            </p>
            <div className={styles.kvTable}>
              <div className={styles.kvRow}>
                <div className={styles.kvKey}>Route-level: OpenAPI</div>
                <div className={styles.kvValue}>
                  {formatRateWindow(publicApiDefaultAnonymousLimit)} per IP on{" "}
                  <code>GET /api/v1/openapi.json</code> (separate anonymous map
                  so OpenAPI traffic cannot evict keyed buckets). Cached
                  publicly for 3600s (
                  <code>s-maxage=3600, stale-while-revalidate=18000</code>).
                </div>
              </div>
              <div className={styles.kvRow}>
                <div className={styles.kvKey}>Route-level: warehouse</div>
                <div className={styles.kvValue}>
                  {formatRateWindow(publicApiDefaultKeyedLimit)} per key per
                  endpoint (separate keyed map). Responses return{" "}
                  <code>Cache-Control: private, no-store</code> and{" "}
                  <code>Vary: Authorization, X-JFKRC-API-Key</code>.
                </div>
              </div>
              <div className={styles.kvRow}>
                <div className={styles.kvKey}>Route-level: semantic</div>
                <div className={styles.kvValue}>
                  {formatRateWindow(publicApiSemanticKeyedLimit)} per key on{" "}
                  <code>GET /api/v1/search/semantic</code>. Uses Vertex AI{" "}
                  <code>text-embedding-005</code> per query and returns{" "}
                  <code>503</code> when disabled.
                </div>
              </div>
              <div className={styles.kvRow}>
                <div className={styles.kvKey}>Middleware burst &amp; UA gate</div>
                <div className={styles.kvValue}>
                  Runs ahead of API key auth in a shared in-memory bucket map on{" "}
                  <code>/api/v1/documents</code>,{" "}
                  <code>/api/v1/documents/{`{naid}`}</code> (shared{" "}
                  <code>20 req / min</code> per IP across both), and{" "}
                  <code>/api/v1/search/semantic</code> (<code>10 req / min</code>{" "}
                  per IP), even across multiple keys behind the same IP. Blocked
                  crawler or legacy-mobile User-Agents receive <code>403</code>{" "}
                  even with a valid key. Middleware <code>403</code>/
                  <code>429</code> bodies are plain text without CORS headers (
                  <code>429</code> still sends <code>Retry-After</code> and{" "}
                  <code>X-RateLimit-*</code>).{" "}
                  <code>/api/v1/openapi.json</code>,{" "}
                  <code>/api/v1/entities*</code>, <code>/api/v1/topics*</code>,
                  and <code>/api/v1/timeline</code> are exempt from middleware
                  cost throttles.
                </div>
              </div>
              <div className={styles.kvRow}>
                <div className={styles.kvKey}>Kill switches</div>
                <div className={styles.kvValue}>
                  <code>JFK_API_DISABLE_DOCUMENT_SEARCH=1</code> disables{" "}
                  <code>/api/v1/documents</code>;{" "}
                  <code>JFK_API_DISABLE_SEMANTIC_SEARCH=1</code> disables{" "}
                  <code>/api/v1/search/semantic</code>. Both fail closed with{" "}
                  <code>503</code>.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="endpoints" className={styles.section}>
          <h2 className={styles.sectionHeading}>Endpoints</h2>
          <div className={styles.endpointList}>
            {PUBLIC_API_DOCS.map((doc) => {
              const isAnonymous = doc.policy.currentAccess === "anonymous";
              const isVertex = doc.policy.costClass === "vertex";
              const rateWindow = isAnonymous
                ? formatRateWindow(doc.policy.anonymousLimit)
                : formatRateWindow(doc.policy.keyedLimit);
              const mwWindow = doc.middlewareThrottle
                ? formatMiddlewareThrottle(doc.middlewareThrottle)
                : null;

              return (
                <article
                  key={doc.id}
                  id={`endpoint-${doc.id}`}
                  className={styles.endpointCard}
                >
                  <div className={styles.endpointHeader}>
                    <h3 className={styles.endpointTitle}>
                      <span className={`${styles.badge} ${styles.badgeMethod}`}>
                        {doc.method}
                      </span>
                      <span>{doc.path}</span>
                    </h3>
                  </div>

                  <div className={styles.endpointBadges}>
                    <span
                      className={`${styles.badge} ${isAnonymous ? styles.badgeAnonymous : styles.badgeKeyRequired}`}
                    >
                      {isAnonymous ? "Anonymous" : "Key required"}
                    </span>
                    <span
                      className={`${styles.badge} ${isVertex ? styles.badgeVertex : styles.badgeNeutral}`}
                    >
                      {doc.policy.costClass}
                    </span>
                    <span className={`${styles.badge} ${styles.badgeNeutral}`}>
                      {rateWindow}
                    </span>
                    {mwWindow && (
                      <span
                        className={`${styles.badge} ${styles.badgeVertex}`}
                      >
                        IP burst: {mwWindow}
                      </span>
                    )}
                    {doc.policy.killSwitch && (
                      <span
                        className={`${styles.badge} ${styles.badgeVertex}`}
                      >
                        Kill switch
                      </span>
                    )}
                  </div>

                  <p className={styles.endpointSummary}>{doc.summary}</p>
                  <p className={styles.endpointDesc}>{doc.description}</p>
                  <p className={styles.endpointMeta}>
                    <strong>Response:</strong> {doc.responseShape}
                    {doc.middlewareThrottle && mwWindow ? (
                      <>
                        {" · "}
                        <strong>Middleware:</strong> {mwWindow}{" "}
                        {doc.middlewareThrottle.scopeNote} (plain-text 403/429
                        without CORS headers)
                      </>
                    ) : null}
                    {doc.policy.killSwitch ? (
                      <>
                        {" · "}
                        <strong>Switch:</strong>{" "}
                        <code>{doc.policy.killSwitch}</code>
                      </>
                    ) : null}
                  </p>

                  {doc.params.length > 0 && (
                    <dl className={styles.paramList}>
                      {doc.params.map((param) => (
                        <FragmentParam key={`${doc.id}-${param.location}-${param.name}`} param={param} />
                      ))}
                    </dl>
                  )}

                  <pre className={styles.codeBlock}>
                    <code>{buildCurlExample(origin, doc)}</code>
                  </pre>

                  {isAnonymous && (
                    <div className={styles.endpointTry}>
                      <a
                        href="/api/v1/openapi.json"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open OpenAPI JSON
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section id="errors" className={styles.section}>
          <h2 className={styles.sectionHeading}>Status codes &amp; errors</h2>
          <div className={styles.sectionBody}>
            <p>
              Route-handler errors return JSON in the shape{" "}
              <code>{`{ "error": "<message>" }`}</code> with{" "}
              <code>Cache-Control: no-store</code>. Upstream middleware{" "}
              <code>403</code>/<code>429</code> rejections on{" "}
              <code>/api/v1/documents*</code> and{" "}
              <code>/api/v1/search/semantic</code> return plain text without
              CORS headers, so inspect <code>Content-Type</code> before parsing
              JSON. Stop retrying automatically on <code>401</code>,{" "}
              <code>403</code>, <code>429</code>, or <code>503</code>; honor{" "}
              <code>Retry-After</code> on <code>429</code>.
            </p>
            <div className={styles.kvTable}>
              {PUBLIC_API_STATUS_CODES.map((status) => (
                <div key={status.code} className={styles.kvRow}>
                  <div className={styles.kvKey}>
                    <code className="num">{status.code}</code> {status.label}
                  </div>
                  <div className={styles.kvValue}>{status.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="citations" className={styles.section}>
          <h2 className={styles.sectionHeading}>Citation format</h2>
          <div className={styles.sectionBody}>
            <p>
              Preserve each record&apos;s title, NAID or canonical record ID,
              and canonical URL when presenting API results:
            </p>
            <ul>
              <li>
                Record page: <code>{origin}/document/{`<id>`}</code>
              </li>
              <li>
                OCR chunk deep link:{" "}
                <code>
                  {origin}/document/{`<id>`}?chunk={`<chunkOrder>`}#chunk-
                  {`<chunkOrder>`}
                </code>
              </li>
            </ul>
            <p>
              Review the{" "}
              <Link prefetch={false} href="/about/editorial-policy">
                editorial policy
              </Link>{" "}
              and{" "}
              <Link prefetch={false} href="/docs/ai-agents">
                AI agents guide
              </Link>{" "}
              before feeding records into automated workflows.
            </p>
          </div>
        </section>

        <div className={styles.backLinkWrap}>
          <Link prefetch={false} href="/docs" className={styles.backLink}>
            <ArrowLeftIcon />
            Back to Documentation
          </Link>
        </div>
      </div>
    </div>
  );
}

function FragmentParam({
  param,
}: {
  param: (typeof PUBLIC_API_DOCS)[number]["params"][number];
}) {
  const tags: string[] = [param.location, param.type];
  if (param.required) tags.push("required");
  if (param.repeatable) tags.push("repeatable");
  return (
    <>
      <dt className={styles.paramTerm}>
        {param.name}
        <span className={styles.paramMeta}>{tags.join(" · ")}</span>
      </dt>
      <dd className={styles.paramDef}>{param.note}</dd>
    </>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M3 8h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m8.75 4.25 3.75 3.75-3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M13 8H4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M7.25 4.25 3.5 8l3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
