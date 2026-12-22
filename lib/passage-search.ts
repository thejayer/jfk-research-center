import { normalizeArchiveIdentifierQuery } from "./cost-controls";
import { documentReaderHref } from "./document-reader";
import type { SavedResearchInput } from "./saved-research";

export const maxMatches = 200;
export const maxQuote = 600;

/** Extracts a non-identifier search term from a canonical internal `?from=/search?q=...` query. */
export function extractQueryFromReturnSearch(search: string): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const from = params.get("from");
  if (!from || !/^\/search\?/.test(from)) return "";
  if (from.startsWith("//") || from.includes("://")) return "";
  const queryStart = from.indexOf("?");
  const hashStart = from.indexOf("#", queryStart);
  const innerQuery = hashStart === -1 ? from.slice(queryStart + 1) : from.slice(queryStart + 1, hashStart);
  const q = (new URLSearchParams(innerQuery).get("q") ?? "").trim().slice(0, 160);
  if (!q || normalizeArchiveIdentifierQuery(q) !== null) return "";
  return q;
}

// Keep UTF-16 offsets consistent with Range and slice.
export function passageMatches(text: string, query: string) {
  const term = query.trim().slice(0, 160);
  if (!term) return [];
  const literal = new RegExp(term.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"), "giu");
  const hits: number[] = [];
  for (const hit of text.matchAll(literal)) {
    hits.push(hit.index!);
    if (hits.length > maxMatches) break;
  }
  return hits;
}

export function passageReference(
  id: string, title: string, order: number, label: string, text: string,
  selection: [number, number] | null,
): SavedResearchInput {
  const href = documentReaderHref(id, order);
  const excerpt = selection ? text.slice(...selection) : "";
  const location = ["Chunk " + order, label].filter(Boolean).join(" · ");
  return {
    type: "evidence",
    sourceId: href + (selection ? ":" + selection.join("-") : ""),
    href,
    title: location + " — " + title,
    context: excerpt ? "Transcript excerpt “" + excerpt + "”" : "Transcript reference",
  };
}
