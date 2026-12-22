import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { POST as send } from "@/app/api/auth/email-link/route";
import { POST as complete } from "@/app/api/auth/email-link/complete/route";
import { GET as me } from "@/app/api/auth/me/route";
import { USER_SESSION_COOKIE_NAME } from "../user-session";
import { getAuth } from "firebase-admin/auth";

const project = "demo-jfk-archive";
const emulator = "127.0.0.1:9099";
const enabled = process.env.FIREBASE_AUTH_EMULATOR_HOST === emulator &&
  process.env.JFK_FIREBASE_PROJECT_ID === project;
const http = globalThis.fetch;
const origin = "https://researchjfk.ai";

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
  }, 20000);
