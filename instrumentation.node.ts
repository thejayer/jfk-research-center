/**
 * Node-only. Loaded from instrumentation.ts after a NEXT_RUNTIME=nodejs
 * check, with webpackIgnore, so Edge/middleware compilation never sees
 * the `http` builtin.
 */

import { ServerResponse } from "http";
import {
  clearHtmlCacheControl,
  peekHtmlCacheControl,
  requestIdFromNodeHeaders,
} from "./lib/html-cache-control";

type NodeResponse = ServerResponse & {
  req?: { headers?: Record<string, unknown> };
};

function htmlCacheControlForResponse(res: NodeResponse): string | undefined {
  return peekHtmlCacheControl(requestIdFromNodeHeaders(res.req?.headers));
}

const originalSetHeader = ServerResponse.prototype.setHeader;
const originalWriteHead = ServerResponse.prototype.writeHead;
const originalEnd = ServerResponse.prototype.end;

ServerResponse.prototype.setHeader = function setHeader(
  this: NodeResponse,
  name: string,
  value: number | string | readonly string[],
) {
  if (String(name).toLowerCase() === "cache-control") {
    const desired = htmlCacheControlForResponse(this);
    if (desired) value = desired;
  }
  return originalSetHeader.call(this, name, value);
};

ServerResponse.prototype.writeHead = function writeHead(
  this: NodeResponse,
  statusCode: number,
  ...rest: unknown[]
) {
  const desired = htmlCacheControlForResponse(this);
  if (desired) originalSetHeader.call(this, "Cache-Control", desired);
  return originalWriteHead.apply(this, [statusCode, ...rest] as never);
};

ServerResponse.prototype.end = function end(
  this: NodeResponse,
  ...args: unknown[]
) {
  const requestId = requestIdFromNodeHeaders(this.req?.headers);
  const desired = peekHtmlCacheControl(requestId);
  if (desired && !this.headersSent) {
    originalSetHeader.call(this, "Cache-Control", desired);
  }
  const result = originalEnd.apply(this, args as never);
  clearHtmlCacheControl(requestId);
  return result;
};
