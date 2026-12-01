/**
 * Read path for jfk_curated.entity_topic_counts (sql/52).
 *
 * The table is a manual warehouse apply. When it is missing, entity pages
 * must omit related-topic chips and must not retry the missing table on
 * every request or fall back to per-collection COUNT(*) joins.
 */

import {
  isBigQueryBytesBilledExceeded,
  isBigQueryNotFound,
} from "./bigquery-errors";

export const ENTITY_TOPIC_COUNTS_TTL_MS = 15 * 60 * 1000;

export type EntityTopicCountRow = {
  slug: string;
  n: number;
};

export type EntityTopicCountsRead = {
  rows: EntityTopicCountRow[];
  unavailable: boolean;
};

type QueryFn = <T>(
  sql: string,
  params?: Record<string, unknown>,
) => Promise<T[]>;

let unavailableUntil = 0;

/**
 * Returns true while a recent missing-table (or bytes-cap) miss is cached.
 */
export function isEntityTopicCountsTableUnavailable(now = Date.now()): boolean {
  return now < unavailableUntil;
}

/**
 * Cache a missing-table miss for ENTITY_TOPIC_COUNTS_TTL_MS.
 */
export function markEntityTopicCountsTableUnavailable(now = Date.now()): void {
  unavailableUntil = now + ENTITY_TOPIC_COUNTS_TTL_MS;
}

/** Clears the not-found cache. Used by tests. */
export function resetEntityTopicCountsCacheForTests(): void {
  unavailableUntil = 0;
}

/**
 * Loads per-topic document counts for one entity from the precomputed table.
 *
 * @returns Rows with n > 0, or empty rows with unavailable=true when the
 *   table is missing / recently missed.
 */
export async function readEntityTopicCounts(
  queryFn: QueryFn,
  sql: string,
  slug: string,
  now = Date.now(),
): Promise<EntityTopicCountsRead> {
  if (isEntityTopicCountsTableUnavailable(now)) {
    return { rows: [], unavailable: true };
  }
  try {
    const rows = await queryFn<EntityTopicCountRow>(sql, { slug });
    return {
      rows: rows
        .map((row) => ({
          slug: row.slug,
          n: Number(row.n) || 0,
        }))
        .filter((row) => row.slug && row.n > 0),
      unavailable: false,
    };
  } catch (error) {
    if (isBigQueryNotFound(error) || isBigQueryBytesBilledExceeded(error)) {
      console.warn(
        "[warehouse] entity_topic_counts unavailable; related topics empty (no mvp COUNT fallback)",
      );
      markEntityTopicCountsTableUnavailable(now);
      return { rows: [], unavailable: true };
    }
    throw error;
  }
}
