import { Fragment } from "react";
import { splitHighlightSegments } from "@/lib/format";

export function HighlightedText({
  text,
  terms,
}: {
  text: string;
  terms: string[];
}) {
  const segments = splitHighlightSegments(text, terms);
  return (
    <>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark key={index}>{segment.text}</mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}
