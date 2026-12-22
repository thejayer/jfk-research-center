import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeEmailLinkCompleteIpLimit,
  consumeEmailLinkEmailLimit,
  consumeEmailLinkIpLimit,
  consumeSessionMintIpLimit,
  EMAIL_LINK_COMPLETE_IP_LIMIT,
  EMAIL_LINK_EMAIL_LIMIT,
  EMAIL_LINK_IP_LIMIT,
  EMAIL_LINK_MIN_RESPONSE_MS,
  padEmailLinkResponse,
  resetAuthRateLimitForTests,
  SESSION_MINT_IP_LIMIT,
} from "../auth-rate-limit";

afterEach(() => {
  resetAuthRateLimitForTests();
});

describe("email-link rate limits", () => {
  it("allows 5 per IP per window then denies", () => {
    const now = 1_000_000;
    for (let i = 0; i < EMAIL_LINK_IP_LIMIT; i += 1) {
      expect(consumeEmailLinkIpLimit("1.2.3.4", now).allowed).toBe(true);
    }
    const denied = consumeEmailLinkIpLimit("1.2.3.4", now);
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSec).toBeGreaterThan(0);
    expect(consumeEmailLinkIpLimit("9.9.9.9", now).allowed).toBe(true);
  });

  it("allows 20 email-link complete and session mint requests per IP per window", () => {
    const now = 1_000_000;
    for (let i = 0; i < EMAIL_LINK_COMPLETE_IP_LIMIT; i += 1) {
      expect(consumeEmailLinkCompleteIpLimit("1.2.3.4", now).allowed).toBe(true);
    }
    expect(consumeEmailLinkCompleteIpLimit("1.2.3.4", now).allowed).toBe(false);
    expect(consumeEmailLinkCompleteIpLimit("5.6.7.8", now).allowed).toBe(true);

    for (let i = 0; i < SESSION_MINT_IP_LIMIT; i += 1) {
      expect(consumeSessionMintIpLimit("1.2.3.4", now).allowed).toBe(true);
    }
    expect(consumeSessionMintIpLimit("1.2.3.4", now).allowed).toBe(false);
    expect(consumeSessionMintIpLimit("5.6.7.8", now).allowed).toBe(true);
  });

  it("allows 3 per email per window then denies", () => {
    const now = 1_000_000;
    for (let i = 0; i < EMAIL_LINK_EMAIL_LIMIT; i += 1) {
      expect(consumeEmailLinkEmailLimit("a@example.com", now).allowed).toBe(
        true,
      );
    }
    expect(consumeEmailLinkEmailLimit("a@example.com", now).allowed).toBe(
      false,
    );
    expect(consumeEmailLinkEmailLimit("b@example.com", now).allowed).toBe(true);
  });

  it("pads short responses to the 800ms skip-vs-send floor", async () => {
    expect(EMAIL_LINK_MIN_RESPONSE_MS).toBe(800);
    vi.useFakeTimers();
    const started = Date.now();
    const done = padEmailLinkResponse(started, EMAIL_LINK_MIN_RESPONSE_MS, started);
    await vi.advanceTimersByTimeAsync(EMAIL_LINK_MIN_RESPONSE_MS);
    await done;
    vi.useRealTimers();
  });
});
