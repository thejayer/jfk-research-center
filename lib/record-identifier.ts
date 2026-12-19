// The legacy naid API field may contain a RIF, a local key or a catalog ID.
// Keep its value intact for links and bookmarks.
export function identifierLabel(value: string) {
  if (/^\d+$/.test(value)) return "NAID";
  if (/^\d{3}-\d{5}-\d{5}$/.test(value)) return "RIF";
  if (value.startsWith("ps-")) return "Report ID";
  return "Record ID";
}

export function recordIdentifier(value: string): string {
  return `${identifierLabel(value)} ${value}`;
}
