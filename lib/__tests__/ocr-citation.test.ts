import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveOcrCitation } from "../ocr-citation";

describe("preserved transcript citations", () => {
  for (const [id, count, shard] of [
    ["104-10004-10143", 4, 227],
    ["104-10326-10014", 7, 12],
  ] as const) {
    const original = {
      document_id: id, doc_shard: shard, chunk_count: count,
      first_chunk_order: 0, last_chunk_order: count - 1,
    };
    const current = { ...original, first_chunk_order: count, last_chunk_order: count * 2 - 1 };

    it(`preserves every original position for ${id} across publication and rollback`, () => {
      for (let order = 0; order < count; order++) {
        expect(resolveOcrCitation(original, order)).toMatchObject({
          requested: order, archived: false, meta: original,
        });
        expect(resolveOcrCitation(current, order)).toEqual({
          requested: order, archived: true, reserved: true, meta: original,
        });
      }
      expect(resolveOcrCitation(current)).toMatchObject({
        requested: count, archived: false, meta: current,
      });
      for (let order = count; order <= current.last_chunk_order; order++) {
        expect(resolveOcrCitation(current, order)).toEqual({
          requested: order, archived: false, reserved: true, meta: current,
        });
        expect(resolveOcrCitation(original, order)).toEqual({
          requested: order, archived: false, reserved: true, meta: original,
        });
      }
      expect(resolveOcrCitation({ ...current, document_id: "another" }, 0).archived).toBe(false);
    });
  }

  it("checks the original edition before replacing published chunks", () => {
    const read = (name: string) => readFileSync(new URL("../../" + name, import.meta.url), "utf8");
    const rebuild = read("scripts/rebuild_warehouse.sh");
    const capture = read("sql/09b_ocr_citation_archive.sql");
    const publish = read("sql/11_curated_jfk_text_chunks.sql");
    const digest = "a45a30690334c14ad8814ec42f1fda86fb082b776b1839cf6ab272f5140c12a7";
    expect(rebuild).toMatch(/FILES=\(\s*"09b_ocr_citation_archive.sql"\s*"10a_document_versions.sql"/);
    expect(capture).toContain("create table if not exists jfk_curated.ocr_citation_archive");
    expect(capture).toContain(digest);
    expect(publish.split("truncate table")[0]).toContain(digest);
    const guard = read("sql/09_warehouse_preflight.sql");
    const edition = "196ae73447baca042b578d0ebff82b0417e317b6f4973f95d15a6fc689fd3283";
    expect(guard).toContain(edition);
    expect(publish.split("truncate table")[0]).toContain(edition);
    expect(guard).toContain("8a0d1ad82d6afc98fb455c65db84d1c0b4f678656b35b80535f489357f2c5152");
    expect(publish).toContain("when '104-10004-10143' then 4");
    expect(publish).toContain("when '104-10326-10014' then 7");
  });
});
