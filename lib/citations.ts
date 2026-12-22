import { identifierLabel, recordIdentifier } from "./record-identifier";
import { normalizeHttpUrl } from "./safe-url";
/**
 * Citation formatter for archival records. Generates Bluebook, Chicago, and
 * APA formats from document metadata. Used by the Cite button on document
 * pages.
 *
 * Citations reference the National Archives Catalog by NAID. For documents
 * whose canonical citation is tracked in `citation_registry` (the top-level
 * sources like the Warren Commission Report), prefer a hand-curated row
 * over the generated form — this formatter is the fallback for the long
 * tail of individual records.
 */

export type CitationFormats = {
  bluebook: string;
  chicago: string;
  apa: string;
  bibtex: string;
};

export type CitationInput = {
  title: string;
  naid: string;
  agency?: string | null;
  recordGroup?: string | null;
  collectionName?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  sourceUrl?: string | null;
  /**
   * Warehouse chunk_order (0 is the first OCR page). When set, the
   * citation deep-links via ?chunk=N#chunk-N and references the
   * passage by archival pageLabel + chunk when available, or
   * "at ¶ N" (Bluebook), "chunk N" (Chicago / APA) otherwise.
   */
  chunkOrder?: number | null;
  /** Archival page label for the cited passage, e.g. "p. 42". */
  pageLabel?: string | null;
  /** Public-facing site URL used when chunkOrder anchors a deep link. */
  siteUrl?: string | null;
};

export function formatCitation(doc: CitationInput): CitationFormats {
  const year =
    yearFrom(doc.startDate) ?? yearFrom(doc.endDate) ?? "n.d.";
  const author =
    doc.agency ?? doc.recordGroup ?? "U.S. National Archives";
  const collection =
    doc.collectionName ??
    "John F. Kennedy Assassination Records Collection";
  const archivesUrl =
    doc.sourceUrl ??
    (identifierLabel(doc.naid) === "NAID"
      ? `https://catalog.archives.gov/id/${doc.naid}`
      : doc.siteUrl ?? "");
  const rgSuffix = doc.recordGroup ? `, ${doc.recordGroup}` : "";
  const title = stripTrailingPeriod(doc.title);

  const hasChunk = doc.chunkOrder != null && Number.isFinite(doc.chunkOrder);
  const cleanPageLabel = doc.pageLabel?.trim() || null;
  const chunkQuery = hasChunk ? `?chunk=${doc.chunkOrder}` : "";
  const chunkAnchor = hasChunk ? `#chunk-${doc.chunkOrder}` : "";
  const deepUrl = hasChunk && doc.siteUrl
    ? `${stripTrailingSlash(doc.siteUrl)}${chunkQuery}${chunkAnchor}`
    : null;
  const blueChunk = hasChunk
    ? cleanPageLabel
      ? `, at ${cleanPageLabel} (chunk ${doc.chunkOrder})`
      : `, at ¶ ${doc.chunkOrder}`
    : "";
  const chicagoChunk = hasChunk
    ? cleanPageLabel
      ? `, ${cleanPageLabel} (chunk ${doc.chunkOrder})`
      : `, chunk ${doc.chunkOrder}`
    : "";
  const apaChunk = hasChunk
    ? cleanPageLabel
      ? `, ${cleanPageLabel}, chunk ${doc.chunkOrder}`
      : `, chunk ${doc.chunkOrder}`
    : "";
  const noteLocator = hasChunk
    ? cleanPageLabel
      ? `${cleanPageLabel} (chunk ${doc.chunkOrder})`
      : `chunk ${doc.chunkOrder}`
    : null;
  const href = deepUrl ?? archivesUrl;
  const idType = identifierLabel(doc.naid);
  const recId = recordIdentifier(doc.naid);

  if (idType === "Report ID") {
    return {
      bluebook: `${author}, ${title} (${year})${blueChunk}. ${href}`.trim(),
      chicago: `${author}. ${year}. ${title}${chicagoChunk}. ${href}`.trim(),
      apa: `${author}. (${year}). ${title}${apaChunk}. ${href}`.trim(),
      bibtex: formatBibtexEntry({
        entryType: "techreport",
        key: bibtexKey(doc.naid, year),
        title,
        author,
        year: year === "n.d." ? null : year,
        howpublished: recId,
        institution: author,
        url: href,
        note: noteLocator,
      }),
    };
  }

  const bluebook =
    `${title}, ${recId} (${year})${rgSuffix}${blueChunk}, ` +
    `${collection}, U.S. National Archives${href ? `, ${href}` : ""}.`;

  const chicago =
    `${author}. ${year}. "${title}." ${recId}${chicagoChunk}. ` +
    `${collection}, U.S. National Archives.${href ? ` ${href}.` : ""}`;

  const apa =
    `${author}. (${year}). ${title} [${recId}${apaChunk}]. ` +
    `${collection}. U.S. National Archives.${href ? ` ${href}` : ""}`;

  const bibtex = formatBibtexEntry({
    entryType: "misc",
    key: bibtexKey(doc.naid, year),
    title,
    author,
    year: year === "n.d." ? null : year,
    howpublished: `${recId}${rgSuffix}, ${collection}, U.S. National Archives`,
    url: href,
    note: noteLocator,
  });

  return { bluebook, chicago, apa, bibtex };
}

function formatBibtexEntry(input: {
  entryType: "techreport" | "misc";
  key: string;
  title: string;
  author: string;
  year: string | null;
  howpublished: string;
  institution?: string;
  url: string;
  note: string | null;
}): string {
  const fields: string[] = [
    `  title = {${escapeBibtex(input.title)}}`,
    `  author = {${escapeBibtex(input.author)}}`,
  ];
  if (input.year) fields.push(`  year = {${escapeBibtex(input.year)}}`);
  if (input.institution) {
    fields.push(`  institution = {${escapeBibtex(input.institution)}}`);
  }
  fields.push(`  howpublished = {${escapeBibtex(input.howpublished)}}`);
  if (input.note) fields.push(`  note = {${escapeBibtex(input.note)}}`);
  const safeUrl = sanitizeBibtexUrl(input.url);
  if (safeUrl) fields.push(`  url = {${safeUrl}}`);
  return `@${input.entryType}{${input.key},\n${fields.join(",\n")}\n}`;
}

function bibtexKey(id: string, year: string): string {
  const cleanId = id
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "record";
  const cleanYear = year.replace(/[^a-z0-9]+/gi, "").toLowerCase() || "nd";
  return `jfk_${cleanId}_${cleanYear}`;
}

function escapeBibtex(value: string): string {
  return value.replace(/[\\{}%&$#_]/g, (char) => {
    if (char === "\\") return "\\textbackslash{}";
    return `\\${char}`;
  });
}

function sanitizeBibtexUrl(url: string): string {
  const normalized = normalizeHttpUrl(url);
  if (!normalized) return "";
  // Preserve `%` for standard percent-encoded URLs inside \url{...}/biblatex.
  return normalized.replace(/[\\{}\r\n]+/g, "").trim();
}

function stripTrailingSlash(s: string): string {
  return s.endsWith("/") ? s.slice(0, -1) : s;
}

function yearFrom(date: string | null | undefined): string | null {
  if (!date) return null;
  const m = /^(\d{4})/.exec(date);
  return m ? m[1]! : null;
}

function stripTrailingPeriod(s: string): string {
  return s.endsWith(".") ? s.slice(0, -1) : s;
}
