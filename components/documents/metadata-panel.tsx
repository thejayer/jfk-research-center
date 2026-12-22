import { identifierLabel } from "@/lib/record-identifier";
import type { DocumentDetail } from "@/lib/api-types";
import { ReportErrorLink } from "@/components/corrections/report-error-link";
import { formatArchivalPageCount } from "@/lib/document-reader";
import { formatDateRange, formatNumber } from "@/lib/format";
import styles from "./document-reader.module.css";

export function MetadataPanel({ doc }: { doc: DocumentDetail }) {
  const pages = formatArchivalPageCount({
    pageCount: doc.pageCount,
    lastPageLabel: doc.ocrLastPageLabel,
  });
  const naraTitle =
    doc.sourceTitle && doc.sourceTitle !== doc.title ? doc.sourceTitle : null;
  const dateRange = formatDateRange(doc.startDate, doc.endDate);
  const allRows: Array<[string, string | null | undefined]> = [
    [identifierLabel(doc.naid), doc.naid],
    ["NARA title", naraTitle],
    ["Record Group", doc.recordGroup],
    ["Collection", doc.collectionName],
    ["Agency", doc.agency],
    ["Document Type", doc.documentType],
    ["Date", doc.dateLabel],
    ["Date Range", dateRange && dateRange !== doc.dateLabel ? dateRange : null],
    [pages?.label ?? "Pages", pages?.value ?? null],
    [
      "Pages released",
      doc.pagesReleased != null && doc.pagesReleased >= 0
        ? doc.pageCount != null && doc.pageCount > 0 && doc.pagesReleased !== doc.pageCount
          ? `${formatNumber(doc.pagesReleased)} of ${formatNumber(doc.pageCount)}`
          : formatNumber(doc.pagesReleased)
        : null,
    ],
    ["Release status", doc.withholdingStatus],
    ["Text chunks", doc.chunkCount ? formatNumber(doc.chunkCount) : null],
    ["Has OCR", doc.hasOcr ? "Yes" : "No"],
  ];
  const rows = allRows.filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );

  return (
    <aside
      aria-label="Document metadata"
      className={styles.metadataPanel}
    >
      <div className="eyebrow" style={{ marginBottom: 14 }}>
        Archival metadata
      </div>
      <dl className={styles.metadataList}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.metadataRow}>
            <dt className={`muted ${styles.metadataKey}`}>
              {k}
            </dt>
            <dd
              className={`${styles.metadataValue} ${
                k === identifierLabel(doc.naid) || k === "Pages" || k === "Pages released" || k === "Archival pages" || k === "OCR Chunks" || k === "Text chunks" ? "num" : ""
              }`}
            >
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <ReportErrorLink surface="document_metadata" targetId={doc.id} />
      </div>
    </aside>
  );
}
