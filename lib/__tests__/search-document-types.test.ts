import { describe, expect, it } from "vitest";
import {
  DOCUMENT_TYPE_LABELS,
  formatReleaseSetLabel,
  normalizeDocumentType,
  normalizedDocumentTypeSql,
} from "../search-document-types";

describe("search document types", () => {
  it("normalizes messy NARA document_type variants into clean buckets", () => {
    expect(normalizeDocumentType("PAPER, TEXTUAL DOCUMENT")).toBe("paper-textual");
    expect(normalizeDocumentType("PAPER - TEXTUAL DOCUMENT")).toBe("paper-textual");
    expect(normalizeDocumentType("PAPER-TEXTUAL DOCUMENT")).toBe("paper-textual");
    expect(normalizeDocumentType("TAPER, TEXTUAL DOCUMENT")).toBe("paper-textual");
    expect(normalizeDocumentType("PAPER, TEXUAL DOCUMENT")).toBe("paper-textual");
    expect(normalizeDocumentType("MEMORANUDM")).toBe("memorandum");
    expect(normalizeDocumentType("MEMORNADUM")).toBe("memorandum");
    expect(normalizeDocumentType("MEMORANDUM FOR THE RECORD")).toBe("memorandum");
    expect(normalizeDocumentType("memo")).toBe("memorandum");
    expect(normalizeDocumentType("OUTSIDE CONTACT REPORT")).toBe("report");
    expect(normalizeDocumentType("REPORT]")).toBe("report");
    expect(normalizeDocumentType("LETTER.")).toBe("letter");
    expect(normalizeDocumentType("Correspondence")).toBe("letter");
    expect(normalizeDocumentType("OFFICE PAPER, ROUTING SHEET, PHONE MESSAGES")).toBe("cable");
    expect(normalizeDocumentType("CABLES (USE FOR CABLES, TELEGRAMS, WIRES, AIRGRAMS)")).toBe("cable");
    expect(normalizeDocumentType("DRAFT BRIEFING NOTES")).toBe("summary");
    expect(normalizeDocumentType("NOTES (USE IF ENTIRE DOCUMENT IS HANDWRITTEN)")).toBe("notes");
    expect(normalizeDocumentType("PRINTED FORM")).toBe("form");
    expect(normalizeDocumentType("TRANSCRIPT/EXHIBITS")).toBe("transcript");
    expect(normalizeDocumentType("DEPOSITION")).toBe("transcript");
    expect(normalizeDocumentType("PAPER, TEXTUAL DOCUMENT, PHOTO")).toBe("photograph");
    expect(normalizeDocumentType("MAGNETIC TAPE")).toBe("audio");
    expect(normalizeDocumentType("UNKNOWN DOCUMENT TYPE")).toBe("other");
    expect(normalizeDocumentType("   ")).toBeNull();
    expect(normalizeDocumentType("\t\n\u00a0")).toBeNull();
    expect(normalizeDocumentType(null)).toBeNull();
  });

  it("generates lockstep SQL CASE expression covering every non-other bucket", () => {
    const sql = normalizedDocumentTypeSql("r.document_type");
    expect(sql).toContain("STRPOS(LOWER(TRIM(r.document_type, ' \\t\\r\\n\\v\\f\\u00a0')),");
    expect(sql).not.toMatch(/REGEXP_/i);
    for (const bucket of Object.keys(DOCUMENT_TYPE_LABELS)) {
      if (bucket === "other") expect(sql).toContain("ELSE 'other'");
      else expect(sql).toContain(`THEN '${bucket}'`);
    }
  });

  it("formats release set labels clearly", () => {
    expect(formatReleaseSetLabel("primary-source")).toBe("Primary source reports");
    expect(formatReleaseSetLabel("unassigned")).toBe("Unassigned");
    expect(formatReleaseSetLabel("2017-2018")).toBe("2017–2018 release");
    expect(formatReleaseSetLabel("2025")).toBe("2025 release");
    expect(formatReleaseSetLabel("custom-batch")).toBe("custom-batch");
  });
});
