import { describe, expect, it, vi } from "vitest";
import { publicationProbe } from "../reviewed-publications";

describe("incremental publication", () => {
  const scan = "179-10003-10074";
  const memo = "203-10001-10012";

  it("shares a check across misses and sees new scans after a negative lookup", async () => {
    let clock = 0;
    const read = vi.fn(async () => clock ? [
      { document_id: scan, has_ocr: false },
      { document_id: memo, has_ocr: true },
    ] : []);
    const published = publicationProbe(read, () => clock);
    expect(await published("unknown")).toBe(false);
    expect(read).not.toHaveBeenCalled();
    expect(await Promise.all([published(scan), published(memo, true)])).toEqual([false, false]);
    clock = 14_999;
    expect(await published(memo)).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
    clock++;
    expect(await published(scan)).toBe(true);
    expect(await published(scan, true)).toBe(false);
    expect(await published(memo, true)).toBe(true);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("bounds failures and retries on the next window", async () => {
    let clock = 0;
    const read = vi.fn(async () => [{ document_id: memo, has_ocr: true }])
      .mockRejectedValueOnce(new Error("temporarily unavailable"));
    const published = publicationProbe(read, () => clock);
    expect(await published(memo)).toBe(false);
    expect(await published(memo)).toBe(false);
    expect(read).toHaveBeenCalledTimes(1);
    clock += 15_000;
    expect(await published(memo)).toBe(true);
  });
});
