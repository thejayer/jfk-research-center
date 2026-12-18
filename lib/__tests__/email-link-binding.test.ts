import { describe, expect, it } from "vitest";
import {
  createEmailLinkPrefill,
  parseEmailLinkPrefill,
  serializeEmailLinkPrefill,
} from "../email-link-binding";

describe("email-link prefill hint", () => {
  it("round-trips the requesting email and is not a nonce", () => {
    const prefill = createEmailLinkPrefill("a@example.com");
    const cookie = serializeEmailLinkPrefill(prefill);
    expect(cookie.includes(".")).toBe(false);
    expect(parseEmailLinkPrefill(cookie)).toEqual(prefill);
    expect(parseEmailLinkPrefill(undefined)).toBeNull();
    expect(parseEmailLinkPrefill("not-a-binding")).toBeNull();
  });

  it("handles emails that contain dots", () => {
    const prefill = createEmailLinkPrefill("first.last@example.com");
    const parsed = parseEmailLinkPrefill(serializeEmailLinkPrefill(prefill));
    expect(parsed?.email).toBe("first.last@example.com");
  });

  it("still reads the legacy emailToken.nonce cookie as a prefill", () => {
    const emailToken = Buffer.from("a@example.com", "utf8").toString("base64url");
    expect(parseEmailLinkPrefill(`${emailToken}.legacy-nonce-value`)).toEqual({
      email: "a@example.com",
    });
  });
});
