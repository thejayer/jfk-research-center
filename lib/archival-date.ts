/**
 * Filters known NARA/Excel sentinel placeholder dates so undated records
 * never render, sort, facet, or cite as 1900-01-01 or 2000-01-01.
 */
export function normalizeArchivalDate(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const datePrefix = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    if (!Number.isFinite(year) || year < 1900) return null;
    if (datePrefix === "1900-01-01" || datePrefix === "2000-01-01") {
      return null;
    }
  }

  return trimmed;
}

/**
 * BigQuery SQL expression that converts null or placeholder archival dates
 * (<= 1900-01-01 or = 2000-01-01) to NULL DATE for sorting, filtering, and facets.
 */
export function cleanSqlDateExpr(columnExpr: string): string {
  return `CASE WHEN ${columnExpr} IS NULL OR ${columnExpr} <= DATE '1900-01-01' OR ${columnExpr} = DATE '2000-01-01' THEN CAST(NULL AS DATE) ELSE ${columnExpr} END`;
}
