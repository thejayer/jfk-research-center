/**
 * Hand-maintained roadmap surfaced at /about/roadmap. Lists shipped,
 * in-progress, and planned surfaces so readers can see what is live today
 * versus actively expanding or deferred (such as /ask).
 *
 * Update this file when a new wave ships or a planned route lands.
 */

export type RoadmapStatus = "shipped" | "in_progress" | "planned";

export type RoadmapItem = {
  /** Path, external URL, or non-routable surface label the item describes. */
  surface: string;
  /** Optional safe destination link overriding the default shipped-path rule. */
  href?: string;
  /** Short human-readable label. */
  label: string;
  status: RoadmapStatus;
  /** Phase identifier from the gameplan (e.g. "Phase 5", "Hotfix cycle"). */
  phase: string;
  /** One-sentence description of what the item does or will do. */
  description: string;
  /** Optional GitHub issue/PR URL. */
  trackingUrl?: string;
};

/**
 * Resolve a safe public href for a roadmap item, or null when the row should
 * render as plain text. Prevents linking wildcard patterns (/api/v1/*),
 * dynamic route templates ([slug]), admin-gated pages (/admin/*), or
 * unbuilt planned surfaces.
 */
export function resolveRoadmapHref(item: RoadmapItem): string | null {
  if (item.status !== "shipped") return null;
  if (item.href) return item.href;
  if (!item.surface.startsWith("/")) return null;
  if (
    item.surface.includes("[") ||
    item.surface.includes("*") ||
    item.surface.startsWith("/admin")
  ) {
    return null;
  }
  return item.surface;
}

