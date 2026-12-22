const DATE_LOCALE = "en-US";
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseCalendarDate(value: string): Date | null {
  const match = DATE_ONLY_RE.exec(value);
  if (match) {
    const [, year, month, day] = match;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = parseCalendarDate(value);
  if (!d) return value;
  return d.toLocaleDateString(DATE_LOCALE, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  const s = formatDate(start);
  const e = formatDate(end);
  if (s && e && s !== e) return `${s} – ${e}`;
  return s ?? e ?? null;
}

export function formatYearRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  const startDate = start ? parseCalendarDate(start) : null;
  const endDate = end ? parseCalendarDate(end) : null;
  const s = startDate ? startDate.getFullYear() : null;
  const e = endDate ? endDate.getFullYear() : null;
  if (s && e && s !== e) return `${s}–${e}`;
  if (s) return String(s);
  if (e) return String(e);
  return null;
}

export function formatNumber(n: number): string {
  return n.toLocaleString(DATE_LOCALE);
}

export function truncate(text: string, max = 220): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max).trim()}…`;
}

export type HighlightSegment = {
  text: string;
  highlighted: boolean;
};

/**
 * Splits raw text into plain and highlighted segments without HTML-escaping.
 * Filters out markup-shaped terms (< or >) and matches longest terms first.
 */
export function splitHighlightSegments(
  text: string,
  terms: string[],
): HighlightSegment[] {
  if (!text) return [];
  const cleaned = Array.from(
    new Set(
      terms
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !t.includes("<") && !t.includes(">")),
    ),
  )
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (cleaned.length === 0) return [{ text, highlighted: false }];

  const pattern = new RegExp(`(${cleaned.join("|")})`, "gi");
  const segments: HighlightSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), highlighted: false });
    }
    segments.push({ text: match[0], highlighted: true });
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) break;
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), highlighted: false });
  }
  return segments;
}

/**
 * Wrap matched terms in <mark> for dangerouslySetInnerHTML.
 * Matches against raw text before escaping so HTML entities are never corrupted.
 */
export function highlightHTML(text: string, terms: string[]): string {
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => {
      switch (c) {
        case "&":
          return "&amp;";
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case '"':
          return "&quot;";
        case "'":
          return "&#39;";
        default:
          return c;
      }
    });

  return splitHighlightSegments(text, terms)
    .map((seg) => (seg.highlighted ? `<mark>${esc(seg.text)}</mark>` : esc(seg.text)))
    .join("");
}
