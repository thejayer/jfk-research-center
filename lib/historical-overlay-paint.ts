import {
  HISTORICAL_DEALEY_IMAGE,
  buildHistoricalTrajectoryFootprint,
  projectTrajectoryPointToHistoricalImage,
  type HistoricalMapPoint,
} from "./historical-map-overlay";
import { TRAJECTORY_FRAME_MARKS } from "./trajectory-evidence";
import type { TrajectoryPoint } from "./trajectory";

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
  paintedPoints: HistoricalMapPoint[];
};

function overlayPlacementNote(
  offImageFrames: number[],
  total: number,
): string {
  const offNames = offImageFrames.map((frame) => `Z${frame}`).join(", ");
  const offClause =
    offImageFrames.length === 0
      ? `${offImageFrames.length} of ${total} frame marks are off the photo.`
      : `${offImageFrames.length} of ${total} frame marks are off the photo: ${offNames}.`;
  return `CE 884 placements are not mapped onto this schematic CE 359 overlay. ${offClause}`;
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
  const paintOrigin = isHistoricalOverlayPointInImage(originPoint);
  const paintTarget = isHistoricalOverlayPointInImage(targetPoint);
  const footprint = buildHistoricalTrajectoryFootprint({
    origin,
    target,
    uncertaintyDegrees,
  });
  const paintCone =
    isHistoricalOverlayPointInImage(footprint.origin) &&
    isHistoricalOverlayPointInImage(footprint.left) &&
    isHistoricalOverlayPointInImage(footprint.right);
  const frames = frameMarks.map((mark) => {
    const point = projectTrajectoryPointToHistoricalImage(mark.target);
    return {
      frame: mark.frame,
      point,
      paint: isHistoricalOverlayPointInImage(point),
    };
  });
  const inImageFrames = frames
    .filter((item) => item.paint)
    .map((item) => item.frame);
  const offImageFrames = frames
    .filter((item) => !item.paint)
    .map((item) => item.frame);
  const paintedPoints: HistoricalMapPoint[] = [];
  if (paintOrigin) paintedPoints.push(originPoint);
  if (paintTarget) paintedPoints.push(targetPoint);
  for (const item of frames) {
    if (item.paint) paintedPoints.push(item.point);
  }
  if (paintCone) {
    paintedPoints.push(footprint.origin, footprint.left, footprint.right);
  }

  return {
    origin: { point: originPoint, paint: paintOrigin },
    target: { point: targetPoint, paint: paintTarget },
    ray: { paint: paintOrigin && paintTarget },
    cone: {
      origin: footprint.origin,
      left: footprint.left,
      right: footprint.right,
      paint: paintCone,
    },
    frames,
    inImageFrames,
    offImageFrames,
    note: overlayPlacementNote(offImageFrames, frames.length),
    paintedPoints,
  };
}
