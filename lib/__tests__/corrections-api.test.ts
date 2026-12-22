import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const warehouse = vi.hoisted(() => ({
  insertCorrection: vi.fn(),
}));

vi.mock("@/lib/warehouse", () => warehouse);

import { POST } from "@/app/api/corrections/route";
import { resetCorrectionsRateLimitForTests } from "@/lib/corrections-rate-limit";

function makeReq(
  body: string,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest("https://researchjfk.ai/api/corrections", {
    method: "POST",
    headers: {
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
      ...headers,
    },
    body,
  });
}

describe("POST /api/corrections hardening", () => {
  beforeEach(() => {
    resetCorrectionsRateLimitForTests();
    warehouse.insertCorrection.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects cross-site submissions with 403", async () => {
    const res = await POST(
      makeReq(JSON.stringify({ issue: "typo" }), { "sec-fetch-site": "cross-site" }),
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(warehouse.insertCorrection).not.toHaveBeenCalled();
  });

  it("rejects oversized payloads with 413 and null JSON with 400", async () => {
    const big = await POST(
      makeReq(JSON.stringify({ issue: "x".repeat(17_000) })),
    );
    expect(big.status).toBe(413);
    expect(big.headers.get("cache-control")).toBe("no-store");

    const nullRes = await POST(makeReq("null"));
    expect(nullRes.status).toBe(400);
    expect(nullRes.headers.get("cache-control")).toBe("no-store");

    const arrRes = await POST(makeReq("[]"));
    expect(arrRes.status).toBe(400);
  });

  it("truncates user-agent to 512 chars and rate-limits after 5 submissions", async () => {
    for (let i = 0; i < 5; i++) {
      const ok = await POST(
        makeReq(
          JSON.stringify({ surface: "other", issue: `issue ${i}` }),
          { "user-agent": "A".repeat(900) },
        ),
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get("cache-control")).toBe("no-store");
    }
    expect(warehouse.insertCorrection).toHaveBeenCalledTimes(5);
    expect(warehouse.insertCorrection.mock.calls[0][0].userAgent).toHaveLength(512);

    const limited = await POST(
      makeReq(JSON.stringify({ surface: "other", issue: "sixth" })),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("cache-control")).toBe("no-store");
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });

  it("rejects oversized Content-Length upfront and cancels oversized streams", async () => {
    const headerOversized = await POST(
      makeReq("{}", { "content-length": "99999" }),
    );
    expect(headerOversized.status).toBe(413);
    expect(headerOversized.headers.get("cache-control")).toBe("no-store");

    let cancelled = false;
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(new Uint8Array(10_000).fill(65));
      },
      cancel() {
        cancelled = true;
      },
    });
    const streamReq = new NextRequest("https://researchjfk.ai/api/corrections", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: stream,
      duplex: "half",
    });
    const streamOversized = await POST(streamReq);
    expect(streamOversized.status).toBe(413);
    expect(streamOversized.headers.get("cache-control")).toBe("no-store");
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThanOrEqual(3);
  });
});
