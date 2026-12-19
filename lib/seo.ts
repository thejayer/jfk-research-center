import { recordIdentifier } from "./record-identifier";
import type { Metadata } from "next";
import type { DocumentDetail, EntityDetail } from "./api-types";
import { PUBLIC_SITE_ORIGIN, SITE_NAME } from "./constants";
import { displayDocumentTitle } from "./document-reader";
import { formatDate, truncate } from "./format";

export const SITE_DESCRIPTION =
  "An editorial archive for researching the assassination of President John F. Kennedy, built on records from the U.S. National Archives Catalog.";

export const DEFAULT_OG_IMAGE_PATH = "/opengraph-image";
export const META_DESCRIPTION_MAX = 160;
export const META_TITLE_MAX = 70;

const WAREHOUSE_RESIDUE_RE =
  /Release:\s*(Redact|Open|Withheld)|JFK-[A-Z]+-\d+|\d{4}\.\d{2}\.\d{2}\.\d{2}:\d{2}:\d{2}|ARRB REQUEST|BULKY ENC/i;

export type BreadcrumbItem = {
  name: string;
  path: string;
};

export type PublicPageMetadataInput = {
  path: string;
  title: string | { absolute: string };
  description: string;
  index?: boolean;
  follow?: boolean;
  ogType?: "website" | "article";
};

