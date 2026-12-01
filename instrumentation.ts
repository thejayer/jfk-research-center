/**
 * Node-only Cache-Control patch lives in instrumentation.node.ts so webpack
 * never sees `node:http` while compiling middleware or the Edge runtime.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  await import(/* webpackIgnore: true */ "./instrumentation.node");
}
