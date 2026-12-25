/**
 * Canonical agency facet label mapping and raw-value expansion.
 *
 * Raw BigQuery `jfk_records.agency` rows contain synonymous spellings such as
 * "DOS" alongside "Department of State" and four Church Committee variants.
 * Facets display and count under canonical labels, while BigQuery filters
 * expand selected labels back to every known raw spelling.
 */

const AGENCY_ALIAS_GROUPS: ReadonlyArray<{
  canonical: string;
  aliases: readonly string[];
}> = [
  {
    canonical: "Department of State",
    aliases: ["Department of State", "DOS"],
  },
  {
    canonical: "Senate (Church Committee)",
    aliases: [
      "Senate (Church Committee)",
      "U.S. Senate (Church Committee)",
      "Senate",
      "SSCIA",
    ],
  },
];

const RAW_TO_CANONICAL = new Map<string, string>();
const CANONICAL_TO_RAW = new Map<string, readonly string[]>();

for (const group of AGENCY_ALIAS_GROUPS) {
  CANONICAL_TO_RAW.set(group.canonical.toLowerCase(), group.aliases);
  for (const alias of group.aliases) {
    RAW_TO_CANONICAL.set(alias.toLowerCase(), group.canonical);
  }
}

/** Returns the trimmed canonical display label for a raw agency string. */
export function canonicalizeAgencyLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return RAW_TO_CANONICAL.get(trimmed.toLowerCase()) ?? trimmed;
}

/** Sums raw agency facet counts under their canonical display labels. */
export function mergeAgencyCounts(
  rawCounts: Record<string, number>,
): Record<string, number> {
  const merged: Record<string, number> = {};
  for (const [raw, count] of Object.entries(rawCounts)) {
    const label = canonicalizeAgencyLabel(raw);
    if (!label) continue;
    merged[label] = (merged[label] ?? 0) + count;
  }
  return merged;
}

/**
 * Expands canonical or raw selected agency filter values to all known raw
 * spellings (plus the input value itself) for `IN UNNEST(@agencies)` queries.
 */
export function expandAgencyFilterValues(selected: readonly string[]): string[] {
  const expanded = new Set<string>();
  for (const raw of selected) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    expanded.add(trimmed);
    const canonical = canonicalizeAgencyLabel(trimmed);
    expanded.add(canonical);
    const aliases = CANONICAL_TO_RAW.get(canonical.toLowerCase());
    if (aliases) {
      for (const alias of aliases) expanded.add(alias);
    }
  }
  return Array.from(expanded);
}