export function absoluteUrl(path: string): string {
  if (!path || path === "/") return PUBLIC_SITE_ORIGIN;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${PUBLIC_SITE_ORIGIN}${normalized}`;
}

export function displayedTitle(
  title: string | { absolute: string },
): string {
  return typeof title === "string" ? `${title} · ${SITE_NAME}` : title.absolute;
}

export function clipMetaDescription(text: string, max = META_DESCRIPTION_MAX): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  return truncate(collapsed, max);
}

export function isWarehouseResidueDescription(
  description?: string | null,
): boolean {
  if (!description) return true;
  return WAREHOUSE_RESIDUE_RE.test(description);
}

export function documentMetaTitle(
  fullTitle: string,
  subtitle?: string | null,
): string {
  const title = fullTitle.replace(/\s+/g, " ").trim();
  if (title.length <= META_TITLE_MAX) return title;
  const shortSubtitle = subtitle?.replace(/\s+/g, " ").trim();
  if (
    shortSubtitle &&
    shortSubtitle.length >= 12 &&
    shortSubtitle.length <= META_TITLE_MAX &&
    shortSubtitle.toLowerCase() !== title.toLowerCase()
  ) {
    return shortSubtitle;
  }
  return truncate(title, META_TITLE_MAX);
}

export function documentMetaDescription(doc: {
  description?: string | null;
  agency?: string | null;
  date?: string | null;
  dateLabel?: string | null;
  documentType?: string | null;
  naid?: string | null;
  ocrExcerpt?: string | null;
  subtitle?: string | null;
}): string {
  const dateLabel = doc.dateLabel || formatDate(doc.date);
  const agency = doc.agency?.trim() || null;
  const kind = humanDocumentKind(doc.documentType);
  const abstract = editorialAbstract(doc);

  const leadParts = [
    agency,
    kind && agency ? kind.toLowerCase() : kind,
    dateLabel ? (agency || kind ? `dated ${dateLabel}` : dateLabel) : null,
  ].filter(Boolean);
  const lead = leadParts.join(" ");

  if (abstract) {
    const prefix = lead ? `${lead.charAt(0).toUpperCase()}${lead.slice(1)}. ` : "";
    return clipMetaDescription(`${prefix}${abstract}`);
  }

  const fallback = lead
    ? `${lead.charAt(0).toUpperCase()}${lead.slice(1)} in the JFK Assassination Records Collection.`
    : "Archival record in the JFK Assassination Records Collection.";
  const withNaid = doc.naid ? `${fallback} ${recordIdentifier(doc.naid)}.` : fallback;
  return clipMetaDescription(withNaid);
}

function humanDocumentKind(documentType?: string | null): string | null {
  if (!documentType) return "record";
  const normalized = documentType.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized || /^paper(?:\s|,)+textual document\.?$/i.test(normalized)) {
    return "record";
  }
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
}

function editorialAbstract(doc: {
  description?: string | null;
  ocrExcerpt?: string | null;
  subtitle?: string | null;
}): string | null {
  const subtitle = doc.subtitle?.replace(/\s+/g, " ").trim();
  if (subtitle && subtitle.length >= 24 && !isWarehouseResidueDescription(subtitle)) {
    return subtitle;
  }
  const description = doc.description?.replace(/\s+/g, " ").trim();
  if (description && !isWarehouseResidueDescription(description)) {
    return description;
  }
  const excerpt = firstSentence(doc.ocrExcerpt);
  if (excerpt && excerpt.length >= 24 && !isWarehouseResidueDescription(excerpt)) {
    return excerpt;
  }
  return null;
}

function firstSentence(value?: string | null): string | null {
  if (!value) return null;
  const collapsed = value.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  const match = collapsed.match(/^.{24,220}?[.!?](?:\s|$)/);
  return (match ? match[0] : collapsed).trim();
}

export function publicPageMetadata(input: PublicPageMetadataInput): Metadata {
  const index = input.index ?? true;
  const follow = input.follow ?? index;
  const url = absoluteUrl(input.path);
  const description = clipMetaDescription(input.description);
  const socialTitle = displayedTitle(input.title);
  const robots = index
    ? undefined
    : {
        index: false,
        follow,
        nocache: true,
        googleBot: {
          index: false,
          follow,
        },
      };

  return {
    title: input.title,
    description,
    robots,
    alternates: index ? { canonical: url } : undefined,
    openGraph: {
      title: socialTitle,
      description,
      url: index ? url : undefined,
      type: input.ogType ?? "website",
      siteName: SITE_NAME,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
  };
}

export function notFoundMetadata(): Metadata {
  return {
    title: "Page not found",
    description: "The page you requested is not in the JFK Research Center archive.",
    robots: {
      index: false,
      follow: false,
      googleBot: {
        index: false,
        follow: false,
      },
    },
  };
}

export function websiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: PUBLIC_SITE_ORIGIN,
    description: SITE_DESCRIPTION,
  };
}

export function breadcrumbListJsonLd(
  items: readonly BreadcrumbItem[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function entityJsonLd(
  entity: Pick<EntityDetail, "name" | "type" | "summary" | "href" | "born" | "died">,
): Record<string, unknown> {
  const type =
    entity.type === "person"
      ? "Person"
      : entity.type === "org"
        ? "Organization"
        : entity.type === "place"
          ? "Place"
          : "Thing";
  return {
    "@context": "https://schema.org",
    "@type": type,
    name: entity.name,
    description: clipMetaDescription(entity.summary, 300),
    url: absoluteUrl(entity.href),
    ...(entity.born ? { birthDate: entity.born } : {}),
    ...(entity.died ? { deathDate: entity.died } : {}),
  };
}

export function documentJsonLd(doc: DocumentDetail): Record<string, unknown> {
  const fullTitle = displayDocumentTitle(doc);
  const scholarly = isScholarlyDocument(doc.documentType);
  return {
    "@context": "https://schema.org",
    "@type": scholarly ? "ScholarlyArticle" : "CreativeWork",
    additionalType: "https://schema.org/ArchiveComponent",
    name: fullTitle,
    headline: fullTitle,
    description: documentMetaDescription(doc),
    url: absoluteUrl(doc.href),
    identifier: doc.naid ? recordIdentifier(doc.naid) : doc.id,
    ...(doc.date ? { datePublished: doc.date } : {}),
    ...(doc.agency ? { creator: { "@type": "Organization", name: doc.agency } } : {}),
    isPartOf: {
      "@type": "ArchiveComponent",
      name: "JFK Assassination Records Collection",
    },
  };
}

function isScholarlyDocument(documentType?: string | null): boolean {
  if (!documentType) return false;
  return /report|testimony|hearing|article|study/i.test(documentType);
}

export function documentSeoMetadata(doc: DocumentDetail): Metadata {
  const fullTitle = displayDocumentTitle(doc);
  return publicPageMetadata({
    path: doc.href,
    title: documentMetaTitle(fullTitle, doc.subtitle),
    description: documentMetaDescription(doc),
    ogType: "article",
  });
}

export function entitySeoMetadata(entity: Pick<EntityDetail, "name" | "summary" | "href">): Metadata {
  return publicPageMetadata({
    path: entity.href,
    title: entity.name,
    description: entity.summary,
  });
}
