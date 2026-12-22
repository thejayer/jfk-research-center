import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reserve, sha } from "../agent-archive";
import { archiveStorage } from "../archive-storage";

vi.mock("google-auth-library", () => ({
  GoogleAuth: class { async getAccessToken() { return "mock-token"; } },
}));

const store = archiveStorage("jfk-private-archive-test");
const key = "usage/2026-12-21.json";
const http = vi.fn<typeof fetch>();
beforeEach(() => { vi.stubGlobal("fetch", http); });
afterEach(() => { vi.unstubAllGlobals(); http.mockReset(); });

it("pins the exact generation and requests private uncached bytes", async () => {
  const generation = "9007199254740993";
  http.mockResolvedValueOnce(Response.json({ generation, size: "2" }))
    .mockResolvedValueOnce(new Response("{}"));
  const result = await store.read(key, 2);
  expect(result?.generation).toBe(generation);
  expect(new TextDecoder().decode(result?.data)).toBe("{}");
  expect(http).toHaveBeenLastCalledWith(
    expect.stringContaining("usage%2F2026-12-21.json?alt=media&ifGenerationMatch=" + generation),
    expect.objectContaining({ cache: "no-store", redirect: "error" }),
  );
});

it("distinguishes a missing ledger from a failed read", async () => {
  http.mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect(await store.read(key, 2)).toBeNull();
  await expect(store.read(key, 2)).rejects.toThrow("metadata unavailable");
});

it.each([
  { generation: "0", size: "2" },
  { generation: "1", size: "3" },
  { generation: "1", size: "2", contentEncoding: "gzip" },
])("rejects invalid metadata before reading the body", async meta => {
  http.mockResolvedValueOnce(Response.json(meta));
  await expect(store.read(key, 2)).rejects.toThrow("unexpected object");
  expect(http).toHaveBeenCalledTimes(1);
});

it("rejects a stale generation and truncated content", async () => {
  const meta = { generation: "1", size: "2" };
  http.mockResolvedValueOnce(Response.json(meta))
    .mockResolvedValueOnce(new Response(null, { status: 412 }))
    .mockResolvedValueOnce(Response.json(meta))
    .mockResolvedValueOnce(new Response("{"));
  await expect(store.read("releases/pinned", 2)).rejects.toThrow("object unavailable");
  await expect(store.read(key, 2)).rejects.toThrow("size mismatch");
});

it("restricts writes to counters and retries only precondition conflicts", async () => {
  await expect(store.replace("releases/test", "0", "{}")).rejects.toThrow();
  expect(http).not.toHaveBeenCalled();
  http.mockResolvedValueOnce(new Response(null, { status: 412 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect(await store.replace(key, "0", "{}")).toBe(false);
  expect(http).toHaveBeenCalledWith(expect.stringContaining("ifGenerationMatch=0"),
    expect.objectContaining({ method: "POST", body: "{}" }));
  await expect(store.replace(key, "1", "{}")).rejects.toThrow("reservation unavailable");
});

it("reserves once against refreshed usage after a concurrent update", async () => {
  const earlier = sha("first");
  const later = sha("second");
  const ledger = JSON.stringify({ [earlier]: 512 });
  http.mockResolvedValueOnce(Response.json({ generation: "1", size: "2" }))
    .mockResolvedValueOnce(new Response(null, { status: 412 }))
    .mockResolvedValueOnce(Response.json({ generation: "2", size: String(ledger.length) }))
    .mockResolvedValueOnce(new Response(ledger))
    .mockResolvedValueOnce(new Response(null));
  expect(await reserve(store, later, 128, new Date("2026-12-21"))).toBe(true);
  expect(http).toHaveBeenCalledTimes(5);
  expect(http).toHaveBeenLastCalledWith(expect.stringContaining("ifGenerationMatch=2"),
    expect.objectContaining({ method: "POST", body: JSON.stringify({ [earlier]: 512, [later]: 128 }) }));
});
