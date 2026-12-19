"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DocumentCard, EntityCard, MentionExcerpt, OcrPage } from "@/lib/api-types";
import { mentionsOnPage } from "@/lib/reader-mentions";

type DocumentReaderState = {
  currentPage: OcrPage | null;
  pageMentions: MentionExcerpt[] | null;
  setCurrentPage: (page: OcrPage | null) => void;
};

const DocumentReaderContext = createContext<DocumentReaderState | null>(null);

export function DocumentReaderProvider({
  initialPage,
  record,
  entities,
  children,
}: {
  initialPage: OcrPage | null;
  record?: Pick<DocumentCard, "id" | "title">;
  entities?: EntityCard[];
  children: ReactNode;
}) {
  const [currentPage, setCurrentPage] = useState<OcrPage | null>(initialPage);
  const value = useMemo(
    () => ({
      currentPage,
      setCurrentPage,
      // On the initial chunk retain the original warehouse confidence.
      pageMentions: !currentPage && initialPage ? []
        : currentPage && currentPage.chunkOrder !== initialPage?.chunkOrder
        ? (record && entities ? mentionsOnPage(record, entities, currentPage) : [])
        : null,
    }),
    [currentPage, initialPage, record, entities],
  );
  return (
    <DocumentReaderContext.Provider value={value}>
      {children}
    </DocumentReaderContext.Provider>
  );
}

export function useDocumentReaderState(): DocumentReaderState | null {
  return useContext(DocumentReaderContext);
}
