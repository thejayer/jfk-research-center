import { serializeJsonLd } from "@/lib/json-ld-serialize";

type JsonLdValue = Record<string, unknown> | ReadonlyArray<Record<string, unknown>>;

export function JsonLd({ data }: { data: JsonLdValue }) {
  const graphs = Array.isArray(data) ? data : [data];
  return (
    <>
      {graphs.map((graph, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
        />
      ))}
    </>
  );
}
