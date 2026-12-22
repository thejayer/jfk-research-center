import type { MetadataRoute } from "next";
import {
  SITEMAP_MAX_URLS,
  buildCatalogSitemapEntries,
  buildDocumentSitemapEntries,
  capSitemapEntries,
} from "@/lib/sitemap-catalog";
import { fetchDocumentSitemapIds } from "@/lib/warehouse";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = buildCatalogSitemapEntries();

  try {
    const documentIds = await fetchDocumentSitemapIds();
    const { entries, truncatedCount } = capSitemapEntries(
      catalog,
      buildDocumentSitemapEntries(documentIds),
    );
    if (truncatedCount > 0) {
      console.warn(
        `[sitemap] truncated ${truncatedCount} document URLs to stay within ${SITEMAP_MAX_URLS}-URL limit`,
      );
    }
    return entries;
  } catch (error) {
    console.error("document sitemap failed", error);
    return catalog.slice(0, SITEMAP_MAX_URLS);
  }
}
