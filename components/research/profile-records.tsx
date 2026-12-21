"use client";

import Link from "next/link";
import { useState } from "react";
import type { DocumentCard } from "@/lib/api-types";
import { recordIdentifier } from "@/lib/record-identifier";
import { SaveResearchButton } from "./save-research-button";
import styles from "./profile.module.css";

export function ProfileRecords({ documents }: { documents: DocumentCard[] }) {
  const [query, setQuery] = useState("");
  const [textOnly, setTextOnly] = useState(false);
  const term = query.trim().toLowerCase();
  const rows = documents.filter(doc => (!textOnly || doc.hasOcr) &&
    (!term || [doc.title, doc.agency, doc.id, doc.naid && recordIdentifier(doc.naid),
      doc.dateLabel, doc.documentType, ...doc.tags]
      .some(value => value?.toLowerCase().includes(term))));
  return (
    <div className={styles.records}>
      <div className={styles.filters}>
        <label>Filter these records
          <input type="search" placeholder="Title, agency, date or ID" value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
        <label><input type="checkbox" checked={textOnly}
          onChange={event => setTextOnly(event.target.checked)} /> OCR available only</label>
        <span role="status">{rows.length} of {documents.length} shown</span>
        {(query || textOnly) && <button type="button" onClick={() => {
          setQuery("");
          setTextOnly(false);
        }}>Reset</button>}
      </div>
      {!rows.length && <p>No records in this selection match. Reset the filters or search the full archive.</p>}
      <ol>
        {rows.map(doc => {
          const identifier = doc.naid ? recordIdentifier(doc.naid) : doc.id;
          return (
            <li key={doc.id}>
              <div className={styles.identity}>
                <span>{identifier}</span>
                <span>{doc.dateLabel ?? "Date unknown"}</span>
              </div>
              <div>
                <div className={styles.meta}>
                  {[doc.agency, doc.documentType, doc.hasOcr ? "OCR available" : "Metadata only"].filter(Boolean).join(" · ")}
                </div>
                <Link href={doc.href} prefetch={false}>{doc.title}</Link>
                {doc.snippet && <p>{doc.snippet}</p>}
              </div>
              <SaveResearchButton compact item={{ type: "document", sourceId: doc.id,
                title: doc.title, href: doc.href, context: identifier }} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
