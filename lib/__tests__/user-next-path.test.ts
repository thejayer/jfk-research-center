import { describe, expect, it } from "vitest";
import {
  MAX_USER_NEXT_PATH_LENGTH,
  safeUserNextPath,
} from "../user-next-path";

describe("safeUserNextPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeUserNextPath("/")).toBe("/");
    expect(safeUserNextPath("/search")).toBe("/search");
    expect(safeUserNextPath("/document/wc-report-1964?chunk=2")).toBe(
      "/document/wc-report-1964?chunk=2",
    );
  });

  it("rejects absolute, protocol-relative, and other invalid values", () => {
    expect(safeUserNextPath("https://attacker.example/phish")).toBe("/");
    expect(safeUserNextPath("//attacker.example/phish")).toBe("/");
    expect(safeUserNextPath("https://researchjfk.ai/search")).toBe("/");
    expect(safeUserNextPath("javascript:alert(1)")).toBe("/");
    expect(safeUserNextPath("\\search")).toBe("/");
    expect(safeUserNextPath("")).toBe("/");
    expect(safeUserNextPath(null)).toBe("/");
    expect(safeUserNextPath("  /search  ")).toBe("/search");
  });

  it("caps next at 512 characters", () => {
    const ok = `/${"a".repeat(MAX_USER_NEXT_PATH_LENGTH - 1)}`;
    expect(ok.length).toBe(MAX_USER_NEXT_PATH_LENGTH);
    expect(safeUserNextPath(ok)).toBe(ok);
    expect(safeUserNextPath(`/${"a".repeat(MAX_USER_NEXT_PATH_LENGTH)}`)).toBe(
      "/",
    );
  });
});
