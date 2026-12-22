import type { DocumentDetail, MentionExcerpt, OcrPage } from "./api-types";
import { documentReaderHref } from "./document-reader";
import {
  documentCitationRequirement,
  documentAskExcerptLimit,
  documentAskPassageLimit,
  refusalCitationRequirement,
  stopWords,
} from "./constants";
import { validateAskDraft, type AskDraftValidationIssue } from "./ask-guardrails";

export type DocumentAskCitation = {
  id: string;
  label: string;
  href: string;
  excerpt: string;
};

export type DocumentAskPromptInput = {
  question: string;
  documentId: string;
  documentTitle: string;
  retrievedDocumentIds: readonly string[];
  metadataContext: readonly string[];
  passages: readonly DocumentAskCitation[];
};

export type DocumentAskAnswer = {
  status: "answer" | "refusal";
  answer: string;
  citations: readonly DocumentAskCitation[];
  validationIssues: readonly AskDraftValidationIssue[];
};

type DocumentAskSource = {
  doc: DocumentDetail;
  mentions: readonly MentionExcerpt[];
  question: string;
  loadedPage?: OcrPage | null;
};

/**
 * Builds the deterministic, document-only context used by the local ask panel.
 *
 * The returned input contains only the current document id, metadata strings,
 * and OCR passages already loaded for the document page. It does not broaden
 * retrieval to corpus search, semantic search, topics, or related records.
 */
export function buildDocumentAskPromptInput({
  doc,
  mentions,
  question,
  loadedPage,
}: DocumentAskSource): DocumentAskPromptInput {
  const normalizedQuestion = question.trim();
  const tokens = tokenize(normalizedQuestion);
  const useDefaultPassages = isGenericPassageQuestion(normalizedQuestion);
  const rankedPassages = askPassages(doc, mentions, loadedPage)
    .map((mention) => ({
      mention,
      score: scoreMention(mention, tokens),
    }))
    .filter((item) =>
      tokens.length > 0 && !useDefaultPassages
        ? item.score > 0
        : item.mention.source === "ocr",
    )
    .sort((a, b) => b.score - a.score || mentionOrder(a.mention) - mentionOrder(b.mention))
    .slice(0, documentAskPassageLimit)
    .map(({ mention }) => mentionCitation(mention, doc.id, tokens));

  return {
    question: normalizedQuestion,
    documentId: doc.id,
    documentTitle: doc.title,
    retrievedDocumentIds: [doc.id],
    metadataContext: metadataContext(doc, loadedPage),
    passages: rankedPassages,
  };
}

/**
 * Produces a scoped local answer or uncited refusal from current-document data.
 *
 * This helper is intentionally deterministic. It proves the document-level ask
 * contract and guardrail wiring before any model-backed `/ask` endpoint exists.
 */
export function answerDocumentQuestion(input: DocumentAskSource): DocumentAskAnswer {
  const promptInput = buildDocumentAskPromptInput(input);
  if (!promptInput.question) {
    return refusal(
      "Ask a question about this record. The panel will only use this document's metadata and OCR passages.",
      promptInput.retrievedDocumentIds,
    );
  }

  const metadataHit = metadataSupportsQuestion(
    promptInput.metadataContext,
    promptInput.question,
  );
  const hasEvidence = promptInput.passages.length > 0 || metadataHit;

  if (!hasEvidence) {
    return refusal(
      "I cannot answer that from this record's metadata and the OCR page currently loaded. This panel does not search the rest of the file.",
      promptInput.retrievedDocumentIds,
    );
  }

  const citations = promptInput.passages.length > 0
    ? promptInput.passages
    : [
        {
          id: promptInput.documentId,
          label: "Document metadata",
          href: "#metadata",
          excerpt: promptInput.metadataContext[0] ?? promptInput.documentTitle,
        },
      ];
  const leadEvidence = citations[0];
  const answer =
    `Within this document, the strongest available evidence is: "${leadEvidence.excerpt}" ` +
    `This is a document-scoped answer for ${promptInput.documentTitle}, not a corpus-wide conclusion. ` +
    `[doc:${promptInput.documentId}]`;
  const validationIssues = validateAskDraft({
    answer,
    retrievedDocumentIds: promptInput.retrievedDocumentIds,
    expectedBehavior: "answer_with_citations",
    citationRequirement: documentCitationRequirement,
  });

  return {
    status: "answer",
    answer,
    citations,
    validationIssues,
  };
}

function refusal(
  answer: string,
  retrievedDocumentIds: readonly string[],
): DocumentAskAnswer {
  return {
    status: "refusal",
    answer,
    citations: [],
    validationIssues: validateAskDraft({
      answer,
      retrievedDocumentIds,
      expectedBehavior: "refuse",
      citationRequirement: refusalCitationRequirement,
    }),
  };
}

