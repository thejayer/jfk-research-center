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
  const tokenSet = new Set(tokens);
  const hitEntries: Array<{ key: string; display: string; index: number; length: number }> = [];
  for (const match of text.matchAll(/[a-z0-9]{3,}/gi)) {
    const key = match[0].toLowerCase();
    if (tokenSet.has(key)) {
      hitEntries.push({ key, display: key, index: match.index!, length: match[0].length });
    }
  }
  for (const match of text.matchAll(/\b(?:ce|cd|wc|dp)[\s.-]+[0-9]{1,5}\b/gi)) {
    const key = match[0].replace(/[\s.-]+/g, "").toLowerCase();
    if (tokenSet.has(key)) {
      const display = match[0].replace(/\s+/g, " ").toLowerCase();
      hitEntries.push({ key, display, index: match.index!, length: match[0].length });
    }
  }
  hitEntries.sort((a, b) => a.index - b.index || b.length - a.length);
  if (!hitEntries.length || new Set(hitEntries.map((hit) => hit.key)).size !== tokenSet.size) {
    return fallback;
  }

  // Pick the shortest span containing all searched tokens when possible.
  const counts = new Map<string, number>();
  let left = 0;
  let start = 0;
  let end = Infinity;
  for (const hit of hitEntries) {
    counts.set(hit.key, (counts.get(hit.key) ?? 0) + 1);
    while (counts.size === tokenSet.size) {
      const first = hitEntries[left++];
      const stop = hit.index + hit.length;
      if (stop - first.index < end - start) {
        start = first.index;
        end = stop;
      }
      const remaining = counts.get(first.key)! - 1;
      if (remaining) counts.set(first.key, remaining);
      else counts.delete(first.key);
    }
  }

  const width = 280;
  if (end - start > width) end = start + hitEntries.find((hit) => hit.index === start)!.length;
  if (end - start > width) return fallback;
  const from = Math.max(0, Math.min(text.length - width, start - Math.floor((width - end + start) / 2)));
  const to = Math.min(text.length, from + width);
  const visible = hitEntries.filter((hit) => hit.index >= from && hit.index + hit.length <= to);
  return {
    id: `mx-${passage.chunk_id}`,
    documentId,
    documentTitle,
    documentHref: documentReaderHref(documentId, passage.chunk_order),
    excerpt: (from ? "… " : "") + text.slice(from, to).replace(/\s+/g, " ").trim() +
      (to < text.length ? " …" : ""),
    matchedTerms: Array.from(new Set(visible.map((hit) => hit.display))),
    confidence: "low",
    source: "ocr",
    pageLabel: passage.page_label,
    chunkOrder: passage.chunk_order,
  };
}
