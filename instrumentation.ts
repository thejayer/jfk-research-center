/**
 * Intentionally empty. The HTML Cache-Control Node patch is applied from
 * server pages via lib/html-cache-control-apply.ts so Edge/middleware
 * webpack never sees the http builtin.
 */
export async function register(): Promise<void> {}