function metadataContext(
  doc: DocumentDetail,
  loadedPage?: OcrPage | null,
): string[] {
  // When a page is on screen, the loaded text is a passage — not metadata.
  // The SSR ocrExcerpt is the first (or requested) page and goes stale
  // after a client page turn.
  const excerpt = loadedPage === undefined ? doc.ocrExcerpt : null;
  return [
    doc.title,
    doc.description,
    doc.agency,
    doc.recordGroup,
    doc.collectionName,
    doc.citation,
    excerpt,
  ].filter((value): value is string => Boolean(value?.trim()));
}

function metadataSupportsQuestion(
  metadata: readonly string[],
  question: string,
): boolean {
  if (isGenericSourceQuestion(question)) return metadata.length > 0;
  const tokens = tokenize(question);
  if (tokens.length === 0) return metadata.length > 0;
  return metadata.some((value) => scoreText(value, tokens) > 0);
}

function askPassages(
  doc: DocumentDetail,
  mentions: readonly MentionExcerpt[],
  loadedPage?: OcrPage | null,
): MentionExcerpt[] {
  if (loadedPage !== undefined) {
    if (!loadedPage?.text.trim()) return [];
    return [
      {
        id: `loaded-page-${loadedPage.chunkOrder ?? "current"}`,
        documentId: doc.id,
        documentTitle: doc.title,
        documentHref: documentReaderHref(doc.id, loadedPage.chunkOrder ?? null),
        excerpt: loadedPage.text,
        matchedTerms: [],
        confidence: "high",
        source: "ocr",
        pageLabel: loadedPage.pageLabel,
        chunkOrder: loadedPage.chunkOrder,
      },
    ];
  }
  return mentions.filter((mention) => mention.source === "ocr");
}

function mentionCitation(
  mention: MentionExcerpt,
  documentId: string,
  tokens: readonly string[],
): DocumentAskCitation {
  return {
    id: documentId,
    label:
      mention.pageLabel && mention.chunkOrder != null
        ? `${mention.pageLabel} (chunk ${mention.chunkOrder})`
        : mention.chunkOrder != null
          ? `OCR page ${mention.chunkOrder}`
          : mention.pageLabel ?? "Loaded OCR page",
    href:
      mention.chunkOrder != null
        ? documentReaderHref(documentId, mention.chunkOrder)
        : "#ocr-text",
    excerpt: compactText(mention.excerpt, tokens),
  };
}

function scoreMention(mention: MentionExcerpt, tokens: readonly string[]): number {
  const haystack = [
    mention.excerpt,
    mention.pageLabel,
    mention.source,
    ...mention.matchedTerms,
  ].join(" ");
  const tokenScore = scoreText(haystack, tokens);
  if (tokens.length > 0 && tokenScore === 0) return 0;
  return tokenScore + (mention.source === "ocr" ? 0.25 : 0);
}

function scoreText(value: string, tokens: readonly string[]): number {
  const words = new Set(value.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  return tokens.reduce(
    (score, token) => score + (words.has(token) ? 1 : 0),
    0,
  );
}

function tokenize(value: string): string[] {
  const tokens = value
    .toLowerCase()
    .match(/[a-z0-9]{3,}/g);
  if (!tokens) return [];
  return Array.from(new Set(tokens.filter((token) => !stopWords.has(token))));
}

function isGenericPassageQuestion(question: string): boolean {
  return /\b(loaded passage|passage|ocr|most relevant|relevant passage)\b/i.test(
    question,
  );
}

function isGenericSourceQuestion(question: string): boolean {
  return /\b(source details|metadata|citation|verify|source)\b/i.test(question);
}

function mentionOrder(mention: MentionExcerpt): number {
  return mention.chunkOrder ?? Number.MAX_SAFE_INTEGER;
}

function compactText(value: string, tokens: readonly string[] = []): string {
  const compact = value.replace(/\s+/g, " ").trim();
  if (compact.length <= documentAskExcerptLimit) return compact;

  let matchIndex = -1;
  if (tokens.length > 0) {
    const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const match = new RegExp(`\\b(?:${escaped.join("|")})\\b`, "i").exec(compact);
    if (match) matchIndex = match.index;
  }

  if (matchIndex < 0 || matchIndex < documentAskExcerptLimit * 0.6) {
    const cut = compact.slice(0, documentAskExcerptLimit - 1);
    const lastSpace = cut.lastIndexOf(" ");
    return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trimEnd()}...`;
  }

  const windowSize = documentAskExcerptLimit - 6;
  const half = Math.floor(windowSize / 2);
  let start = Math.max(0, matchIndex - half);
  let end = Math.min(compact.length, start + windowSize);
  if (end - start < windowSize) {
    start = Math.max(0, end - windowSize);
  }
  if (start > 0) {
    const nextSpace = compact.indexOf(" ", start);
    if (nextSpace >= 0 && nextSpace < matchIndex) start = nextSpace + 1;
  }
  if (end < compact.length) {
    const prevSpace = compact.lastIndexOf(" ", end);
    if (prevSpace > matchIndex) end = prevSpace;
  }
  const prefix = start > 0 ? "..." : "";
  const suffix = end < compact.length ? "..." : "";
  return `${prefix}${compact.slice(start, end).trim()}${suffix}`;
}
