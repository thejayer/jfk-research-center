import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sqlUsesOcrTokenTable } from "../warehouse-search-sql";

const bqQuery = vi.fn(async (_options: {
  query: string;
  params: Record<string, unknown>;
}): Promise<Record<string, unknown>[][]> => [[]]);
vi.mock("@google-cloud/bigquery", () => ({
  BigQuery: vi.fn(function BigQuery() {
    return { query: bqQuery };
  }),
}));

describe("warehouse OCR search", () => {
  beforeEach(() => {
    bqQuery.mockReset();
    bqQuery.mockResolvedValue([[]]);
    vi.resetModules();
    vi.stubEnv("JFK_DATA_SOURCE", "bigquery");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("skips the OCR token query when only stopwords and short tokens remain", async () => {
    const { fetchSearch } = await import("../warehouse");
    await expect(fetchSearch({ query: "The and to", mode: "mention" }))
      .resolves.toMatchObject({ results: [], total: 0 });

    expect(bqQuery).toHaveBeenCalled();
    expect(
      bqQuery.mock.calls.some(([{ query }]) => sqlUsesOcrTokenTable(query)),
    ).toBe(false);
  });

  it("uses one shard-filtered job and never cites an unverified opening excerpt", async () => {
    const ids = ["104-10002-10008", "104-10001-10008"];
    bqQuery.mockImplementation(async ({ query }) => {
      if (sqlUsesOcrTokenTable(query)) return [ids.map(document_id => ({ document_id }))];
      if (query.includes("search_ocr_card_excerpts")) return [ids.map((document_id, i) => ({
        document_id, title: "Sample", doc_shard: [13, 249][i], total_count: 2,
      }))];
      if (query.includes("search_ocr_pages")) return [[{
        document_id: ids[0], chunk_id: "later", chunk_order: 1,
        chunk_text: "Testimony about Oswald and Ruby.", page_label: "p. 2",
      }]];
      return [[]];
    });

    const { fetchSearch } = await import("../warehouse");
    const response = await fetchSearch({ query: "Oswald Ruby", mode: "mention" });
    expect(response.total).toBe(2);
    expect(response.results).toMatchObject([
      { kind: "mention", mention: {
        documentHref: "/document/104-10002-10008?chunk=1#chunk-1",
        matchedTerms: ["oswald", "ruby"], pageLabel: "p. 2",
      } },
      { kind: "mention", mention: {
        documentOnly: true, excerpt: "", matchedTerms: [],
        documentHref: "/document/104-10001-10008", pageLabel: null, chunkOrder: null,
      } },
    ]);
    const reads = bqQuery.mock.calls.filter(([job]) => job.query.includes("search_ocr_pages"));
    expect(reads).toHaveLength(1);
    expect(reads[0][0].params).toEqual({ shards: [13, 249], tokens: ["oswald", "ruby"] });
  });

  it("never quotes an agency-derived display name as a source title", async () => {
    const id = "104-10002-10008";
    const description = "FBI memorandum about Oswald";
    bqQuery.mockImplementation(async ({ query }) => {
      if (query.includes(".jfk_entities`")) return [[{
        entity_id: "fbi", entity_name: "FBI", entity_type: "org", aliases: ["FBI"],
      }]];
      if (query.includes("m.match_source, m.score")) return [[{
        document_id: id, naid: id, title: "Untitled Record", agency: "FBI",
        start_date: null, description, confidence: "medium", match_source: "description",
      }]];
      if (query.includes("search_ocr_card_excerpts")) return [[{
        document_id: id, excerpt: "Unrelated cover sheet", chunk_order: 0, page_label: "p. 1",
      }]];
      return [[]];
    });

    const { fetchEntity } = await import("../warehouse");
    const entity = await fetchEntity("fbi");
    expect(entity?.mentionExcerpts).toMatchObject([{
      documentTitle: expect.stringMatching(/^FBI /), excerpt: description,
      matchedTerms: ["FBI"], source: "description", pageLabel: null,
    }]);
  });

  it("queries the OCR token table with only the filtered exact token parameters", async () => {
    const { fetchSearch } = await import("../warehouse");
    await fetchSearch({ query: "The Oswal and 1963", mode: "mention" });

    const lookups = bqQuery.mock.calls.filter(([{ query }]) =>
      sqlUsesOcrTokenTable(query),
    );
    expect(lookups).toHaveLength(1);
    const [[lookup]] = lookups;
    expect(lookup.query).toContain("token = @ocrTok0");
    expect(lookup.query).toContain("token = @ocrTok1");
    expect(lookup.params).toEqual({ ocrTok0: "oswal", ocrTok1: "1963" });
  });

  it("keeps CE 399 off bare 2-char token lookup while enforcing CE 399 in mention passages", async () => {
    const id = "104-10002-10008";
    bqQuery.mockImplementation(async ({ query }) => {
      if (sqlUsesOcrTokenTable(query)) return [[{ document_id: id }]];
      if (query.includes("search_ocr_card_excerpts")) return [[{
        document_id: id, title: "Exhibit", doc_shard: 13, total_count: 1,
      }]];
      if (query.includes("search_ocr_pages")) return [[{
        document_id: id, chunk_id: "p1", chunk_order: 0,
        chunk_text: "Ballistic note referencing CE 399 bullet fragment.", page_label: "p. 1",
      }]];
      return [[]];
    });

    const { fetchSearch } = await import("../warehouse");
    const response = await fetchSearch({ query: "CE 399", mode: "mention" });
    const tokenCall = bqQuery.mock.calls.find(([{ query }]) => sqlUsesOcrTokenTable(query));
    expect(tokenCall?.[0].params).toEqual({ ocrTok0: "399" });
    const pageCall = bqQuery.mock.calls.find(([{ query }]) => query.includes("search_ocr_pages"));
    expect(pageCall?.[0].params).toEqual({ shards: [13], tokens: ["ce399"] });
    expect(response.results[0]).toMatchObject({
      kind: "mention",
      mention: { matchedTerms: ["ce 399"] },
    });
    expect(
      response.results[0]?.kind === "mention"
        ? response.results[0].mention.documentOnly
        : true,
    ).toBeUndefined();
  });

  it("verifies archival compound references accurately in mentionForDocument", async () => {
    const { mentionForDocument } = await import("../mention-passage");
    const { passageMatchTokens } = await import("../search-tokens");
    const cd1Oswald = passageMatchTokens("CD 1 Oswald");
    const ce399 = passageMatchTokens("CE 399");
    const makePassage = (chunk_text: string) => ({
      document_id: "d1",
      chunk_id: "c1",
      chunk_order: 0,
      chunk_text,
      page_label: "p. 1",
    });

    expect(mentionForDocument("d1", "Doc", cd1Oswald, makePassage("See CD 1 regarding Oswald.")).documentOnly).toBeUndefined();
    expect(mentionForDocument("d1", "Doc", cd1Oswald, makePassage("See CD1 regarding Oswald.")).documentOnly).toBeUndefined();
    expect(mentionForDocument("d1", "Doc", cd1Oswald, makePassage("See CD 27 regarding Oswald.")).documentOnly).toBe(true);
    expect(mentionForDocument("d1", "Doc", cd1Oswald, makePassage("See CD-ROM regarding Oswald.")).documentOnly).toBe(true);
    expect(mentionForDocument("d1", "Doc", ce399, makePassage("Page 399 discusses CE 400.")).documentOnly).toBe(true);
    expect(mentionForDocument("d1", "Doc", ce399, makePassage("Examined CE399 bullet.")).matchedTerms).toEqual(["ce399"]);
  });

  it("uses compound token fallback for CD 1", async () => {
    const { fetchSearch } = await import("../warehouse");
    await fetchSearch({ query: "CD 1", mode: "mention" });
    const tokenCall = bqQuery.mock.calls.find(([{ query }]) => sqlUsesOcrTokenTable(query));
    expect(tokenCall?.[0].params).toEqual({ ocrTok0: "cd1" });
  });
});
