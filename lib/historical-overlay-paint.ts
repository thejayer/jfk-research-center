import {
  HISTORICAL_DEALEY_IMAGE,
  buildHistoricalTrajectoryFootprint,
  projectTrajectoryPointToHistoricalImage,
  type HistoricalMapPoint,
} from "./historical-map-overlay";
import { SURVEY_WINDOW_ORIGIN } from "./dealey-plaza-survey";
import { TRAJECTORY_FRAME_MARKS } from "./trajectory-evidence";
import { TRAJECTORY_PRESETS } from "./trajectory-presets";
import type { TrajectoryPoint } from "./trajectory";

const KNOLL_PRESET = TRAJECTORY_PRESETS.find(
  (preset) => preset.id === "knoll-candidate-line",
)!;

export function isHistoricalOverlayPointInImage(
  point: HistoricalMapPoint,
): boolean {
  return (
    point.x >= 0 &&
    point.x <= HISTORICAL_DEALEY_IMAGE.width &&
    point.y >= 0 &&
    point.y <= HISTORICAL_DEALEY_IMAGE.height
  );
}

export type HistoricalOverlayFramePaint = {
  frame: number;
  point: HistoricalMapPoint;
  paint: boolean;
};

export type HistoricalOverlayPaintDecision = {
  origin: { point: HistoricalMapPoint; paint: boolean };
  target: { point: HistoricalMapPoint; paint: boolean };
  ray: { paint: boolean };
  cone: {
    origin: HistoricalMapPoint;
    left: HistoricalMapPoint;
    right: HistoricalMapPoint;
    paint: boolean;
  };
  frames: HistoricalOverlayFramePaint[];
  inImageFrames: number[];
  offImageFrames: number[];
  note: string;
  ariaLabel: string;
  paintedPoints: HistoricalMapPoint[];
};

function samePoint(a: TrajectoryPoint, b: TrajectoryPoint): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function isUnmodifiedKnollSightline(
  origin: TrajectoryPoint,
  target: TrajectoryPoint,
): boolean {
  return (
    samePoint(origin, KNOLL_PRESET.origin) &&
    samePoint(target, KNOLL_PRESET.target)
  );
}

function overlayAriaLabel(rayPaint: boolean, conePaint: boolean): string {
  const extras: string[] = [];
  if (rayPaint) extras.push("active trajectory");
  if (conePaint) extras.push("uncertainty footprint");
  extras.push("witness positions");
  if (extras.length === 1) {
    return `Historical Dealey Plaza image with ${extras[0]}`;
  }
  if (extras.length === 2) {
    return `Historical Dealey Plaza image with ${extras[0]} and ${extras[1]}`;
  }
  return `Historical Dealey Plaza image with ${extras.slice(0, -1).join(", ")}, and ${extras[extras.length - 1]}`;
}

function overlayPlacementNote(
  inImageFrames: number[],
  offImageFrames: number[],
  total: number,
): string {
  const inNames = inImageFrames.map((frame) => `Z${frame}`).join(", ");
  const offNames = offImageFrames.map((frame) => `Z${frame}`).join(", ");
  return (
    `CE 884 placements are not mapped onto this schematic CE 359 overlay, so none of the ${total} frame marks or the survey sightline are drawn here. ` +
    `The ${inImageFrames.length} that currently project inside the photo (${inNames}) would land at the wrong place on the photo. ` +
    `${offImageFrames.length} of ${total} project outside the photo: ${offNames}.`
  );
}

export function decideHistoricalOverlayPaint({
  origin,
  target,
  uncertaintyDegrees,
  frameMarks = TRAJECTORY_FRAME_MARKS,
}: {
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  uncertaintyDegrees: number;
  frameMarks?: readonly { frame: number; target: TrajectoryPoint }[];
}): HistoricalOverlayPaintDecision {
  const originPoint = projectTrajectoryPointToHistoricalImage(origin);
  const targetPoint = projectTrajectoryPointToHistoricalImage(target);
  const knollSightline = isUnmodifiedKnollSightline(origin, target);
  const allowedOrigin =
    samePoint(origin, SURVEY_WINDOW_ORIGIN) ||
    samePoint(origin, KNOLL_PRESET.origin);
  const paintOrigin =
    allowedOrigin && isHistoricalOverlayPointInImage(originPoint);
  const paintTarget =
    knollSightline && isHistoricalOverlayPointInImage(targetPoint);
  const footprint = buildHistoricalTrajectoryFootprint({
    origin,
    target,
    uncertaintyDegrees,
  });
  const paintCone =
    knollSightline &&
    isHistoricalOverlayPointInImage(footprint.origin) &&
    isHistoricalOverlayPointInImage(footprint.left) &&
    isHistoricalOverlayPointInImage(footprint.right);
  const paintRay = knollSightline && paintOrigin && paintTarget;
  const frames = frameMarks.map((mark) => {
    const point = projectTrajectoryPointToHistoricalImage(mark.target);
    return {
      frame: mark.frame,
      point,
      paint: false,
    };
  });
  const inImageFrames = frames
    .filter((item) => isHistoricalOverlayPointInImage(item.point))
    .map((item) => item.frame);
  const offImageFrames = frames
    .filter((item) => !isHistoricalOverlayPointInImage(item.point))
    .map((item) => item.frame);
  const paintedPoints: HistoricalMapPoint[] = [];
  if (paintOrigin) paintedPoints.push(originPoint);
  if (paintTarget) paintedPoints.push(targetPoint);
  if (paintCone) {
    paintedPoints.push(footprint.origin, footprint.left, footprint.right);
  }

  return {
    origin: { point: originPoint, paint: paintOrigin },
    target: { point: targetPoint, paint: paintTarget },
    ray: { paint: paintRay },
    cone: {
      origin: footprint.origin,
      left: footprint.left,
      right: footprint.right,
      paint: paintCone,
    },
    frames,
    inImageFrames,
    offImageFrames,
    note: overlayPlacementNote(inImageFrames, offImageFrames, frames.length),
    ariaLabel: overlayAriaLabel(paintRay, paintCone),
    paintedPoints,
  };
}
