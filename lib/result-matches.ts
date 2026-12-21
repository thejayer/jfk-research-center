import type { DocumentCard } from "./api-types";
import { recordIdentifier } from "./record-identifier";

// Report literal occurrences only. Ranking can also use other indexed text.
export function resultMatches(doc: DocumentCard, query: string): string[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const fields: [string, string | null | undefined][] = [
    ["display title", doc.title],
    ["excerpt", doc.snippet],
    ["identifier", doc.naid ? recordIdentifier(doc.naid) : doc.id],
    ["agency", doc.agency],
    ["date", doc.dateLabel],
    ["document type", doc.documentType],
  ];
  const matches = fields.filter(([, value]) => value?.toLowerCase().includes(term))
    .map(([name]) => name);
  if (doc.tags.some(tag => tag.toLowerCase().includes(term))) matches.push("tags");
  return matches;
}
