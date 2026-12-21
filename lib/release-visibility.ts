import type { ReleaseHistoryEntry } from "./api-types";

// A standalone report has a synthetic source marker but no release strip.
export function hasVisibleReleases(entries: readonly Pick<ReleaseHistoryEntry, "releaseSet">[]) {
  return entries.some(entry => entry.releaseSet !== "primary-source");
}
