import { type NextRequest } from "next/server";
import { archiveConfig, member, download } from "@/lib/agent-archive";
import { archiveStorage } from "@/lib/archive-storage";
import { gatedAuthRoute, loginGateDisabledResponse, noStoreJson } from "@/lib/login-gate";
import { requireTrustedMutation } from "@/lib/auth-request";
import { readUserSession, USER_SESSION_COOKIE_NAME } from "@/lib/user-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function post(req: NextRequest) {
  const config = archiveConfig();
  if (!config) return loginGateDisabledResponse();
  const rejected = requireTrustedMutation(req);
  if (rejected) return rejected;
  const session = await readUserSession(req.cookies.get(USER_SESSION_COOKIE_NAME)?.value);
  if (!session) return noStoreJson({ error: "Sign in first." }, 401);
  const id = member(config, session);
  if (!id) return noStoreJson({ error: "A verified, invited account is required." }, 403);
  try {
    const data = await download(config, id, archiveStorage(config.bucket));
    if (!data) return noStoreJson({ error: "Transfer limit reached. Reuse your local copy." }, 429);
    return new Response(new Uint8Array(data), { headers: {
      "Cache-Control": "private, no-store", "Vary": "Cookie",
      "Content-Type": "application/gzip", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": 'attachment; filename="jfk-' + config.hash + '.jsonl.gz"',
      "X-Archive-Sha256": config.hash,
    } });
  } catch {
    return noStoreJson({ error: "Archive unavailable. Do not retry automatically." }, 503);
  }
}

const methods = gatedAuthRoute({ POST: post });
export const { GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = methods;
