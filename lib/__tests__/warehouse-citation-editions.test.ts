import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
vi.mock("@google-cloud/bigquery", () => ({
  BigQuery: vi.fn(function BigQuery() { return { query }; }),
}));

const id = "104-10004-10143";

function serveEdition(first: number, archiveAvailable = true) {
  query.mockImplementation(async ({ query: sql, params }) => {
    if (sql.includes("jfk_records")) return [[{
      document_id: id, naid: id, title: "Sample", has_ocr: true, release_history: [],
    }]];
    if (sql.includes("search_ocr_page_meta")) return [[{
      document_id: id, doc_shard: 227, chunk_count: 4,
      first_chunk_order: first, last_chunk_order: first + 3,
    }]];
    const archived = sql.includes("ocr_citation_archive");
    if (!archived && !sql.includes("search_ocr_pages")) return [[]];
    if (archived && !archiveAvailable) return [[]];
    const start = archived ? 0 : first;
    const orders: number[] = params.chunkOrders ?? [params.chunkOrder];
    return [orders.filter(i => i >= start && i < start + 4).map(i => ({
      chunk_id: String(i), chunk_order: i, chunk_text: "Passage " + i,
      source_type: archived ? "archived_ocr" : "abbyy_ocr", page_label: "p. " + i,
      prev_chunk_order: i === start ? null : i - 1,
      next_chunk_order: i === start + 3 ? null : i + 1,
    }))];
  });
}

describe("document and OCR citation reads", () => {
  beforeEach(() => {
    vi.resetModules();
    query.mockReset();
    vi.stubEnv("JFK_DATA_SOURCE", "bigquery");
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  it("serves the preserved passage and then the current edition without cache leakage", async () => {
    serveEdition(4);
    const { fetchDocument, fetchDocumentOcrPage } = await import("../warehouse");
    expect((await fetchDocument(id, { chunkOrder: 0 }))?.document).toMatchObject({
      ocrFirstChunkOrder: 0, ocrLastChunkOrder: 3,
      ocrPages: [{ archived: true, chunkOrder: 0, text: "Passage 0" }],
    });
    expect(await fetchDocumentOcrPage(id, 3)).toMatchObject({
      page: { archived: true, text: "Passage 3" }, prevChunkOrder: 2, nextChunkOrder: null,
    });
    expect((await fetchDocument(id))?.document.ocrPages?.[0].chunkOrder).toBe(4);
    expect((await fetchDocumentOcrPage(id))?.firstChunkOrder).toBe(4);
  });

  it.each([[0, 5], [4, 1]])("does not substitute the first page at offset %i for missing order %i", async (first, order) => {
    serveEdition(first, false);
    const { fetchDocument, fetchDocumentOcrPage } = await import("../warehouse");
    const response = await fetchDocument(id, { chunkOrder: order });
    expect(response?.document.ocrBodyUnavailable).toBe(true);
    expect(response?.document.ocrPages).toBeUndefined();
    expect(await fetchDocumentOcrPage(id, order)).toBeNull();
  });
});
