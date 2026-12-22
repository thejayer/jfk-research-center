import type { Metadata } from "next";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { fetchEntityCooccurrence } from "@/lib/api-client";
import { CaseLinkChart } from "@/components/graph/case-link-chart";
import { parseCaseLinkChartUrlState } from "@/lib/case-link-chart-url";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/graph",
  title: "Relationship graph",
  description:
    "Investigation-style link chart of people, agencies, places, concepts, and official media connected across JFK records.",
});

export default async function GraphPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialUrlState = parseCaseLinkChartUrlState(await searchParams);
  const graph = await fetchEntityCooccurrence({
    yearFrom: initialUrlState.yearFrom,
    yearTo: initialUrlState.yearTo,
  });

  return (
    <div
      className="container"
      style={{ paddingTop: 20, paddingBottom: 96 }}
    >
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Relationship graph" }]}
        style={{ marginBottom: 24 }}
      />
      <header style={{ maxWidth: "68ch", marginBottom: 32 }}>
        <div className="eyebrow" style={{ color: "var(--text-muted)" }}>
          Archive connections
        </div>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "2.2rem",
            letterSpacing: "-0.02em",
            marginTop: 8,
            marginBottom: 18,
          }}
        >
          Relationship graph
        </h1>
        <p
          style={{
            fontSize: "1.02rem",
            lineHeight: 1.65,
            color: "var(--text)",
          }}
        >
          Choose a person or agency to see where they appear in the archive.
          Select two to trace a path, then open the records behind each link.
          Shared mentions alone do not establish a relationship.
        </p>
        <details style={{ marginTop: 14 }}>
          <summary style={{ cursor: "pointer", color: "var(--link)" }}>How to read the graph</summary>
          <p style={{ marginTop: 8, lineHeight: 1.6 }}>
            Lines count records that mention both entities within the selected years.
            Official media links come from catalog tags. Use the minimum record count
            to hide media links and focus on repeated mentions.
          </p>
        </details>
      </header>

      <CaseLinkChart initial={graph} initialUrlState={initialUrlState} />
    </div>
  );
}
