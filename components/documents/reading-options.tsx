"use client";

import { useState, type ReactNode } from "react";
import styles from "./document-reader.module.css";

export function ReadingOptions({ children, hasText }: { children: ReactNode; hasText: boolean }) {
  const [large, setLarge] = useState(false);
  return (
    <div id="reader" className={styles.reading} data-large={large} tabIndex={-1}>
      {hasText && (
        <div className={styles.readingOptions}>
          <span>Transcript size</span>
          <button type="button" aria-pressed={large} onClick={() => setLarge(!large)}>
            Larger text
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
