import { preflight } from "@/lib/api-v1";
import {
  PUBLIC_API_DOCS,
  buildCurlExample,
  formatMiddlewareThrottle,
  formatRateWindow,
} from "@/lib/public-api-docs";
import { authPublicOrigin } from "@/lib/public-site-url";

export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export async function GET() {
  const origin = authPublicOrigin();
  return new Response(renderHtml(origin), {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}

function renderHtml(origin: string): string {
  const rows = PUBLIC_API_DOCS.map((doc) => {
    const isAnonymous = doc.policy.currentAccess === "anonymous";
    const rate = isAnonymous
      ? formatRateWindow(doc.policy.anonymousLimit)
      : formatRateWindow(doc.policy.keyedLimit);
    const mwRate = doc.middlewareThrottle
      ? formatMiddlewareThrottle(doc.middlewareThrottle)
      : null;
    const badgeClass = isAnonymous
      ? "badge badge-anon"
      : doc.policy.costClass === "vertex"
        ? "badge badge-vertex"
        : "badge badge-key";
    const accessLabel = isAnonymous ? "Anonymous" : "Key required";
    const curl = buildCurlExample(origin, doc);
    return `
    <article class="endpoint">
      <header>
        <span class="method">${esc(doc.method)}</span>
        <code class="path">${esc(doc.relativePath)}</code>
        <span class="${badgeClass}">${esc(accessLabel)}</span>
        <span class="badge badge-muted">${esc(doc.policy.costClass)}</span>
        <span class="badge badge-muted">${esc(rate)}</span>
        ${mwRate ? `<span class="badge badge-vertex">${esc(`IP burst: ${mwRate}`)}</span>` : ""}
      </header>
      <p class="summary"><strong>${esc(doc.summary)}</strong> — ${esc(doc.description)}</p>
      <p class="meta">Response: <code>${esc(doc.responseShape)}</code>${doc.policy.killSwitch ? ` · Kill switch: <code>${esc(doc.policy.killSwitch)}</code>` : ""}${doc.middlewareThrottle ? ` · Middleware: ${esc(`${mwRate} ${doc.middlewareThrottle.scopeNote}`)} (JSON 403/429 with CORS headers; keyed requests skip UA block)` : ""}</p>
      ${
        doc.params.length > 0
          ? `<dl>${doc.params
              .map((p) => {
                const tags: string[] = [p.location, p.type];
                if (p.required) tags.push("required");
                if (p.repeatable) tags.push("repeatable");
                return `<dt><code>${esc(p.name)}</code> <span class="param-meta">${esc(tags.join(" · "))}</span></dt><dd>${esc(p.note)}</dd>`;
              })
              .join("")}</dl>`
          : ""
      }
      <div class="example">
        <div class="example-label">curl</div>
        <pre class="example-url"><code>${esc(curl)}</code></pre>
        ${
          isAnonymous
            ? `<a class="example-link" href="${esc(origin)}/api/v1/openapi.json" target="_blank" rel="noopener noreferrer">Open JSON →</a>`
            : ""
        }
      </div>
    </article>
  `;
  }).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>JFK Research Center — API v1</title>
  <style>
    :root {
      --bg: #f7f6f1;
      --surface: #fffefa;
      --surface-2: #eeefeb;
      --text: #172938;
      --text-muted: #535f68;
      --border: rgba(33, 30, 26, 0.14);
      --border-strong: rgba(33, 30, 26, 0.24);
      --accent: #80372f;
      --link: #124f73;
      --warn: #8a5a1c;
      --radius: 8px;
      --font-serif: "Source Serif 4", Georgia, serif;
      --font-sans: "Inter", system-ui, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #101c26;
        --surface: #172631;
        --surface-2: #203440;
        --text: #ece6dd;
        --text-muted: #bbc4ca;
        --border: rgba(241, 236, 229, 0.14);
        --border-strong: rgba(241, 236, 229, 0.26);
        --accent: #c68b84;
        --link: #8cb1d1;
        --warn: #d4a05e;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: var(--font-sans);
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      padding: 40px 20px 80px;
    }
    h1 {
      font-family: var(--font-serif);
      font-size: clamp(1.9rem, 1.5rem + 1vw, 2.4rem);
      letter-spacing: 0;
      margin: 6px 0 8px;
    }
    .eyebrow {
      font-size: 0.72rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--text-muted);
    }
    .lede {
      max-width: 68ch;
      color: var(--text);
      margin: 12px 0 24px;
    }
    .links {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 32px;
    }
    .links a {
      display: inline-block;
      padding: 7px 14px;
      border: 1px solid var(--border-strong);
      border-radius: 999px;
      color: var(--text);
      text-decoration: none;
      font-size: 0.88rem;
      background: var(--surface);
    }
    .links a:hover {
      border-color: var(--link);
      color: var(--link);
    }
    .endpoint {
      padding: 22px 0;
      border-top: 1px solid var(--border);
    }
    .endpoint header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .method {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 4px;
      background: var(--surface-2);
      border: 1px solid var(--border-strong);
      color: var(--text);
    }
    .badge {
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid transparent;
    }
    .badge-key {
      color: var(--accent);
      background: color-mix(in srgb, var(--accent) 8%, transparent);
      border-color: color-mix(in srgb, var(--accent) 36%, transparent);
    }
    .badge-anon {
      color: var(--link);
      background: color-mix(in srgb, var(--link) 8%, transparent);
      border-color: color-mix(in srgb, var(--link) 36%, transparent);
    }
    .badge-vertex {
      color: var(--warn);
      background: color-mix(in srgb, var(--warn) 10%, transparent);
      border-color: color-mix(in srgb, var(--warn) 40%, transparent);
    }
    .badge-muted {
      color: var(--text-muted);
      background: color-mix(in srgb, var(--text-muted) 10%, transparent);
      border-color: var(--border-strong);
    }
    .path {
      font-family: var(--font-mono);
      font-size: 0.98rem;
      font-weight: 600;
      color: var(--text);
      overflow-wrap: anywhere;
    }
    .summary { margin: 4px 0 8px; max-width: 72ch; }
    .meta { margin: 0 0 12px; font-size: 0.86rem; color: var(--text-muted); }
    code {
      font-family: var(--font-mono);
      font-size: 0.88em;
    }
    dl {
      display: grid;
      grid-template-columns: minmax(140px, max-content) minmax(0, 1fr);
      column-gap: 16px;
      row-gap: 6px;
      margin: 8px 0 14px;
      font-size: 0.88rem;
    }
    @media (max-width: 600px) {
      dl { grid-template-columns: minmax(0, 1fr); row-gap: 2px; }
      dd { margin-bottom: 8px; }
    }
    dt { color: var(--text); }
    .param-meta { font-size: 0.72rem; color: var(--text-muted); }
    dd { margin: 0; color: var(--text-muted); }
    .example {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      font-size: 0.84rem;
    }
    .example-label {
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--text-muted);
    }
    .example-url {
      margin: 0;
      font-family: var(--font-mono);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      flex: 1 1 240px;
      min-width: 0;
    }
    .example-link {
      color: var(--link);
      text-decoration: none;
      font-weight: 600;
      white-space: nowrap;
    }
    .example-link:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="eyebrow">JFK Research Center</div>
    <h1>API v1</h1>
    <p class="lede">
      Read-only HTTP endpoints served from <code>${esc(origin)}/api/v1</code>.
      Warehouse and Vertex endpoints return JSON and require an API key via
      <code>Authorization: Bearer &lt;key&gt;</code> or
      <code>X-JFKRC-API-Key</code>. CORS stays open on route handlers and
      preflight <code>OPTIONS</code> requests so browser clients can send those
      headers. Upstream middleware also applies per-IP burst limits and
      unkeyed blocked-UA checks on <code>/api/v1/documents*</code> and
      <code>/api/v1/search/semantic</code>, returning JSON
      <code>403</code>/<code>429</code> with CORS headers; requests carrying an
      API key header skip the middleware UA block.
      <code>GET /api/v1/openapi.json</code> stays anonymous so the contract is
      readable without a key.
    </p>
    <div class="links">
      <a href="${esc(origin)}/docs/api">Full documentation</a>
      <a href="${esc(origin)}/docs/ai-agents">AI agents guide</a>
      <a href="${esc(origin)}/api/v1/openapi.json">OpenAPI spec (JSON)</a>
      <a href="${esc(origin)}/">Back to site</a>
    </div>
    ${rows}
  </div>
</body>
</html>`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
