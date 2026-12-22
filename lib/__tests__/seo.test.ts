import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PUBLIC_SITE_ORIGIN, SITE_NAME } from "../constants";
import { serializeJsonLd } from "../json-ld-serialize";
import {
  absoluteUrl,
  breadcrumbListJsonLd,
  clipMetaDescription,
  documentJsonLd,
  documentMetaDescription,
  documentMetaTitle,
  documentSeoMetadata,
  entityJsonLd,
  isWarehouseResidueDescription,
  notFoundMetadata,
  publicPageMetadata,
  websiteJsonLd,
} from "../seo";

const ROOT = process.cwd();

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) return walk(full);
    return full.endsWith("page.tsx") ? [full] : [];
  });
}

describe("public page metadata", () => {
  it("emits a self canonical and matching og:url on public routes", () => {
    const metadata = publicPageMetadata({
      path: "/entity/oswald",
      title: "Lee Harvey Oswald",
      description:
        "U.S. Marine veteran, defector to the Soviet Union, and the sole person charged by the Dallas Police Department with the assassination of President Kennedy on November 22, 1963.",
    });
    expect(metadata.alternates?.canonical).toBe(
      `${PUBLIC_SITE_ORIGIN}/entity/oswald`,
    );
    expect(metadata.openGraph?.url).toBe(`${PUBLIC_SITE_ORIGIN}/entity/oswald`);
    expect(metadata.openGraph?.title).toBe(
      `Lee Harvey Oswald · ${SITE_NAME}`,
    );
    expect(metadata.twitter?.title).toBe(`Lee Harvey Oswald · ${SITE_NAME}`);
    expect(String(metadata.openGraph?.description).length).toBeLessThanOrEqual(
      160,
    );
  });

  it("omits canonical and og:url on noindex routes", () => {
    const metadata = publicPageMetadata({
      path: "/search",
      title: "Search",
      description: "Search JFK record titles.",
      index: false,
      follow: false,
    });
    expect(metadata.alternates?.canonical).toBeUndefined();
    expect(metadata.openGraph?.url).toBeUndefined();
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it("does not canonicalize 404s to the homepage", () => {
    const metadata = notFoundMetadata();
    expect(metadata.title).toBe("Page not found");
    expect(metadata.alternates?.canonical).toBeUndefined();
    expect(metadata.openGraph?.url).toBeUndefined();
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it("keeps the homepage canonical on the apex origin", () => {
    expect(absoluteUrl("/")).toBe(PUBLIC_SITE_ORIGIN);
    const home = publicPageMetadata({
      path: "/",
      title: { absolute: SITE_NAME },
      description: "Editorial archive.",
    });
    expect(home.alternates?.canonical).toBe(PUBLIC_SITE_ORIGIN);
    expect(home.openGraph?.url).toBe(PUBLIC_SITE_ORIGIN);
    expect(home.openGraph?.title).toBe(SITE_NAME);
  });
});

describe("document metadata copy", () => {
  it("replaces warehouse residue with agency, date, and a human abstract", () => {
    const residue =
      "CIA · JFK-M-01 : F6 : 1998.09.19.12:57:53:763031 : ARRB REQUEST.CIA - 7. · Release: Redact";
    expect(isWarehouseResidueDescription(residue)).toBe(true);
    expect(
      documentMetaDescription({
        description: residue,
        agency: "CIA",
        date: "1979-12-01",
        dateLabel: "December 1, 1979",
        documentType: "Paper - textual document",
        naid: "104-10301-10004",
        subtitle: "Internal draft history of the Bay of Pigs, volume III",
      }),
    ).toBe(
      "CIA record dated December 1, 1979. Internal draft history of the Bay of Pigs, volume III",
    );
  });

  it("shortens long titles when a cleaner subtitle exists and leaves long titles truncated otherwise", () => {
    const longTitle =
      "INTERNAL DRAFT HISTORY OF THE BAY OF PIGS PREPARED BY JACK PFEIFFER , VOL III. EVOLUTION OF CIA'S ANTI-CASTRO POLICIES, 1959 - JANUARY 1961";
    expect(
      documentMetaTitle(longTitle, "Bay of Pigs history, vol. III"),
    ).toBe("Bay of Pigs history, vol. III");
    expect(documentMetaTitle(longTitle).length).toBeLessThanOrEqual(71);
    expect(documentMetaTitle("Lee Harvey Oswald")).toBe("Lee Harvey Oswald");
  });

  it("keeps editorial descriptions and clips them to the meta length", () => {
    const description = documentMetaDescription({
      description:
        "The 888-page final report of the President's Commission on the Assassination of President Kennedy, submitted to President Lyndon B. Johnson on September 24, 1964.",
      agency: "Warren Commission",
      dateLabel: "September 24, 1964",
      documentType: "Report",
      naid: "193887",
    });
    expect(description).toContain("Warren Commission");
    expect(description).toContain("888-page final report");
    expect(description.length).toBeLessThanOrEqual(160);
    expect(clipMetaDescription("a".repeat(400)).endsWith("…")).toBe(true);
  });

  it("builds article metadata from the document helpers", () => {
    const metadata = documentSeoMetadata({
      id: "wc-report-1964",
      naid: "193887",
      title: "Report of the President's Commission on the Assassination of President Kennedy",
      subtitle: "Warren Commission, Final Report",
      description: "The 888-page final report of the President's Commission.",
      href: "/document/wc-report-1964",
      tags: [],
      agency: "Warren Commission",
      date: "1964-09-24",
      dateLabel: "September 24, 1964",
      documentType: "Report",
    });
    expect(metadata.alternates?.canonical).toBe(
      `${PUBLIC_SITE_ORIGIN}/document/wc-report-1964`,
    );
    expect(metadata.openGraph).toMatchObject({ type: "article" });
  });
});

describe("JSON-LD", () => {
  it("describes the site without advertising noindexed search", () => {
    const json = JSON.stringify(websiteJsonLd());
    expect(json).toContain("WebSite");
    expect(json).toContain(PUBLIC_SITE_ORIGIN);
    expect(json).not.toContain("SearchAction");
    expect(json).not.toContain("/search");
  });

  it("emits breadcrumbs, Person/Organization, and archive document types", () => {
    const crumbs = breadcrumbListJsonLd([
      { name: "Home", path: "/" },
      { name: "Entities", path: "/entities" },
      { name: "Lee Harvey Oswald", path: "/entity/oswald" },
    ]);
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    const person = entityJsonLd({
      name: "Lee Harvey Oswald",
      type: "person",
      summary: "Former Marine.",
      href: "/entity/oswald",
      born: "1939-10-18",
      died: "1963-11-24",
    });
    expect(person["@type"]).toBe("Person");
    const org = entityJsonLd({
      name: "CIA",
      type: "org",
      summary: "US intelligence agency.",
      href: "/entity/cia",
    });
    expect(org["@type"]).toBe("Organization");
    const article = documentJsonLd({
      id: "wc-report-1964",
      naid: "193887",
      title: "Warren Commission report",
      href: "/document/wc-report-1964",
      tags: [],
      documentType: "Report",
      description: "Final report of the Commission.",
    });
    expect(article["@type"]).toBe("ScholarlyArticle");
    expect(article.additionalType).toBe("https://schema.org/ArchiveComponent");
  });

  it("escapes </script> and other HTML/JS breakouts in the script body", () => {
    const payload = {
      name: "CIA memo </script><script>alert(1)</script>",
      description: "Oswald & Ruby\u2028next\u2029line",
    };
    const html = serializeJsonLd(payload);
    expect(html).not.toContain("<");
    expect(html).not.toContain(">");
    expect(html).not.toContain("&");
    expect(html).not.toContain("\u2028");
    expect(html).not.toContain("\u2029");
    expect(html).toContain("\\u003c/script\\u003e");
    expect(html).toContain("\\u0026");
    expect(html).toContain("\\u2028");
    expect(html).toContain("\\u2029");
    expect(JSON.parse(html)).toEqual(payload);

    const component = readFileSync(
      path.join(ROOT, "components/seo/json-ld.tsx"),
      "utf8",
    );
    expect(component).toContain("serializeJsonLd(graph)");
    expect(component).not.toMatch(
      /dangerouslySetInnerHTML=\{\{ __html: JSON\.stringify/,
    );
  });
});

describe("app route metadata wiring", () => {
  const pages = walk(path.join(ROOT, "app"));

  it("gives every public page canonical metadata and keeps admin/search noindex", () => {
    const publicPages = pages.filter(
      (file) => !file.includes(`${path.sep}admin${path.sep}`),
    );
    expect(publicPages.length).toBeGreaterThan(20);
    for (const file of publicPages) {
      const source = readFileSync(file, "utf8");
      const rel = path.relative(ROOT, file);
      if (rel === path.join("app", "page.tsx")) {
        expect(source, rel).toContain("publicPageMetadata");
        continue;
      }
      if (source.includes("generateMetadata")) {
        expect(source, rel).toMatch(
          /publicPageMetadata|documentSeoMetadata|entitySeoMetadata|notFoundMetadata|loginPageMetadata|legalPageMetadata/,
        );
        continue;
      }
      expect(source, rel).toContain("publicPageMetadata");
    }

    const adminLayout = readFileSync(
      path.join(ROOT, "app/admin/layout.tsx"),
      "utf8",
    );
    expect(adminLayout).toContain('title: "Admin"');
    expect(adminLayout).toContain("index: false");
    expect(adminLayout).toContain("follow: false");

    const searchPage = readFileSync(path.join(ROOT, "app/search/page.tsx"), "utf8");
    expect(searchPage).toContain("index: false");
    expect(searchPage).toContain("follow: false");

    const comparePage = readFileSync(path.join(ROOT, "app/compare/page.tsx"), "utf8");
    expect(comparePage).toMatch(
      /publicPageMetadata\(\{[\s\S]*path:\s*"\/compare"[\s\S]*index:\s*false[\s\S]*follow:\s*true[\s\S]*\}\)/,
    );
    expect(comparePage).not.toMatch(/\.\.\.publicPageMetadata\(/);
    expect(comparePage).not.toMatch(/robots:\s*\{/);

    const notFound = readFileSync(path.join(ROOT, "app/not-found.tsx"), "utf8");
    expect(notFound).toContain("notFoundMetadata");
    expect(notFound).toContain("ArchiveNotFound");
    const archiveNotFound = readFileSync(
      path.join(ROOT, "components/layout/archive-not-found.tsx"),
      "utf8",
    );
    expect(archiveNotFound).toContain(
      "The page you requested is not in the archive.",
    );
  });

  it("does not advertise search in WebSite JSON-LD", () => {
    const layout = readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
    expect(layout).toContain("websiteJsonLd");
    expect(layout).not.toContain("SearchAction");
  });
});
