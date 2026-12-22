import type { SVGProps } from "react";

export type EntityShapeType = "person" | "org" | "place" | "concept" | "media";

export const ENTITY_SHAPE_LEGEND: ReadonlyArray<{
  type: EntityShapeType;
  label: string;
}> = [
  { type: "person", label: "Person" },
  { type: "org", label: "Organization" },
  { type: "place", label: "Place" },
  { type: "concept", label: "Concept" },
  { type: "media", label: "Media" },
];

export function entityShapeLabel(type: string): string {
  return (
    ENTITY_SHAPE_LEGEND.find((entry) => entry.type === type)?.label ?? type
  );
}

/**
 * Renders a centered color-blind-safe SVG shape at (0, 0) with radius `r`.
 * - person: circle
 * - org: rounded square
 * - place: diamond
 * - concept: triangle
 * - media: hexagon
 */
export function EntityShape({
  type,
  r,
  fill,
  stroke,
  strokeWidth,
  opacity,
}: {
  type: string;
  r: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}) {
  const common: SVGProps<SVGElement> = {
    fill,
    stroke,
    strokeWidth,
    opacity,
  };

  switch (type) {
    case "org": {
      const size = r * 1.75;
      return (
        <rect
          x={-size / 2}
          y={-size / 2}
          width={size}
          height={size}
          rx={Math.max(1.5, r * 0.25)}
          {...(common as SVGProps<SVGRectElement>)}
        />
      );
    }
    case "place": {
      const d = r * 1.18;
      return (
        <polygon
          points={`0,${-d} ${d},0 0,${d} ${-d},0`}
          {...(common as SVGProps<SVGPolygonElement>)}
        />
      );
    }
    case "concept": {
      const top = -r * 1.18;
      const bottom = r * 0.9;
      const half = r * 1.12;
      return (
        <polygon
          points={`0,${top} ${half},${bottom} ${-half},${bottom}`}
          {...(common as SVGProps<SVGPolygonElement>)}
        />
      );
    }
    case "media": {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        return `${(Math.cos(angle) * r * 1.08).toFixed(2)},${(Math.sin(angle) * r * 1.08).toFixed(2)}`;
      }).join(" ");
      return <polygon points={pts} {...(common as SVGProps<SVGPolygonElement>)} />;
    }
    default:
      return <circle r={r} {...(common as SVGProps<SVGCircleElement>)} />;
  }
}

export function EntityShapeIcon({
  type,
  color,
  size = 12,
}: {
  type: string;
  color: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-12 -12 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <EntityShape type={type} r={8} fill={color} />
    </svg>
  );
}
