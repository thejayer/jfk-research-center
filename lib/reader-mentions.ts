import type { DocumentCard, EntityCard, MentionExcerpt, OcrPage } from "./api-types";
import { documentReaderHref } from "./document-reader";
import { textContainsAlias, windowExcerptAroundAlias } from "./excerpt-window";

/** Re-evaluate the document's known entities on the page now being read.
 * No extra request and no evidence copied from a different chunk. */
export function mentionsOnPage(
  doc: Pick<DocumentCard, "id" | "title">,
  entities: readonly EntityCard[],
  page: OcrPage,
): MentionExcerpt[] {
  const order = page.chunkOrder;
  if (order == null) return [];
  const matches: MentionExcerpt[] = [];
  for (const entity of entities) {
    const aliases = entity.aliases?.length ? entity.aliases : [entity.name];
    if (!textContainsAlias(page.text, aliases)) continue;
    const excerpt = windowExcerptAroundAlias(page.text, aliases, 280);
    matches.push({
      id: `m-${entity.slug}-${order}`,
      documentId: doc.id,
      documentTitle: doc.title,
      documentHref: documentReaderHref(doc.id, order),
      excerpt,
      matchedTerms: aliases.filter((alias) => textContainsAlias(excerpt, [alias])).slice(0, 3),
      source: "ocr",
      confidence: "low",
      pageLabel: page.pageLabel,
      chunkOrder: order,
    });
  }
  return matches;
}
