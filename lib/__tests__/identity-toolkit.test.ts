import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("identity toolkit REST client", () => {
  it("posts sendOobCode to Identity Toolkit, not from the browser", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "test-web-key");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ email: "a@example.com" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { sendEmailSignInLink } = await import("../identity-toolkit");
    await sendEmailSignInLink(
      "a@example.com",
      "https://researchjfk.ai/login/complete",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("identitytoolkit.googleapis.com/v1/accounts:sendOobCode");
    expect(url).toContain("key=test-web-key");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({
      requestType: "EMAIL_SIGNIN",
      canHandleCodeInApp: true,
      email: "a@example.com",
    });
  });

  it("passes the documented email-link response to token verification", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "test-web-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      email: "a@example.com", idToken: "token", localId: "uid", isNewUser: true,
    })));
    const { signInWithEmailLinkCode } = await import("../identity-toolkit");
    await expect(signInWithEmailLinkCode("a@example.com", "oob")).resolves
      .toMatchObject({ idToken: "token", localId: "uid", isNewUser: true });
  });

  it("throws AuthConfigError when the web API key is missing", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "");
    const { sendEmailSignInLink } = await import("../identity-toolkit");
    await expect(
      sendEmailSignInLink("a@example.com", "https://example.test"),
    ).rejects.toMatchObject({ name: "AuthConfigError" });
  });

  it("throws IdentityToolkitError with a status class on provider HTTP failure", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "test-web-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: "INTERNAL" } }),
      }),
    );
    const { sendEmailSignInLink } = await import("../identity-toolkit");
    await expect(
      sendEmailSignInLink("a@example.com", "https://example.test"),
    ).rejects.toMatchObject({ name: "IdentityToolkitError", code: "INTERNAL" });
  });

  it("throws IdentityToolkitError network when fetch rejects", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "test-web-key");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const { signInWithEmailLinkCode } = await import("../identity-toolkit");
    await expect(
      signInWithEmailLinkCode("a@example.com", "oob"),
    ).rejects.toMatchObject({ name: "IdentityToolkitError", code: "network" });
  });

  it("preserves INVALID_OOB_CODE from Identity Toolkit", async () => {
    vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "test-web-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: "INVALID_OOB_CODE" } }),
      }),
    );
    const { signInWithEmailLinkCode } = await import("../identity-toolkit");
    await expect(
      signInWithEmailLinkCode("a@example.com", "oob"),
    ).rejects.toMatchObject({
      name: "IdentityToolkitError",
      code: "INVALID_OOB_CODE",
    });
  });

  it("classifies email-link client errors vs provider/network failures", async () => {
    const { IdentityToolkitError, isEmailLinkClientError } = await import(
      "../identity-toolkit"
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("INVALID_OOB_CODE"))).toBe(
      true,
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("EXPIRED_OOB_CODE"))).toBe(
      true,
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("INVALID_EMAIL"))).toBe(
      true,
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("EMAIL_NOT_FOUND"))).toBe(
      true,
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("USER_DISABLED"))).toBe(
      true,
    );
    expect(isEmailLinkClientError(new IdentityToolkitError("network"))).toBe(false);
    expect(isEmailLinkClientError(new IdentityToolkitError("http_5xx"))).toBe(false);
    expect(isEmailLinkClientError(new IdentityToolkitError("INTERNAL"))).toBe(false);
    expect(isEmailLinkClientError(new IdentityToolkitError("provider"))).toBe(false);
    expect(isEmailLinkClientError(new Error("fetch failed"))).toBe(false);
  });
});
