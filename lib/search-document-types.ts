/**
 * Canonical normalization for messy NARA `document_type` values and display
 * labels for `release_set`. Keep `normalizeDocumentType` and
 * `normalizedDocumentTypeSql` in strict lockstep.
 */

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  "paper-textual": "Paper / Textual",
  memorandum: "Memorandum",
  report: "Report",
  letter: "Letter / Correspondence",
  cable: "Cable / Message",
  notes: "Notes",
  form: "Form / List",
  transcript: "Transcript / Testimony",
  summary: "Summary / Briefing",
  photograph: "Photograph",
  audio: "Audio / Tape",
  other: "Other",
};

type DocumentTypeRule = {
  bucket: keyof typeof DOCUMENT_TYPE_LABELS;
  terms: readonly string[];
};

// Ordered from most specific to broadest; `paper-textual` runs last because
// NARA frequently prefixes mixed records with "PAPER, TEXTUAL DOCUMENT, ...".
const DOCUMENT_TYPE_RULES: readonly DocumentTypeRule[] = [
  {
    bucket: "memorandum",
    terms: ["memorandum", "memoranudm", "memornadum", "memo"],
  },
  {
    bucket: "transcript",
    terms: ["transcript", "testimony", "deposition"],
  },
  {
    bucket: "audio",
    terms: ["audio", "sound recording", "magnetic tape", "audiocassette"],
  },
  {
    bucket: "photograph",
    terms: ["photograph", "photo neg", "photo"],
  },
  {
    bucket: "report",
    terms: ["report"],
  },
  {
    bucket: "letter",
    terms: ["letter", "correspondence"],
  },
  {
    bucket: "cable",
    terms: ["cable", "telegram", "teletype", "airgram", "airtel", "message"],
  },
  {
    bucket: "summary",
    terms: ["summary", "briefing"],
  },
  {
    bucket: "notes",
    terms: ["note"],
  },
  {
    bucket: "form",
    terms: ["form", "list", "register", "calendar", "schedule", "routing sheet", "routing slip", "index"],
  },
  {
    bucket: "paper-textual",
    terms: ["paper", "textual", "taper"],
  },
];

export function normalizeDocumentType(raw: string | null | undefined): string | null {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (!normalized) return null;
  for (const rule of DOCUMENT_TYPE_RULES) {
    if (rule.terms.some((term) => normalized.includes(term))) {
      return rule.bucket;
    }
  }
  return "other";
}

export function normalizedDocumentTypeSql(column: string): string {
  const trimChars = "' \\t\\r\\n\\v\\f\\u00a0'";
  const trimmed = `TRIM(${column}, ${trimChars})`;
  const lowered = `LOWER(${trimmed})`;
  const clauses = DOCUMENT_TYPE_RULES.map((rule) => {
    const cond = rule.terms
      .map((term) => `STRPOS(${lowered}, '${term}') > 0`)
      .join(" OR ");
    return `WHEN ${cond} THEN '${rule.bucket}'`;
  });
  return `CASE
    WHEN ${column} IS NULL OR ${trimmed} = '' THEN CAST(NULL AS STRING)
    ${clauses.join("\n    ")}
    ELSE 'other'
  END`;
}

export function formatReleaseSetLabel(value: string): string {
  if (value === "primary-source") return "Primary source reports";
  if (value === "unassigned") return "Unassigned";
  if (value === "2017-2018") return "2017–2018 release";
  if (/^\d{4}$/.test(value)) return `${value} release`;
  return value;
}
