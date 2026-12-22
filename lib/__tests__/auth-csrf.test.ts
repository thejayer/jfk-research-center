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

  it("enforces scheme and port while honoring x-forwarded-proto behind a load balancer", () => {
    expect(
      isTrustedMutationRequest(
        req(
          { origin: "http://jfk.local", host: "jfk.local" },
          "https://jfk.local/api/auth/session",
        ),
      ),
    ).toBe(false);
    expect(
      isTrustedMutationRequest(
        req(
          { origin: "https://jfk.local:8443", host: "jfk.local" },
          "https://jfk.local/api/auth/session",
        ),
      ),
    ).toBe(false);
    expect(
      isTrustedMutationRequest(
        req(
          {
            origin: "https://researchjfk.ai",
            host: "researchjfk.ai",
            "x-forwarded-proto": "https",
          },
          "http://0.0.0.0:8080/api/auth/session",
        ),
      ),
    ).toBe(true);
    expect(
      isTrustedMutationRequest(
        req(
          {
            origin: "http://127.0.0.1:3000",
            host: "127.0.0.1:3000",
          },
          "http://127.0.0.1:3000/api/auth/session",
        ),
      ),
    ).toBe(true);
  });

  it("rejects origins with path, query, hash, or credentials", () => {
    expect(
      isTrustedMutationRequest(
        req({
          origin: "https://jfk.local/evil",
          host: "jfk.local",
        }),
      ),
    ).toBe(false);
    expect(
      isTrustedMutationRequest(
        req({
          origin: "https://user@jfk.local",
          host: "jfk.local",
        }),
      ),
    ).toBe(false);
  });
});
