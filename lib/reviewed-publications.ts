// A new, reviewed scan can become searchable while an older in-memory
// document or OCR index is still warm. Check only RIF-shaped misses.
// All callers share one short-lived, bounded lookup, including on failure.
export function publicationProbe(
  read: () => Promise<{ document_id: string; has_ocr: boolean }[]>,
  now: () => number = Date.now,
) {
  let pending: Promise<Map<string, boolean>> | undefined;
  let until = 0;
  return async (id: string, requireText = false): Promise<boolean> => {
    if (!/^\d{3}-\d{5}-\d{5}$/.test(id)) return false;
    if (!pending || now() >= until) {
      until = Infinity;
      pending = Promise.resolve().then(read)
        .then(rows => new Map(rows.map(r => [r.document_id, r.has_ocr] as const)))
        .catch(error => {
          console.warn("[warehouse] publication check unavailable", error);
          return new Map<string, boolean>();
        })
        .finally(() => { until = now() + 15_000; });
    }
    const records = await pending;
    return requireText ? records.get(id) === true : records.has(id);
  };
}
