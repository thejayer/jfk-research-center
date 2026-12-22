import type { CryptonymEntry } from "./api-types";

export type ArchivalTerm = {
  term: string;
  expansion: string;
  summary: string;
  example?: string;
};

export const CRYPTONYM_DIGRAPH_LABELS: Record<string, string> = {
  AM: "Cuba operations",
  GP: "Assassination-related & executive designations",
  HT: "Mail-opening & technical programs",
  KU: "CIA headquarters components",
  LC: "Security & interrogation programs",
  LI: "Mexico City station operations",
  MH: "Headquarters-run special programs",
  OD: "U.S. government agencies",
  PB: "Country & regional designations",
  ZR: "Special operations & executive projects",
};

export const ARCHIVAL_ABBREVIATIONS: readonly ArchivalTerm[] = [
  {
    term: "RIF",
    expansion: "Record Identification Form",
    summary:
      "The standardized NARA cover sheet attached to each document in the JFK Assassination Records Collection, capturing record number, agency, originator, date, and release status.",
    example: "104-10301-10004",
  },
  {
    term: "NAID",
    expansion: "National Archives Identifier",
    summary:
      "A unique numeric ID assigned by the U.S. National Archives Catalog to a file unit, item, or record series.",
    example: "NAID 193887",
  },
  {
    term: "RG 233",
    expansion: "Record Group 233 (U.S. House of Representatives)",
    summary:
      "The National Archives record group holding records of the House Select Committee on Assassinations (HSCA).",
  },
  {
    term: "RG 272",
    expansion: "Record Group 272 (Warren Commission)",
    summary:
      "The National Archives record group holding records created or collected by the President's Commission on the Assassination of President Kennedy.",
  },
  {
    term: "WC",
    expansion: "Warren Commission",
    summary:
      "President Lyndon B. Johnson's 1963–1964 commission that produced the 888-page Report and 26 volumes of hearings and exhibits.",
  },
  {
    term: "CE",
    expansion: "Commission Exhibit",
    summary:
      "Numbered physical items, photographs, memos, and reports entered into evidence by the Warren Commission.",
    example: "CE-399",
  },
  {
    term: "CD",
    expansion: "Commission Document",
    summary:
      "Internal investigative reports, agency submissions, and memoranda logged by the Warren Commission staff without necessarily being printed in the 26 exhibit volumes.",
  },
  {
    term: "HSCA",
    expansion: "House Select Committee on Assassinations",
    summary:
      "Congressional committee (1976–1979) that re-examined the assassinations of President Kennedy and Dr. Martin Luther King Jr.",
  },
  {
    term: "ARRB",
    expansion: "Assassination Records Review Board",
    summary:
      "Independent five-member federal board (1994–1998) created by the JFK Records Act to review agency postponement claims and declassify records.",
  },
  {
    term: "NARA",
    expansion: "National Archives and Records Administration",
    summary:
      "The federal agency that maintains the JFK Assassination Records Collection and publishes official declassified releases.",
  },
  {
    term: "201 File",
    expansion: "CIA Personality File",
    summary:
      "A CIA central registry dossier opened on an individual of operational, intelligence, or counterintelligence interest.",
    example: "201-289248",
  },
  {
    term: "OCR",
    expansion: "Optical Character Recognition",
    summary:
      "Machine-read text extracted from scanned paper or microfiche pages. OCR makes historical scans searchable but can contain misread characters.",
  },
  {
    term: "TSBD",
    expansion: "Texas School Book Depository",
    summary:
      "Seven-story warehouse at 411 Elm Street overlooking Dealey Plaza in Dallas, Texas, where Lee Harvey Oswald worked in November 1963.",
  },
  {
    term: "JMWAVE",
    expansion: "CIA Miami Station (1961–1968)",
    summary:
      "The CIA's large covert operations station in southern Florida focused on Cuba-related intelligence and operations during the 1960s.",
  },
];

export function cryptonymDigraph(
  cryptonym: string,
): { code: string; label: string } | null {
  const normalized = cryptonym.trim().toUpperCase();
  if (normalized.length < 2) return null;
  const code = normalized.slice(0, 2);
  if (!Object.hasOwn(CRYPTONYM_DIGRAPH_LABELS, code)) return null;
  return { code, label: CRYPTONYM_DIGRAPH_LABELS[code]! };
}

export function filterCryptonyms(
  entries: readonly CryptonymEntry[],
  opts: {
    query?: string;
    status?: "all" | CryptonymEntry["status"];
    digraph?: string;
  },
): CryptonymEntry[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const status = opts.status ?? "all";
  const digraph = (opts.digraph ?? "all").toUpperCase();

  return entries.filter((entry) => {
    if (status !== "all" && entry.status !== status) return false;
    if (digraph !== "ALL") {
      const entryDigraph = entry.cryptonym.slice(0, 2).toUpperCase();
      if (entryDigraph !== digraph) return false;
    }
    if (!q) return true;
    const hay = [
      entry.cryptonym,
      entry.meaning,
      entry.firstPublicSource ?? "",
      entry.notes ?? "",
      entry.relatedEntityIds.join(" "),
      cryptonymDigraph(entry.cryptonym)?.label ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function filterArchivalTerms(
  terms: readonly ArchivalTerm[],
  query = "",
): ArchivalTerm[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...terms];
  return terms.filter((item) => {
    const hay = `${item.term} ${item.expansion} ${item.summary} ${item.example ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}
