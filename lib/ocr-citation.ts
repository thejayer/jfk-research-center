import type { OcrPageMetaRecord } from "./ocr-page-meta-cache";

// SQL/09b preserves these entire editions. SQL/11 starts the replacements
// above the reserved range. The live metadata switches readers at publication.
const originalCounts = new Map([
  ["104-10004-10143", 4],
  ["104-10326-10014", 7],
]);

export function resolveOcrCitation(current: OcrPageMetaRecord, order?: number | null) {
  const requested = order == null || !Number.isFinite(order)
    ? current.first_chunk_order
    : Math.trunc(order);
  const count = originalCounts.get(current.document_id) ?? 0;
  // Both editions own their URLs, even while one is offline after rollback.
  const reserved = requested >= 0 && requested < 2 * count;
  const archived = reserved && requested < count && current.first_chunk_order >= count;
  const meta = archived
    ? { ...current, first_chunk_order: 0, last_chunk_order: count - 1, chunk_count: count }
    : current;
  return { requested, meta, archived, reserved };
}
