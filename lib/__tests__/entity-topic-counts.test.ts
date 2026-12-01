import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ENTITY_TOPIC_COUNTS_TTL_MS,
  isEntityTopicCountsTableUnavailable,
  readEntityTopicCounts,
  resetEntityTopicCountsCacheForTests,
} from "../entity-topic-counts";

const missingTable = {
  code: 404,
  errors: [
    {
      reason: "notFound",
      message: "Not found: Table jfk-vault:jfk_curated.entity_topic_counts",
    },
  ],
};

describe("precomputed entity topic counts", () => {
  afterEach(() => {
    resetEntityTopicCountsCacheForTests();
  });

  it("returns rows from the precomputed table", async () => {
    const queryFn = vi.fn().mockResolvedValue([
      { slug: "cia", n: 12 },
      { slug: "fbi", n: 0 },
      { slug: "mexico-city", n: 3 },
    ]);
    await expect(
      readEntityTopicCounts(queryFn, "SELECT topic_slug", "oswald", 1_000),
    ).resolves.toEqual({
      rows: [
        { slug: "cia", n: 12 },
        { slug: "mexico-city", n: 3 },
      ],
      unavailable: false,
    });
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(queryFn).toHaveBeenCalledWith("SELECT topic_slug", { slug: "oswald" });
    expect(isEntityTopicCountsTableUnavailable(1_000)).toBe(false);
  });

  it("caches a missing-table miss for 15 minutes and does not retry", async () => {
    const queryFn = vi.fn().mockRejectedValue(missingTable);
    await expect(
      readEntityTopicCounts(queryFn, "SELECT topic_slug", "oswald", 1_000),
    ).resolves.toEqual({ rows: [], unavailable: true });
    expect(isEntityTopicCountsTableUnavailable(1_000)).toBe(true);

    queryFn.mockClear();
    await expect(
      readEntityTopicCounts(queryFn, "SELECT topic_slug", "ruby", 1_000 + 60_000),
    ).resolves.toEqual({ rows: [], unavailable: true });
    expect(queryFn).not.toHaveBeenCalled();

    expect(
      isEntityTopicCountsTableUnavailable(1_000 + ENTITY_TOPIC_COUNTS_TTL_MS),
    ).toBe(false);
    queryFn.mockResolvedValue([{ slug: "cia", n: 4 }]);
    await expect(
      readEntityTopicCounts(
        queryFn,
        "SELECT topic_slug",
        "ruby",
        1_000 + ENTITY_TOPIC_COUNTS_TTL_MS,
      ),
    ).resolves.toEqual({ rows: [{ slug: "cia", n: 4 }], unavailable: false });
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it("does not fall back to another query when the table is missing", async () => {
    const queryFn = vi.fn().mockRejectedValue(missingTable);
    const result = await readEntityTopicCounts(
      queryFn,
      "SELECT topic_slug FROM entity_topic_counts",
      "oswald",
      5_000,
    );
    expect(result).toEqual({ rows: [], unavailable: true });
    expect(queryFn.mock.calls).toEqual([
      ["SELECT topic_slug FROM entity_topic_counts", { slug: "oswald" }],
    ]);
  });

  it("rethrows unrelated warehouse errors so the page can 500", async () => {
    const queryFn = vi.fn().mockRejectedValue(new Error("backendError"));
    await expect(
      readEntityTopicCounts(queryFn, "SELECT topic_slug", "oswald"),
    ).rejects.toThrow("backendError");
    expect(isEntityTopicCountsTableUnavailable()).toBe(false);
  });
});
