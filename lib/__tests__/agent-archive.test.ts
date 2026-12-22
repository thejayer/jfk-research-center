import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as instructions } from "@/app/llms.txt/route";
import { POST } from "@/app/api/auth/archive/route";
import { archiveConfig, download, reserve, sha, type Store } from "../agent-archive";
import { archiveStorage } from "../archive-storage";
import { readUserSession } from "../user-session";

vi.mock("../archive-storage", () => ({ archiveStorage: vi.fn() }));
vi.mock("../user-session", () => ({
  readUserSession: vi.fn(), USER_SESSION_COOKIE_NAME: "__Host-jfk_session",
  USER_SESSION_COOKIE_BASE: {},
}));

const data = new TextEncoder().encode("test archive");
const uid = "invited-user";
const invited = { uid, email: "owner@example.org", emailVerified: true, authTime: 0 };
const config = { bucket: "jfk-private-archive-test", bytes: data.length, hash: sha(data), accounts: [sha(uid)] };
function memory() {
  let generation = 0;
  let value = "";
  const store: Store = {
    async read(key) {
      if (key.startsWith("releases/")) return { generation: "1", data };
      return generation ? { generation: String(generation), data: new TextEncoder().encode(value) } : null;
    },
    async replace(_, expected, next) {
      if (expected !== String(generation)) return false;
      value = next;
      generation++;
      return true;
    },
  };
  return store;
}
function request(site = "same-origin") {
  return new NextRequest("https://researchjfk.ai/api/auth/archive", {
    method: "POST", headers: { "Sec-Fetch-Site": site, cookie: "__Host-jfk_session=test" },
  });
}

beforeEach(() => {
  vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
  vi.stubEnv("JFK_ARCHIVE_ENABLED", "true");
  vi.stubEnv("JFK_ARCHIVE_BUCKET", config.bucket);
  vi.stubEnv("JFK_ARCHIVE_UID_HASHES", sha(uid));
  vi.stubEnv("JFK_ARCHIVE_BYTES", String(config.bytes));
  vi.stubEnv("JFK_ARCHIVE_SHA256", config.hash);
  vi.mocked(archiveStorage).mockReturnValue(memory());
  vi.mocked(readUserSession).mockResolvedValue(invited);
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it.each(["JFK_LOGIN_GATE_ENABLED", "JFK_ARCHIVE_ENABLED", "JFK_ARCHIVE_UID_HASHES", "JFK_ARCHIVE_SHA256", "JFK_ARCHIVE_BYTES", "JFK_ARCHIVE_BUCKET"])(
  "fails closed without %s", async key => {
    vi.stubEnv(key, "");
    expect(archiveConfig()).toBeNull();
    expect((await POST(request())).status).toBe(404);
    expect(await instructions().text()).toContain("closed");
    expect(readUserSession).not.toHaveBeenCalled();
    expect(archiveStorage).not.toHaveBeenCalled();
  });

it("rejects cross-site, missing, unverified and uninvited sessions before storage", async () => {
  expect((await POST(request("cross-site"))).status).toBe(403);
  vi.mocked(readUserSession).mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...invited, emailVerified: false })
    .mockResolvedValueOnce({ ...invited, uid: "other" });
  expect((await POST(request())).status).toBe(401);
  expect((await POST(request())).status).toBe(403);
  expect((await POST(request())).status).toBe(403);
  expect(archiveStorage).not.toHaveBeenCalled();
});

it.each(["agent@agentmail.to", "owner@example.org"])("serves verified invited %s a pinned private object", async email => {
  vi.mocked(readUserSession).mockResolvedValue({ ...invited, email });
  const guide = await instructions().text();
  expect(guide).toContain(config.hash);
  expect(guide).toContain("skip sign-up and download");
  expect(guide).toContain("ask the researcher");
  expect(guide).not.toContain(config.bucket);
  expect(guide).not.toContain(sha(uid));
  const result = await POST(request());
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(result.headers.get("x-archive-sha256")).toBe(config.hash);
  expect(new Uint8Array(await result.arrayBuffer())).toEqual(data);
});

it("reserves atomically across competing downloads and enforces the site limit", async () => {
  const store = memory();
  const size = 1024 * 1024;
  const results = await Promise.all([reserve(store, sha(uid), size), reserve(store, sha(uid), size)]);
  expect(results.sort()).toEqual([false, true]);
  for (let n = 1; n < 16; n++) expect(await reserve(store, sha(String(n)), size)).toBe(true);
  expect(await reserve(store, sha("another"), 1)).toBe(false);
});

it("rejects a changed archive and fails closed on corrupted counters or unavailable storage", async () => {
  await expect(download({ ...config, hash: sha("different") }, sha(uid), memory())).rejects.toThrow();
  const store = memory();
  await store.replace("usage", "0", '{"bad":-1}');
  vi.mocked(archiveStorage).mockReturnValue(store);
  expect((await POST(request())).status).toBe(503);
  store.read = async () => { throw Error("storage offline"); };
  expect((await POST(request())).status).toBe(503);
});

it("does not read the archive when the reservation cannot commit", async () => {
  const store = memory();
  const read = vi.spyOn(store, "read");
  store.replace = async () => false;
  vi.mocked(archiveStorage).mockReturnValue(store);
  expect((await POST(request())).status).toBe(429);
  expect(read.mock.calls.every(([key]) => key.startsWith("usage/"))).toBe(true);
});
