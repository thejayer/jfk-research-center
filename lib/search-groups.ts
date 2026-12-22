import type { CaseTimelineEvent, OpenQuestionsTopicCard } from "./api-types";
import { OCR_LOOKUP_STOPWORDS } from "./search-tokens";

const EXTRA_STOPWORDS = new Set(["of", "in", "on", "at", "to", "by", "as", "or", "is", "it", "an", "be", "no", "so"]);

function queryTokens(q: string): string[] {
  const matches = q.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  return Array.from(
    new Set(matches.filter((t) => !OCR_LOOKUP_STOPWORDS.has(t) && !EXTRA_STOPWORDS.has(t))),
  );
}

function eventYear(event: CaseTimelineEvent): number | null {
  const year = Number(event.date.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

export function filterTimelineEventsForSearch(
  events: readonly CaseTimelineEvent[],
  input: {
    q: string;
    entities?: readonly string[];
    topics?: readonly string[];
    graphMatch?: boolean;
    yearFrom?: number | null;
    yearTo?: number | null;
  },
): CaseTimelineEvent[] {
  const qNorm = input.q.trim().toLowerCase();
  const tokens = queryTokens(qNorm);
  const entities = input.entities ?? [];
  const topics = input.topics ?? [];

  const matched = events.filter((event) => {
    const year = eventYear(event);
    if (typeof input.yearFrom === "number" && (year === null || year < input.yearFrom)) {
      return false;
    }
    if (typeof input.yearTo === "number" && (year === null || year > input.yearTo)) {
      return false;
    }
    if (entities.length > 0) {
      const ok = input.graphMatch
        ? entities.every((id) => event.relatedEntityIds.includes(id))
        : entities.some((id) => event.relatedEntityIds.includes(id));
      if (!ok) return false;
    }
    if (topics.length > 0 && !topics.some((slug) => event.relatedTopicIds.includes(slug))) {
      return false;
    }
    if (!qNorm) return true;
    const haystack = [
      event.title,
      event.description,
      event.category,
      ...event.relatedEntityIds,
      ...event.relatedTopicIds,
      ...event.documentLinks.flatMap((link) => [link.documentId, link.title ?? "", link.note ?? ""]),
    ]
      .join(" ")
      .toLowerCase();
    if (haystack.includes(qNorm)) return true;
    return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
  });

  return matched.sort((a, b) => {
    if (qNorm) {
      const aTitle = a.title.toLowerCase().includes(qNorm) ? 0 : 1;
      const bTitle = b.title.toLowerCase().includes(qNorm) ? 0 : 1;
      if (aTitle !== bTitle) return aTitle - bTitle;
    }
    if (b.importance !== a.importance) return b.importance - a.importance;
    return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
}

export function filterOpenQuestionsForSearch(
  items: readonly OpenQuestionsTopicCard[],
  input: {
    q: string;
    topics?: readonly string[];
    entities?: readonly string[];
    entityLabels?: Record<string, string>;
  },
): OpenQuestionsTopicCard[] {
  const qNorm = input.q.trim().toLowerCase();
  const tokens = queryTokens(qNorm);
  const selectedTopics = input.topics ?? [];
  const selectedEntities = input.entities ?? [];
  const entityTerms = selectedEntities
    .flatMap((id) => {
      const label =
        input.entityLabels && Object.hasOwn(input.entityLabels, id)
          ? input.entityLabels[id]
          : "";
      return [id, label ?? ""];
    })
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

  const matched = items.filter((card) => {
    if (selectedTopics.length > 0 && !selectedTopics.includes(card.slug)) {
      return false;
    }
    const haystack = [card.title, card.summary, card.slug, card.eyebrow ?? ""]
      .join(" ")
      .toLowerCase();
    if (entityTerms.length > 0 && !entityTerms.some((term) => haystack.includes(term))) {
      return false;
    }
    if (qNorm) {
      if (haystack.includes(qNorm)) return true;
      return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
    }
    return true;
  });

  return matched.sort((a, b) => {
    if (qNorm) {
      const aTitle = a.title.toLowerCase().includes(qNorm) ? 0 : 1;
      const bTitle = b.title.toLowerCase().includes(qNorm) ? 0 : 1;
      if (aTitle !== bTitle) return aTitle - bTitle;
    }
    return b.questionCount - a.questionCount || a.title.localeCompare(b.title);
  });
}
