import { documentReaderHref } from "./document-reader";
import type { SavedResearchInput } from "./saved-research";

export const maxMatches = 200;
export const maxQuote = 600;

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
  const excerpt = selection ? text.slice(...selection).trim() : "";
  const location = ["Chunk " + order, label].filter(Boolean).join(" · ");
  return {
    type: "evidence",
    sourceId: href + (selection ? ":" + selection.join("-") : ""),
    href,
    title: location + " — " + title,
    context: excerpt ? "Transcript excerpt “" + excerpt + "”" : "Transcript reference",
  };
}
