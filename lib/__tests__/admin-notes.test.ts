import { describe, expect, it, vi } from "vitest";

const { query, createQueryJob } = vi.hoisted(() => ({
  query: vi.fn(async () => [[]]),
  createQueryJob: vi.fn(async () => [{ getQueryResults: async () => [[]] }]),
}));

vi.mock("@google-cloud/bigquery", () => ({
  BigQuery: vi.fn(function BigQuery() {
    return { query, createQueryJob };
  }),
}));

describe("optional reviewer notes", () => {
  it("types a status-only correction", async () => {
    const { updateCorrectionStatus } = await import("../warehouse");
    await updateCorrectionStatus("example", "resolved", null);
    expect(query).toHaveBeenCalledWith(expect.objectContaining({
      params: { id: "example", status: "resolved", notes: null },
      types: { notes: "STRING" },
    }));
  });

  it.each(["confirm", "reject", "needs_split", "confirm_all"] as const)(
    "types blank notes on %s", async (type) => {
      const { applyRedactionAction } = await import("../warehouse");
      await applyRedactionAction("example", { type, redactionIds: ["x"] }, "reviewer");
      expect(createQueryJob).toHaveBeenLastCalledWith(expect.objectContaining({
        query: expect.stringMatching(/WHERE document_id = @doc[\s\S]*AND review_status = 'unreviewed'/),
        params: expect.objectContaining({ notes: null }),
        types: { notes: "STRING" },
      }));
      expect(createQueryJob).toHaveBeenLastCalledWith(expect.objectContaining({
        query: expect.stringContaining("reviewer_notes = COALESCE(@notes, reviewer_notes)"),
      }));
    },
  );
});
