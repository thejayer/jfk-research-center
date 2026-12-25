import type {
  OpenQuestionStatus,
  OpenQuestionThread,
  OpenQuestionsTopicResponse,
} from "./api-types";
import { tensionOrder } from "./constants";

export type TensionMapThread = {
  id: string;
  topicSlug: string;
  topicTitle: string;
  topicHref: string;
  question: string;
  summary: string | null;
  tensionType: string;
  status: OpenQuestionStatus;
  supportingDocIds: string[];
};

export type TensionMapGroup = {
  tensionType: string;
  threadCount: number;
  topicCount: number;
  documentCount: number;
  statusCounts: Record<OpenQuestionStatus, number>;
  threads: TensionMapThread[];
};

const knownTensionRank = new Map<string, number>(
  tensionOrder.map((type, index) => [type, index]),
);

const statusRank: Record<OpenQuestionStatus, number> = {
  open: 0,
  partially_resolved: 1,
  resolved: 2,
};

/** Groups open-question threads into tension buckets for the public tension map. */
export function buildTensionMap(
  topics: readonly OpenQuestionsTopicResponse[],
): TensionMapGroup[] {
  const groups = new Map<string, TensionMapThread[]>();

  for (const topic of topics) {
    for (const thread of topic.threads) {
      const tensionType = normalizeTensionType(thread.tensionType);
      const item = mapThread(topic, thread, tensionType);
      const list = groups.get(tensionType) ?? [];
      list.push(item);
      groups.set(tensionType, list);
    }
  }

  return Array.from(groups.entries())
    .map(([tensionType, threads]) => buildGroup(tensionType, threads))
    .sort(compareGroups);
}

export function normalizeTensionType(type: string | null | undefined): string {
  const normalized = type?.trim().toLowerCase();
  if (!normalized) return "other";
  return knownTensionRank.has(normalized) ? normalized : "other";
}

function mapThread(
  topic: OpenQuestionsTopicResponse,
  thread: OpenQuestionThread,
  tensionType: string,
): TensionMapThread {
  return {
    id: thread.id,
    topicSlug: topic.slug,
    topicTitle: topic.title,
    topicHref: `/open-questions/${encodeURIComponent(topic.slug)}`,
    question: thread.question,
    summary: thread.summary,
    tensionType,
    status: thread.status,
    supportingDocIds: Array.from(new Set(thread.supportingDocIds)),
  };
}

function buildGroup(
  tensionType: string,
  threads: TensionMapThread[],
): TensionMapGroup {
  const topicSlugs = new Set<string>();
  const documentIds = new Set<string>();
  const statusCounts: Record<OpenQuestionStatus, number> = {
    open: 0,
    partially_resolved: 0,
    resolved: 0,
  };

  for (const thread of threads) {
    topicSlugs.add(thread.topicSlug);
    statusCounts[thread.status] += 1;
    for (const id of thread.supportingDocIds) documentIds.add(id);
  }

  return {
    tensionType,
    threadCount: threads.length,
    topicCount: topicSlugs.size,
    documentCount: documentIds.size,
    statusCounts,
    threads: [...threads].sort(compareThreads),
  };
}

function compareGroups(a: TensionMapGroup, b: TensionMapGroup): number {
  const rankA = knownTensionRank.get(a.tensionType) ?? Number.MAX_SAFE_INTEGER;
  const rankB = knownTensionRank.get(b.tensionType) ?? Number.MAX_SAFE_INTEGER;
  return (
    rankA - rankB ||
    b.threadCount - a.threadCount ||
    a.tensionType.localeCompare(b.tensionType)
  );
}

function compareThreads(a: TensionMapThread, b: TensionMapThread): number {
  return (
    statusRank[a.status] - statusRank[b.status] ||
    b.supportingDocIds.length - a.supportingDocIds.length ||
    a.topicTitle.localeCompare(b.topicTitle) ||
    a.question.localeCompare(b.question)
  );
}

/**
 * Builds stable in-page fragment ids for tension groups.
 */
export function tensionMapAnchor(tensionType: string): string {
  return `tension-map-${tensionType
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "other"}`;
}

export const TENSION_MAP_PAGE_SIZE = 24;

export type TensionMapFilterInput = {
  type?: string | null;
  status?: OpenQuestionStatus | null;
  query?: string | null;
  page?: number | null;
  pageSize?: number;
};

export type TensionMapPage = {
  items: TensionMapThread[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
  activeType: string | null;
  activeStatus: OpenQuestionStatus | null;
  query: string;
};

/**
 * Flattens grouped tension threads, applies type/status/keyword filters, and
 * returns a deterministic paginated slice for /tensions.
 */
export function filterAndPaginateTensions(
  groups: readonly TensionMapGroup[],
  input: TensionMapFilterInput = {},
): TensionMapPage {
  const pageSize =
    typeof input.pageSize === "number" && Number.isFinite(input.pageSize)
      ? Math.max(1, Math.floor(input.pageSize))
      : TENSION_MAP_PAGE_SIZE;
  const rawType = input.type?.trim().toLowerCase() ?? "";
  const activeType =
    rawType && groups.some((g) => g.tensionType === rawType) ? rawType : null;
  const activeStatus: OpenQuestionStatus | null =
    input.status === "open" ||
    input.status === "partially_resolved" ||
    input.status === "resolved"
      ? input.status
      : null;
  const query = input.query?.trim() ?? "";
  const qLower = query.toLowerCase();

  const sourceThreads = groups
    .filter((group) => !activeType || group.tensionType === activeType)
    .flatMap((group) => group.threads);

  const filtered = sourceThreads.filter((thread) => {
    if (activeStatus && thread.status !== activeStatus) return false;
    if (qLower) {
      const haystacks = [
        thread.question,
        thread.summary ?? "",
        thread.topicTitle,
        thread.supportingDocIds.join(" "),
      ];
      if (!haystacks.some((h) => h.toLowerCase().includes(qLower))) return false;
    }
    return true;
  });

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requestedPage =
    typeof input.page === "number" && Number.isFinite(input.page)
      ? Math.floor(input.page)
      : 1;
  const page = Math.max(1, Math.min(pageCount, requestedPage));
  const offset = (page - 1) * pageSize;
  const items = filtered.slice(offset, offset + pageSize);

  return {
    items,
    total,
    page,
    pageCount,
    pageSize,
    startIndex: total === 0 ? 0 : offset + 1,
    endIndex: total === 0 ? 0 : offset + items.length,
    activeType,
    activeStatus,
    query,
  };
}

