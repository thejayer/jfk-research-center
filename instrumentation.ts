/**
 * Bind the HTML Cache-Control request context in the Node server before
 * traffic is accepted. The import is nested in the nodejs runtime check so
 * Edge webpack DCE never sees `node:http`.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { bindHtmlCacheControlContext } = await import(
      "./lib/html-cache-control-response"
    );
    bindHtmlCacheControlContext();
  }
}
