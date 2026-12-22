import "server-only";
import { GoogleAuth } from "google-auth-library";
import type { Store } from "./agent-archive";

const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/devstorage.read_write"] });

// Only the configured bucket, immutable digest key and date-based ledger are addressable.
export function archiveStorage(bucket: string): Store {
  const base = "https://storage.googleapis.com";
  const objects = "/storage/v1/b/" + bucket + "/o";
  async function request(url: string, init: RequestInit = {}) {
    const token = await auth.getAccessToken();
    if (!token) throw Error("archive identity unavailable");
    return fetch(url, { ...init, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + token, "Accept-Encoding": "identity",
        ...init.headers } });
  }
  async function readVersion(key: string, limit: number, retries: number): ReturnType<Store["read"]> {
    const url = base + objects + "/" + encodeURIComponent(key);
    const meta = await request(url + "?fields=generation,size,contentEncoding");
    if (meta.status === 404) return null;
    if (!meta.ok) throw Error("metadata unavailable");
    const { generation, size, contentEncoding } = await meta.json();
    if (typeof generation !== "string" || !/^[1-9][0-9]*$/.test(generation) ||
        !Number.isSafeInteger(Number(size)) || Number(size) < 1 || Number(size) > limit ||
        contentEncoding) throw Error("unexpected object");
    const body = await request(url + "?alt=media&ifGenerationMatch=" + generation);
    if (body.status === 412 && retries > 0) return readVersion(key, limit, retries - 1);
    if (!body.ok) throw Error("object unavailable");
    const data = new Uint8Array(await body.arrayBuffer());
    if (data.byteLength !== Number(size)) throw Error("size mismatch");
    return { generation, data };
  }
  return {
    async read(key, limit) {
      return readVersion(key, limit, key.startsWith("usage/") ? 2 : 0);
    },
    async replace(key, generation, value) {
      if (!/^usage\/\d{4}-\d{2}-\d{2}\.json$/.test(key)) throw Error("invalid usage key");
      const params = new URLSearchParams({ uploadType: "media", name: key, ifGenerationMatch: generation });
      const res = await request(base + "/upload" + objects + "?" + params,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: value });
      if (res.status === 412) return false;
      if (!res.ok) throw Error("reservation unavailable");
      return true;
    },
  };
}
