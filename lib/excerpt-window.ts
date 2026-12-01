/**
 * In-memory excerpt windows. Prefer a slice that contains an entity alias
 * when the already-fetched text has one. Never issues a warehouse scan.
 */

export const MATCHED_PASSAGES_HEADING = "Matched passages";
export const DOCUMENT_EXCERPTS_HEADING = "Document excerpts";

function buildAliasRegex(aliases: readonly string[]): RegExp | null {
  const cleaned = aliases
    .map((alias) => alias.trim())
    .filter((alias) => alias.length >= 2)
    .map((alias) => alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (cleaned.length === 0) return null;
  return new RegExp(`\\b(${cleaned.join("|")})\\b`, "i");
}

export function textContainsAlias(
  text: string,
  aliases: readonly string[],
): boolean {
  const re = buildAliasRegex(aliases);
  if (!re) return false;
  return re.test(text);
}

/**
 * Returns a budgeted window of `text`. If an alias appears in the stored
 * excerpt, the window is centered on that match.
 */
export function windowExcerptAroundAlias(
  text: string,
  aliases: readonly string[],
  budget: number,
): string {
  const re = buildAliasRegex(aliases);
  if (!re) return text.slice(0, budget);
  const match = re.exec(text);
  if (!match) return text.slice(0, budget);
  const idx = match.index;
  const half = Math.floor(budget / 2);
  const start = Math.max(0, idx - half);
  const end = Math.min(text.length, idx + match[0].length + half);
  const slice = text.slice(start, end).replace(/\s+/g, " ").trim();
  return (start > 0 ? "… " : "") + slice + (end < text.length ? " …" : "");
}

export function mentionExcerptsSectionTitle(
  excerpts: readonly { excerpt: string }[],
  aliases: readonly string[],
): string {
  if (
    excerpts.length > 0 &&
    excerpts.every((item) => textContainsAlias(item.excerpt, aliases))
  ) {
    return MATCHED_PASSAGES_HEADING;
  }
  return DOCUMENT_EXCERPTS_HEADING;
}
