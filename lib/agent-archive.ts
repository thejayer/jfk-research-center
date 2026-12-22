import "server-only";
import { createHash } from "node:crypto";
import { isLoginGateEnabled } from "./login-flag";
import type { UserSessionProfile } from "./user-session";

export const sha = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");

const digest = /^[a-f0-9]{64}$/;
export function archiveConfig(env = process.env) {
  const bucket = env.JFK_ARCHIVE_BUCKET ?? "";
  const hash = env.JFK_ARCHIVE_SHA256 ?? "";
  const bytes = Number(env.JFK_ARCHIVE_BYTES);
  const accounts = (env.JFK_ARCHIVE_UID_HASHES ?? "").split(",").map(s => s.trim());
  if (!isLoginGateEnabled(env) || env.JFK_ARCHIVE_ENABLED !== "true" ||
      !/^jfk-private-archive-[a-z0-9-]{3,40}$/.test(bucket) ||
      !digest.test(hash) || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > 1048576 ||
      accounts.length > 100 || !accounts.every(s => digest.test(s))) return null;
  return { bucket, hash, bytes, accounts };
}
export type Config = NonNullable<ReturnType<typeof archiveConfig>>;

export function member(config: Config, session: UserSessionProfile | null) {
  if (!session?.emailVerified || !session.email || !session.uid) return null;
  const id = sha(session.uid);
  return config.accounts.includes(id) ? id : null;
}

export interface Store {
  read: (key: string, limit: number) => Promise<{ generation: string; data: Uint8Array } | null>;
  replace: (key: string, generation: string, value: string) => Promise<boolean>;
}

// Reserve before reading any archive bytes. Failed transfers remain charged.
// The object is shared across all instances, revisions and releases for this UTC day.
export async function reserve(store: Store, id: string, size: number, now = new Date()) {
  const key = "usage/" + now.toISOString().slice(0, 10) + ".json";
  if (!digest.test(id) || !Number.isSafeInteger(size) || size <= 0) throw Error("invalid reservation");
  for (let attempt = 0; attempt < 3; attempt++) {
    const old = await store.read(key, 65536);
    const counts = old ? JSON.parse(new TextDecoder().decode(old.data)) : {};
    if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw Error("invalid ledger");
    let sum = 0;
    for (const [account, amount] of Object.entries(counts)) {
      if (!digest.test(account) || typeof amount !== "number" ||
          !Number.isSafeInteger(amount) || amount < 0) throw Error("invalid usage");
      sum += amount;
    }
    const next = (counts[id] ?? 0) + size;
    if (sum + size > 16 * 1024 * 1024 || next > 1024 * 1024) return false;
    counts[id] = next;
    if (await store.replace(key, old?.generation ?? "0", JSON.stringify(counts))) return true;
  }
  return false;
}

export async function download(config: Config, id: string, store: Store) {
  if (!config.accounts.includes(id)) throw Error("not invited");
  if (!await reserve(store, id, config.bytes)) return null;
  const file = await store.read("releases/" + config.hash + ".jsonl.gz", config.bytes);
  if (!file || file.data.byteLength !== config.bytes || sha(file.data) !== config.hash) {
    throw Error("archive unavailable");
  }
  return file.data;
}
