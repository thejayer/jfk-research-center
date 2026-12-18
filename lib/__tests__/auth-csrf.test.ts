import { describe, expect, it } from "vitest";
import { isTrustedMutationRequest } from "../auth-csrf";

function req(headers: Record<string, string>, url = "https://jfk.local/api/auth/session") {
  return new Request(url, { method: "POST", headers });
}

describe("auth CSRF", () => {
  it("accepts same-origin Sec-Fetch-Site", () => {
    expect(
      isTrustedMutationRequest(
        req({ "sec-fetch-site": "same-origin" }),
      ),
    ).toBe(true);
  });

  it("accepts a matching Origin when fetch-site is absent", () => {
    expect(
      isTrustedMutationRequest(
        req({ origin: "https://jfk.local", host: "jfk.local" }),
      ),
    ).toBe(true);
  });

  it("rejects cross-site fetch and mismatched Origin", () => {
    expect(
      isTrustedMutationRequest(req({ "sec-fetch-site": "cross-site" })),
    ).toBe(false);
    expect(
      isTrustedMutationRequest(
        req({
          origin: "https://attacker.example",
          host: "jfk.local",
        }),
      ),
    ).toBe(false);
    expect(isTrustedMutationRequest(req({}))).toBe(false);
  });
});
