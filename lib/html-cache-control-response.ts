/**
 * Server-only. Binds this Node request's ServerResponse so the page can
 * write Cache-Control after the render outcome is known, without a
 * process-wide ServerResponse prototype patch or a request-id map.
 *
 * The ALS lives on globalThis so the instrumentation bundle and the page
 * bundle share one instance (webpack otherwise duplicates the module).
 *
 * Do not import from middleware or client components.
 */

import "server-only";
import { AsyncLocalStorage, AsyncResource } from "node:async_hooks";
import { Server, type ServerResponse } from "node:http";

type HtmlCacheResponseStore = {
  res: ServerResponse;
};

type HtmlCacheGlobal = {
  als: AsyncLocalStorage<HtmlCacheResponseStore>;
  bound: boolean;
};

const GLOBAL_KEY = "__jfkHtmlCacheControl";

function htmlCacheGlobal(): HtmlCacheGlobal {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: HtmlCacheGlobal;
  };
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      als: new AsyncLocalStorage<HtmlCacheResponseStore>(),
      bound: false,
    };
  }
  return g[GLOBAL_KEY];
}

export function bindHtmlCacheControlContext(): void {
  const state = htmlCacheGlobal();
  if (state.bound) return;
  state.bound = true;

  const originalEmit = Server.prototype.emit;
  Server.prototype.emit = function emit(
    this: Server,
    event: string | symbol,
    ...args: unknown[]
  ) {
    if (event === "request" && args.length >= 2) {
      const res = args[1];
      if (res && typeof res === "object") {
        const resource = new AsyncResource("jfk-html-cache-control");
        return resource.runInAsyncScope(() =>
          state.als.run({ res: res as ServerResponse }, () =>
            originalEmit.apply(this, [event, ...args] as never),
          ),
        ) as boolean;
      }
    }
    return originalEmit.apply(this, [event, ...args] as never) as boolean;
  };
}

export function setHtmlResponseCacheControl(cacheControl: string): boolean {
  const store = htmlCacheGlobal().als.getStore();
  if (!store || store.res.headersSent) return false;
  store.res.setHeader("Cache-Control", cacheControl);
  return true;
}

/**
 * Pin the HTTP status before Next.js flushes a successful page render.
 * Used for missing archival records: render the 404 UI as HTML (so crawlers
 * see the heading) without throwing notFound(), which in this App Router
 * setup sends the body as an RSC payload with no <h1>.
 */
export function setHtmlResponseStatus(status: number): boolean {
  const store = htmlCacheGlobal().als.getStore();
  if (!store || store.res.headersSent) return false;
  lockResponseStatus(store.res, status);
  return true;
}

type LockedResponse = ServerResponse & { __jfkLockedStatus?: number };

function lockResponseStatus(res: ServerResponse, status: number): void {
  const locked = res as LockedResponse;
  if (locked.__jfkLockedStatus != null) {
    locked.__jfkLockedStatus = status;
    if (status === 404) locked.statusMessage = "Not Found";
    return;
  }
  locked.__jfkLockedStatus = status;
  locked.statusCode = status;
  if (status === 404) locked.statusMessage = "Not Found";

  Object.defineProperty(res, "statusCode", {
    configurable: true,
    enumerable: true,
    get: () => locked.__jfkLockedStatus ?? status,
    set: (next: number) => {
      if (typeof next === "number" && next >= 500) {
        locked.__jfkLockedStatus = next;
      }
    },
  });

  const originalWriteHead = res.writeHead.bind(res);
  res.writeHead = ((
    defaultStatus?: unknown,
    ...rest: unknown[]
  ) => {
    const current = locked.__jfkLockedStatus ?? status;
    if (typeof defaultStatus === "number") {
      const next = defaultStatus >= 500 ? defaultStatus : current;
      return originalWriteHead(next, ...(rest as []));
    }
    return originalWriteHead(defaultStatus as never, ...(rest as []));
  }) as ServerResponse["writeHead"];
}
