const NOT_FOUND_DIGEST = "NEXT_HTTP_ERROR_FALLBACK;404";

/**
 * `?from=` document requests skip the HTML cache boundary, so a missing
 * id must call `notFound()` instead of rendering a 200 archive-not-found
 * body.
 */
export function missingDocumentFromParamForcesNotFound(
  from: string | string[] | undefined,
): boolean {
  return from !== undefined;
}

/** HTTP status encoded in a Next.js `notFound()` throw, else null. */
export function htmlNotFoundStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return null;
  }
  const digest = String((error as { digest?: unknown }).digest);
  if (digest === NOT_FOUND_DIGEST || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) {
    return 404;
  }
  return null;
}
