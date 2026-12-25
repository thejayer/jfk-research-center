import { describe, expect, it } from "vitest";
import {
  canonicalizeAgencyLabel,
  expandAgencyFilterValues,
  mergeAgencyCounts,
} from "../agency-aliases";

describe("agency aliases", () => {
  it("canonicalizes synonymous raw agency names", () => {
    expect(canonicalizeAgencyLabel("DOS")).toBe("Department of State");
    expect(canonicalizeAgencyLabel("  Department of State ")).toBe(
      "Department of State",
    );
    expect(canonicalizeAgencyLabel("Senate")).toBe("Senate (Church Committee)");
    expect(canonicalizeAgencyLabel("SSCIA")).toBe("Senate (Church Committee)");
    expect(canonicalizeAgencyLabel("U.S. Senate (Church Committee)")).toBe(
      "Senate (Church Committee)",
    );
    expect(canonicalizeAgencyLabel("CIA")).toBe("CIA");
    expect(canonicalizeAgencyLabel("   ")).toBe("");
  });

  it("sums counts across synonymous raw labels", () => {
    expect(
      mergeAgencyCounts({
        CIA: 50,
        DOS: 4,
        "Department of State": 6,
        Senate: 1,
        SSCIA: 2,
        "U.S. Senate (Church Committee)": 3,
        "Senate (Church Committee)": 4,
      }),
    ).toEqual({
      CIA: 50,
      "Department of State": 10,
      "Senate (Church Committee)": 10,
    });
  });

  it("expands canonical labels back to all known raw spellings", () => {
    expect(expandAgencyFilterValues(["Department of State"])).toEqual(
      expect.arrayContaining(["Department of State", "DOS"]),
    );
    expect(expandAgencyFilterValues(["Senate (Church Committee)"])).toEqual(
      expect.arrayContaining([
        "Senate (Church Committee)",
        "U.S. Senate (Church Committee)",
        "Senate",
        "SSCIA",
      ]),
    );
    expect(expandAgencyFilterValues(["CIA"])).toEqual(["CIA"]);
  });
});
