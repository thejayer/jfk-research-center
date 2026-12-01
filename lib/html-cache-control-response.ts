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
