import { documentReaderHref } from "./document-reader";
import type { MentionExcerpt } from "./api-types";

export type MentionPassage = {
  document_id: string;
  chunk_id: string;
  chunk_order: number;
  chunk_text: string;
  page_label: string | null;
};

/** Same ASCII token boundaries as sql/33. Show only terms present in the
 * quoted window. A match across separate chunks has no single citation. */
export function mentionForDocument(
  documentId: string,
  documentTitle: string,
  tokens: readonly string[],
  passage?: MentionPassage,
): MentionExcerpt {
  const fallback: MentionExcerpt = {
    id: `mx-doc-${documentId}`,
    documentId,
    documentTitle,
    documentHref: documentReaderHref(documentId),
    excerpt: "",
    matchedTerms: [],
    confidence: "low",
    source: "ocr",
    documentOnly: true,
    pageLabel: null,
    chunkOrder: null,
  };
  if (!passage || passage.document_id !== documentId || !tokens.length) return fallback;
  const text = passage.chunk_text;
  const hits = Array.from(text.matchAll(/[a-z0-9]{3,}|\b(?:ce|cd|wc|dp)\b/gi))
    .filter(([word]) => tokens.includes(word.toLowerCase()));
  if (!hits.length || new Set(hits.map(([word]) => word.toLowerCase())).size !== tokens.length) {
    return fallback;
  }

  // Pick the shortest span containing all searched tokens when possible.
  const counts = new Map<string, number>();
  let left = 0;
  let start = 0;
  let end = Infinity;
  for (const hit of hits) {
    const key = hit[0].toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    while (counts.size === tokens.length) {
      const first = hits[left++];
      const stop = hit.index! + hit[0].length;
      if (stop - first.index! < end - start) {
        start = first.index!;
        end = stop;
      }
      const remove = first[0].toLowerCase();
      const remaining = counts.get(remove)! - 1;
      if (remaining) counts.set(remove, remaining);
      else counts.delete(remove);
    }
  }

  const width = 280;
  if (end - start > width) end = start + hits.find((hit) => hit.index === start)![0].length;
  if (end - start > width) return fallback;
  const from = Math.max(0, Math.min(text.length - width, start - Math.floor((width - end + start) / 2)));
  const to = Math.min(text.length, from + width);
  const visible = hits.filter((hit) => hit.index! >= from && hit.index! + hit[0].length <= to);
  return {
    id: `mx-${passage.chunk_id}`,
    documentId,
    documentTitle,
    documentHref: documentReaderHref(documentId, passage.chunk_order),
    excerpt: (from ? "… " : "") + text.slice(from, to).replace(/\s+/g, " ").trim() +
      (to < text.length ? " …" : ""),
    matchedTerms: Array.from(new Set(visible.map(([word]) => word.toLowerCase()))),
    confidence: "low",
    source: "ocr",
    pageLabel: passage.page_label,
    chunkOrder: passage.chunk_order,
  };
}
