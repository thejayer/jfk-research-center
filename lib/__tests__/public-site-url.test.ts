import { afterEach, describe, expect, it } from "vitest";
import {
  authPublicOrigin,
  CANONICAL_PUBLIC_ORIGIN,
  isCloudRunHost,
  isPublicSiteHost,
  publicApiV1BaseUrl,
  resolvePublicOrigin,
} from "../public-site-url";

afterEach(() => {
  delete process.env.SITE_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
});

describe("public site URL helper", () => {
  it("prefers SITE_URL when it is not a Cloud Run host", () => {
    expect(
      resolvePublicOrigin({
        requestOrigin: "https://jfk-research-center-000000000000.us-central1.run.app",
        siteUrl: "https://researchjfk.ai",
      }),
    ).toBe(CANONICAL_PUBLIC_ORIGIN);
  });

  it("ignores a configured Cloud Run SITE_URL so OpenAPI does not advertise *.run.app", () => {
    expect(
      resolvePublicOrigin({
        requestOrigin:
          "https://jfk-research-center-000000000000.us-central1.run.app",
        requestHost:
          "jfk-research-center-000000000000.us-central1.run.app",
        siteUrl:
          "https://jfk-research-center-000000000000.us-central1.run.app",
      }),
    ).toBe(CANONICAL_PUBLIC_ORIGIN);
  });

  it("uses the canonical public origin when Host is researchjfk.ai", () => {
    expect(
      publicApiV1BaseUrl({
        requestOrigin: "https://researchjfk.ai",
        requestHost: "researchjfk.ai",
      }),
    ).toBe("https://researchjfk.ai/api/v1");
  });

  it("keeps localhost and other non-run.app origins for local/dev", () => {
    expect(
      resolvePublicOrigin({
        requestOrigin: "http://localhost:3000",
        requestHost: "localhost:3000",
      }),
    ).toBe("http://localhost:3000");
    expect(
      resolvePublicOrigin({
        requestOrigin: "https://example.test",
        requestHost: "example.test",
      }),
    ).toBe("https://example.test");
  });

  it("classifies public and Cloud Run hosts", () => {
    expect(isPublicSiteHost("www.researchjfk.ai")).toBe(true);
    expect(isCloudRunHost("jfk-research-center-000000000000.us-central1.run.app")).toBe(
      true,
    );
    expect(isCloudRunHost("localhost")).toBe(false);
  });

  it("pins auth redirects to SITE_URL or the canonical origin and never Host", () => {
    expect(
      authPublicOrigin({
        SITE_URL: undefined,
        NEXT_PUBLIC_SITE_URL: undefined,
      }),
    ).toBe(CANONICAL_PUBLIC_ORIGIN);
    expect(
      authPublicOrigin({
        SITE_URL: "http://localhost:3000",
      }),
    ).toBe("http://localhost:3000");
    expect(
      authPublicOrigin({
        SITE_URL:
          "https://jfk-research-center-000000000000.us-central1.run.app",
      }),
    ).toBe(CANONICAL_PUBLIC_ORIGIN);
  });

  it("treats a trailing-dot Cloud Run FQDN as locked and uses the canonical origin", () => {
    const dottedHost =
      "jfk-research-center-000000000000.us-central1.run.app.";
    expect(isCloudRunHost(dottedHost)).toBe(true);
    expect(
      resolvePublicOrigin({
        requestHost: dottedHost,
        requestOrigin: `https://${dottedHost}`,
      }),
    ).toBe(CANONICAL_PUBLIC_ORIGIN);
  });
});
