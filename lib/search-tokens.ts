/**
 * Query tokens for the cheap OCR lookup table.
 *
 * `sql/33` indexes lowercase `[a-z0-9]{3,}` tokens. OCR lookup uses the
 * same tokenization and matches whole tokens in the clustered table.
 */

export const SEARCH_TOKEN_MIN_LENGTH = 3;
export const SEARCH_TOKEN_MAX_COUNT = 8;
export const SEARCH_TOKEN_PATTERN = new RegExp(
  `[a-z0-9]{${SEARCH_TOKEN_MIN_LENGTH},}`,
  "g",
);

/** Common function words. Keep archival terms such as memo and subject searchable. */
export const OCR_LOOKUP_STOPWORDS: ReadonlySet<string> = new Set([
  "the", "and", "for", "with", "from", "that", "this", "was", "were", "are",
  "has", "had", "have", "not", "but", "his", "her", "its", "they", "them",
  "their", "you", "your", "who", "whom", "which", "what", "when", "where",
  "why", "how", "into", "onto", "upon", "about", "than", "then", "there",
  "these", "those", "been", "being", "will", "would", "could", "should",
  "can", "did", "does", "all", "any", "our", "out", "per", "via",
]);

export const ARCHIVAL_PREFIX_TOKENS: ReadonlySet<string> = new Set([
  "ce",
  "cd",
  "wc",
  "dp",
]);

const ARCHIVAL_PREFIX_PATTERN = /\b(?:ce|cd|wc|dp)\b/gi;
const ARCHIVAL_COMPOUND_PATTERN = /\b(ce|cd|wc|dp)[\s.-]+([0-9]{1,5})\b/gi;

function searchTokenMatches(query: string): string[] {
  return query.toLowerCase().match(SEARCH_TOKEN_PATTERN) ?? [];
}

export function extractSearchTokens(query: string): string[] {
  const matches = searchTokenMatches(query);
  return Array.from(new Set(matches)).slice(0, SEARCH_TOKEN_MAX_COUNT);
}

/**
 * Joins short archival prefixes with their exhibit/document numbers
 * ("CD 1" -> "cd1", "DP-03" -> "dp03") so live 3+-char token tables
 * can still match when no standard 3+ char token exists.
 */
export function extractArchivalCompoundTokens(query: string): string[] {
  const out: string[] = [];
  for (const match of query.matchAll(ARCHIVAL_COMPOUND_PATTERN)) {
    const token = `${match[1]!.toLowerCase()}${match[2]!}`;
    if (token.length >= SEARCH_TOKEN_MIN_LENGTH) out.push(token);
  }
  return Array.from(new Set(out)).slice(0, SEARCH_TOKEN_MAX_COUNT);
}

export function ocrLookupTokens(query: string): string[] {
  const matches = searchTokenMatches(query).filter(
    (token) => !OCR_LOOKUP_STOPWORDS.has(token),
  );
  if (matches.length > 0) {
    return Array.from(new Set(matches)).slice(0, SEARCH_TOKEN_MAX_COUNT);
  }
  return extractArchivalCompoundTokens(query);
}

/**
 * Tokens verified on individual mention passages. Includes standalone
 * 2-char archival prefixes alongside 3+ char terms ("CE 399" -> ["ce", "399"])
 * without breaking INTERSECT DISTINCT against the live 3+-char token table.
 */
export function passageMatchTokens(query: string): string[] {
  const standard = searchTokenMatches(query).filter(
    (token) => !OCR_LOOKUP_STOPWORDS.has(token),
  );
  if (standard.length > 0) {
    const prefixes = (query.toLowerCase().match(ARCHIVAL_PREFIX_PATTERN) ?? [])
      .filter((token) => ARCHIVAL_PREFIX_TOKENS.has(token));
    return Array.from(new Set([...prefixes, ...standard])).slice(
      0,
      SEARCH_TOKEN_MAX_COUNT,
    );
  }
  return extractArchivalCompoundTokens(query);
}

export function ocrTokenParams(tokens: readonly string[]): Record<string, string> {
  const params: Record<string, string> = {};
  tokens.forEach((token, index) => {
    params[`ocrTok${index}`] = token;
  });
  return params;
}
