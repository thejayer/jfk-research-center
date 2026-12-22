import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { POST as send } from "@/app/api/auth/email-link/route";
import { POST as complete } from "@/app/api/auth/email-link/complete/route";
import { GET as me } from "@/app/api/auth/me/route";
import { USER_SESSION_COOKIE_NAME } from "../user-session";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { POST as archive } from "@/app/api/auth/archive/route";
import { sha, type Store } from "../agent-archive";
import { archiveStorage } from "../archive-storage";
import { getAuth } from "firebase-admin/auth";

vi.mock("../archive-storage", () => ({ archiveStorage: vi.fn() }));

const project = "demo-jfk-archive";
const emulator = "127.0.0.1:9099";
const enabled = process.env.FIREBASE_AUTH_EMULATOR_HOST === emulator &&
  process.env.JFK_FIREBASE_PROJECT_ID === project;
const http = globalThis.fetch;
const origin = "https://jfk-staging.example.invalid";

function post(suffix: string, body: object) {
  return new NextRequest(origin + "/api/auth/email-link" + suffix, {
    method: "POST", headers: { origin, "sec-fetch-site": "same-origin", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeAll(() => {
  if (!enabled) return;
  vi.stubEnv("JFK_LOGIN_GATE_ENABLED", "true");
  vi.stubEnv("JFK_FIREBASE_WEB_API_KEY", "demo-only");
  vi.stubEnv("SITE_URL", origin);
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.origin !== "https://identitytoolkit.googleapis.com") throw Error("unexpected provider");
    return http("http://" + emulator + "/identitytoolkit.googleapis.com" + url.pathname + url.search, init);
  });
});
afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.runIf(enabled).each(["personal@example.com", "archive-helper@agentmail.to"])(
  "registers %s through a single-use email link and verifies the session", async email => {
    const next = "/account";
    expect((await send(post("", { email, next }))).status).toBe(200);
    const codes = await http("http://" + emulator + "/emulator/v1/projects/" + project + "/oobCodes");
    const { oobCode } = (await codes.json()).oobCodes.find((x: { email: string }) => x.email === email) ?? {};
    expect(Boolean(oobCode)).toBe(true);
    const finish = () => complete(post("/complete", { email, next, oobCode }));
    const signed = await finish();
    expect(signed.status).toBe(200);
    expect(await signed.json()).toMatchObject({ ok: true, next });
    if (!(signed instanceof NextResponse)) throw Error('missing sign-in response');
    const session = signed.cookies.get(USER_SESSION_COOKIE_NAME);
    expect(session?.httpOnly && session.secure).toBe(true);
    const req = new NextRequest(origin + "/api/auth/me");
    req.cookies.set(USER_SESSION_COOKIE_NAME, session!.value);
    const profile = await me(req);
    expect(profile.status).toBe(200);
    const user = await profile.json();
    expect(user).toMatchObject({ email, emailVerified: true });
    expect((await getAuth().getUserByEmail(email)).uid).toBe(user.uid);
    const replay = await finish();
    expect(replay.status).toBe(401);
    expect(replay.headers.get("set-cookie") ?? "").not.toContain(USER_SESSION_COOKIE_NAME);

    if (process.env.JFK_TEST_ARCHIVE === "full") {
      const data = readFileSync("/tmp/jfk-staging-release/archive.jsonl.gz");
      const digest = sha(data);
      const uidHash = sha(user.uid);
      vi.stubEnv("JFK_ARCHIVE_ENABLED", "true");
      vi.stubEnv("JFK_ARCHIVE_BUCKET", "jfk-private-archive-local");
      vi.stubEnv("JFK_ARCHIVE_SHA256", digest);
      vi.stubEnv("JFK_ARCHIVE_BYTES", String(data.length));
      vi.stubEnv("JFK_ARCHIVE_UID_HASHES", sha("other"));
      let generation = 0;
      let ledger = "";
      let payloadReads = 0;
      const store: Store = {
        async read(key) {
          if (key === "releases/" + digest + ".jsonl.gz") {
            payloadReads++;
            return { generation: "1", data };
          }
          if (!key.startsWith("usage/")) throw Error("unexpected archive path");
          return generation ? { generation: String(generation), data: Buffer.from(ledger) } : null;
        },
        async replace(_, expected, value) {
          if (String(generation) !== expected) return false;
          generation++;
          ledger = value;
          return true;
        },
      };
      vi.mocked(archiveStorage).mockClear().mockReturnValue(store);
      function download(cookie?: string, site = "same-origin") {
        const request = new NextRequest(origin + "/api/auth/archive", {
          method: "POST", headers: { origin, "sec-fetch-site": site },
        });
        if (cookie) request.cookies.set(USER_SESSION_COOKIE_NAME, cookie);
        return archive(request);
      }
      expect((await download()).status).toBe(401);
      expect((await download(session!.value)).status).toBe(403);
      vi.stubEnv("JFK_ARCHIVE_UID_HASHES", uidHash);
      expect((await download(session!.value, "cross-site")).status).toBe(403);
      expect(archiveStorage).not.toHaveBeenCalled();
      const allowed = Math.floor(1048576 / data.length);
      expect(allowed).toBe(3);
      for (let n = 0; n < allowed; n++) {
        const file = await download(session!.value);
        expect(file.status).toBe(200);
        expect(file.headers.get("cache-control")).toBe("private, no-store");
        expect(file.headers.get("x-archive-sha256")).toBe(digest);
        const blob = new Uint8Array(await file.arrayBuffer());
        expect(sha(blob)).toBe(digest);
        const rows = gunzipSync(blob).toString("utf8").trim().split("\n");
        expect(rows.length).toBe(12530);
        expect(rows.every(row => JSON.parse(row).chunks.length === 0)).toBe(true);
      }
      expect((await download(session!.value)).status).toBe(429);
      expect(payloadReads).toBe(allowed);
      expect(JSON.parse(ledger)).toEqual({ [uidHash]: allowed * data.length });
      await getAuth().updateUser(user.uid, { disabled: true });
      expect((await download(session!.value)).status).toBe(401);
      console.log("Verified 12,530 records, checksum, denials, quota and account disablement with local storage");
    }
  }, 30000);