export const ROADMAP: RoadmapItem[] = [
  // ---- Phase 0–3: foundation, accuracy, and content surfaces (shipped) ----
  {
    surface: "/",
    label: "Home + scope banner",
    status: "shipped",
    phase: "Phase 0",
    description:
      "Curated landing page with the corpus scope disclosure and Featured Entities/Topics rails.",
  },
  {
    surface: "/search",
    label: "Search (document, mention, semantic)",
    status: "shipped",
    phase: "Phase 4 / 5-A",
    description:
      "Three-tab search across record metadata, OCR mention excerpts, and optional Vertex semantic vectors.",
  },
  {
    surface: "/entities",
    label: "Entities directory",
    status: "shipped",
    phase: "Phase 2-A",
    description:
      "Directory of curated people, agencies, locations, and organizations with free-text search, entity-type filtering, and fixed sorting by mention count.",
  },
  {
    surface: "/entity/[slug]",
    label: "Entity detail pages",
    status: "shipped",
    phase: "Phase 2-A",
    description:
      "Per-person/org pages with Quick Facts, timeline, related topics, top documents, and sources.",
  },
  {
    surface: "/topics",
    label: "Topics directory",
    status: "shipped",
    phase: "Phase 2-B",
    description:
      "Index of curated subject dossiers linking summaries, long-form articles, entities, and records.",
  },
  {
    surface: "/topic/[slug]",
    label: "Topic detail pages",
    status: "shipped",
    phase: "Phase 2-B",
    description:
      "Per-topic AI summary + long-form analysis with inline citations, related entities, and document grid.",
  },
  {
    surface: "/document/[id]",
    label: "Document detail pages",
    status: "shipped",
    phase: "Phase 1",
    description:
      "Per-record metadata, OCR reader, release history strip, per-chunk citation deep links, and document-scoped Query this record.",
  },
  {
    surface: "/timeline",
    label: "Case timeline",
    status: "shipped",
    phase: "Phase 3-F",
    description:
      "Interactive chronological case timeline with zoomable axis, 72 Hours in Dallas view, reading list, custom event comparison, and event detail pages.",
  },
  {
    surface: "/evidence",
    label: "Physical evidence catalog",
    status: "shipped",
    phase: "Phase 1-D",
    description:
      "Catalog of 33 ballistic, firearm, photographic, medical, and documentary items.",
  },
  {
    surface: "/open-questions",
    label: "Open Questions",
    status: "shipped",
    phase: "Phase 2-D",
    description:
      "Per-topic and global articles surfacing tensions in the corpus, generated via map-reduce.",
  },
  {
    surface: "/established-facts",
    label: "Established Facts",
    status: "shipped",
    phase: "Phase 2-C",
    description:
      "Symmetric counterweight to Open Questions: WC/HSCA/ARRB/Church-supported findings.",
  },
  {
    surface: "/tensions",
    label: "Tension map",
    status: "shipped",
    phase: "Phase 3",
    description:
      "Tension map indexing contradictions, evidentiary gaps, and active redactions across the record.",
  },
  {
    surface: "/glossary",
    label: "Glossary",
    status: "shipped",
    phase: "Phase 3",
    description:
      "Reference glossary of CIA cryptonyms, archival abbreviations, and record-series terminology.",
  },
  {
    surface: "/media",
    label: "Official media catalog",
    status: "shipped",
    phase: "Phase 3",
    description:
      "Curated catalog of official JFK Library photographs and historic archival media.",
  },
  {
    surface: "/releases",
    label: "Release history",
    status: "shipped",
    phase: "Phase 3-H",
    description:
      "Reverse-chron declassification milestones with per-release record counts.",
  },
  {
    surface: "/bibliography",
    label: "Bibliography",
    status: "shipped",
    phase: "Phase 3-I",
    description: "Allowlisted citations in Bluebook/Chicago/APA formats.",
  },
  {
    surface: "/graph",
    label: "Case link chart",
    status: "shipped",
    phase: "Phase 5-C",
    description:
      "Investigation-style board of entity-pair co-occurrence with labeled links, filters, and year-range controls.",
  },
  {
    surface: "/research-paths",
    label: "Research paths",
    status: "shipped",
    phase: "Research workflow",
    description:
      "Guided entry points organizing key dossiers, documents, and open questions by research theme.",
  },
  {
    surface: "/research/brief",
    label: "Research brief builder",
    status: "shipped",
    phase: "Research session follow-up",
    description:
      "Local-only workspace for turning saved tray items into ordered, source-linked Markdown or plain-text briefs.",
  },
  {
    surface: "/api/v1/*",
    href: "/api/docs",
    label: "Public API v1",
    status: "shipped",
    phase: "Phase 5-E",
    description:
      "Read-only public API for documents, entities, topics, timeline, and semantic search. Warehouse and Vertex routes require an API key; OpenAPI stays anonymous.",
  },

  // ---- Trust, governance & interactive analysis ----
  {
    surface: "/about",
    label: "About hub, methodology, editorial policy & roadmap",
    status: "shipped",
    phase: "Trust & governance",
    description:
      "Governance hub documenting corpus scope, ingest pipeline, AI disclosure, neutrality posture, and public roadmap.",
  },
  {
    surface: "/corrections",
    label: "Corrections workflow (public form)",
    status: "shipped",
    phase: "Hotfix cycle",
    description:
      "Public form for flagging factual errors; submissions queue in BigQuery (corrections_submissions).",
  },
  {
    surface: "/admin/corrections",
    label: "Corrections admin triage view",
    status: "shipped",
    phase: "Hotfix cycle follow-up",
    description:
      "Admin-gated page for triaging corrections submissions. Gated on the HMAC session cookie shipped with /admin/redactions; status transitions (new → reviewing → resolved/rejected) plus triage notes save to corrections_submissions.",
  },
  {
    surface: "/dealey-plaza",
    label: "Dealey Plaza interactive map",
    status: "shipped",
    phase: "Hotfix cycle",
    description:
      "SVG schematic of 1963 Dealey Plaza with 20 witness positions plotted from sworn testimony; toggleable shot-origin filter, click-to-read side panel, and a neutrality disclaimer.",
  },
  {
    surface: "/dealey-plaza/trajectory",
    label: "Dealey Plaza trajectory sandbox",
    status: "shipped",
    phase: "Phase 5",
    description:
      "Interactive 3D and 2D sightline sandbox comparing Warren Commission, HSCA, and hypothesized alternative shooter positions against the 1964 FBI/Dallas survey.",
  },
  {
    surface: "API keys + rate limits",
    label: "Public API key + rate limit layer",
    status: "shipped",
    phase: "Phase 5-E follow-up",
    description:
      "API-key and rate-limit enforcement on warehouse and Vertex /api/v1 routes. OpenAPI remains anonymous; first-party /api/* site routes are unchanged.",
    trackingUrl: "https://github.com/thejayer/jfk-research-center/issues",
  },

  // ---- In progress ----
  {
    surface: "/docs",
    label: "Developer & AI agent documentation (/docs)",
    status: "in_progress",
    phase: "Phase 5-E follow-up",
    description:
      "Dedicated documentation hub covering Public API v1, citation rules, agent integration, and the plain-text /llms.txt agent instructions endpoint.",
    trackingUrl: "https://github.com/thejayer/jfk-research-center/issues",
  },
  {
    surface: "/compare",
    label: "Per-release redaction diff (/compare)",
    status: "in_progress",
    phase: "Phase 5-B",
    description:
      "Foundation view for comparing the same NAID/RIF across releases (currently mock-fixture only; live warehouse diffs remain gated on per-release OCR and source PDF provenance).",
    trackingUrl: "https://github.com/thejayer/jfk-research-center/issues",
  },

  // ---- Planned ----
  {
    surface: "/ask",
    label: "Grounded research chatbot (/ask)",
    status: "planned",
    phase: "Phase 5-D",
    description:
      "Hard-cited Q&A grounded in the corpus via Vertex AI. Gold-set eval and citation guardrails are documented before public UI work.",
    trackingUrl: "https://github.com/thejayer/jfk-research-center/issues",
  },
  {
    surface: "BigQuery public dataset mirror",
    label: "Public dataset mirror",
    status: "planned",
    phase: "Phase 5-F",
    description:
      "Publish curated tables to bigquery-public-data:jfk_research_center.* once the public API has stabilized.",
  },
];
