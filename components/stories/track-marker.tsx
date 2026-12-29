import type { MarkerShape } from "@/lib/story-contracts";

/**
 * Lightweight non-color geometric marker so timeline tracks remain
 * distinguishable in forced-colors mode and for color-vision accessibility.
 */
export function TrackMarker({
  shape,
  color = "currentColor",
  size = 10,
}: {
  shape: MarkerShape;
  color?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden="true"
      focusable="false"
      style={{ display: "inline-block", flexShrink: 0, verticalAlign: "middle" }}
    >
      {shape === "circle" && <circle cx="6" cy="6" r="4.5" fill={color} />}
      {shape === "diamond" && (
        <polygon points="6,1 11,6 6,11 1,6" fill={color} />
      )}
      {shape === "square" && (
        <rect x="2" y="2" width="8" height="8" rx="1" fill={color} />
      )}
      {shape === "triangle" && (
        <polygon points="6,1.5 11,10.5 1,10.5" fill={color} />
      )}
      {shape === "bar" && (
        <rect x="1.5" y="4" width="9" height="4" rx="1" fill={color} />
      )}
    </svg>
  );
}
