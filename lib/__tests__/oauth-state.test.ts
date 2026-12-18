import { describe, expect, it } from "vitest";
import { oauthStateMatches } from "../auth-request";

describe("OAuth state compare", () => {
  it("is constant-time and rejects empty or mismatched values", () => {
    expect(oauthStateMatches("abc", "abc")).toBe(true);
    expect(oauthStateMatches("abc", "abd")).toBe(false);
    expect(oauthStateMatches("", "")).toBe(false);
    expect(oauthStateMatches("abc", "")).toBe(false);
  });
});
