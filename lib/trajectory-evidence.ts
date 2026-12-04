import {
  TRAJECTORY_SOURCE_REFERENCES,
  type TrajectoryFrameMark,
  type TrajectorySourceReference,
} from "./constants";
import {
  CE884_ZAPRUDER_ROWS,
  surveyFrameTrajectory,
} from "./dealey-plaza-survey";
import type { TrajectoryPreset } from "./trajectory-presets";
import type { TrajectoryPoint } from "./trajectory";

const FRAME_MARK_LABELS: Record<number, { label: string; uncertaintyDegrees: number }> = {
  161: { label: "First surveyed frame", uncertaintyDegrees: 3.5 },
  166: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  185: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  186: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  207: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  210: { label: "Approach window", uncertaintyDegrees: 3.6 },
  222: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  225: { label: "Reaction window", uncertaintyDegrees: 3.1 },
  231: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  235: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  240: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  249: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  255: { label: "CE 884 row", uncertaintyDegrees: 3.5 },
  313: { label: "Head-shot frame", uncertaintyDegrees: 4.4 },
};

const ZAPRUDER_FPS = 18.3;
const FIRST_SURVEYED_FRAME = 161;

export const TRAJECTORY_FRAME_MARKS: readonly TrajectoryFrameMark[] =
  CE884_ZAPRUDER_ROWS.map((row) => {
    const frame = row.zapruderFrame!;
    const meta = FRAME_MARK_LABELS[frame] ?? {
      label: "CE 884 row",
      uncertaintyDegrees: 3.5,
    };
    const sourceIds =
      frame === 313
        ? (["zapruder-film", "wc-report-1964", "ce-884", "ce-902", "coordinate-frame"] as const)
        : (["zapruder-film", "ce-884", "ce-883", "coordinate-frame"] as const);
    return {
      id: `z${frame}`,
      label: meta.label,
      frame,
      timeSeconds: (frame - FIRST_SURVEYED_FRAME) / ZAPRUDER_FPS,
      summary:
        frame === 313
          ? `CE 884 / CE 902 row ${row.stationLabel}: ${row.rifleLineOfSightFeet} ft to the rifle in the window at ${row.rifleAngle.degrees}°${String(row.rifleAngle.minutes).padStart(2, "0")}′, placed from that distance and depression from the reconstructed bay. Commission figures, not proof of a shot path.`
          : `CE 884 row ${row.stationLabel}: ${row.rifleLineOfSightFeet} ft to the rifle in the window, placed from that distance and depression from the reconstructed bay. Commission figures, not proof of a shot path. Researchers dispute some CE 884 frame labels.`,
      target: surveyFrameTrajectory(frame),
      uncertaintyDegrees: meta.uncertaintyDegrees,
      sourceIds,
    };
  });

export type TrajectorySourceTrailItem = {
  id: string;
  label: string;
  value: string;
  detail: string;
  href?: string;
};

export type TrajectoryFrameSample = {
  frame: number;
  timeSeconds: number;
  target: TrajectoryPoint;
  uncertaintyDegrees: number;
  exactMark: TrajectoryFrameMark | null;
  lowerMark: TrajectoryFrameMark;
  upperMark: TrajectoryFrameMark;
  interpolation: number;
};

export {
  TRAJECTORY_SOURCE_REFERENCES,
  type TrajectoryFrameMark,
  type TrajectorySourceReference,
};

export function getTrajectoryFrameMark(
  id: string | null,
): TrajectoryFrameMark | null {
  if (!id) return null;
  return TRAJECTORY_FRAME_MARKS.find((mark) => mark.id === id) ?? null;
}

export function buildTrajectoryFrameSample(
  frame: number,
): TrajectoryFrameSample | null {
  const marks = [...TRAJECTORY_FRAME_MARKS].sort((a, b) => a.frame - b.frame);
  const first = marks[0];
  const last = marks[marks.length - 1];
  if (!first || !last) return null;

  const requestedFrame = Number.isFinite(frame) ? Math.round(frame) : first.frame;
  const clampedFrame = Math.min(
    Math.max(requestedFrame, first.frame),
    last.frame,
  );
  const exactMark = marks.find((mark) => mark.frame === clampedFrame) ?? null;

  if (exactMark) {
    return {
      frame: exactMark.frame,
      timeSeconds: exactMark.timeSeconds,
      target: exactMark.target,
      uncertaintyDegrees: exactMark.uncertaintyDegrees,
      exactMark,
      lowerMark: exactMark,
      upperMark: exactMark,
      interpolation: 0,
    };
  }

  const upperIndex = marks.findIndex((mark) => mark.frame > clampedFrame);
  const upperMark = marks[upperIndex] ?? last;
  const lowerMark = marks[Math.max(upperIndex - 1, 0)] ?? first;
  const span = Math.max(upperMark.frame - lowerMark.frame, 1);
  const interpolation = (clampedFrame - lowerMark.frame) / span;

  return {
    frame: clampedFrame,
    timeSeconds: interpolate(
      lowerMark.timeSeconds,
      upperMark.timeSeconds,
      interpolation,
    ),
    target: {
      x: interpolate(lowerMark.target.x, upperMark.target.x, interpolation),
      y: interpolate(lowerMark.target.y, upperMark.target.y, interpolation),
      z: interpolate(lowerMark.target.z, upperMark.target.z, interpolation),
    },
    uncertaintyDegrees: interpolate(
      lowerMark.uncertaintyDegrees,
      upperMark.uncertaintyDegrees,
      interpolation,
    ),
    exactMark,
    lowerMark,
    upperMark,
    interpolation,
  };
}

export function getTrajectorySourceReferences(
  ids: readonly string[],
): TrajectorySourceReference[] {
  const seen = new Set<string>();
  const refs: TrajectorySourceReference[] = [];

  ids.forEach((id) => {
    if (seen.has(id)) return;
    const ref = TRAJECTORY_SOURCE_REFERENCES.find((source) => source.id === id);
    if (!ref) return;
    seen.add(id);
    refs.push(ref);
  });

  return refs;
}

export function buildTrajectorySourceTrail({
  preset,
  frameMark,
  frameSample,
  origin,
  target,
  uncertaintyDegrees,
}: {
  preset: TrajectoryPreset;
  frameMark: TrajectoryFrameMark | null;
  frameSample?: TrajectoryFrameSample | null;
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  uncertaintyDegrees: number;
}): TrajectorySourceTrailItem[] {
  const frameSourceIds =
    frameMark?.sourceIds ??
    (frameSample
      ? [...frameSample.lowerMark.sourceIds, ...frameSample.upperMark.sourceIds]
      : []);
  const sourceRefs = getTrajectorySourceReferences([
    ...frameSourceIds,
    "coordinate-frame",
  ]);

  return [
    {
      id: "preset",
      label: "Scenario preset",
      value: preset.name,
      detail: preset.summary,
    },
    {
      id: "frame",
      label: "Frame marker",
      value: formatFrameTrailValue(frameMark, frameSample),
      detail: formatFrameTrailDetail(frameMark, frameSample),
    },
    {
      id: "origin",
      label: "Origin coordinate",
      value: formatPoint(origin),
      detail: "Current origin slider values in the plaza-relative coordinate frame.",
    },
    {
      id: "target",
      label: "Target coordinate",
      value: formatPoint(target),
      detail: "Current target slider values used by the deterministic ray solver.",
    },
    {
      id: "uncertainty",
      label: "Uncertainty cone",
      value: `${uncertaintyDegrees.toFixed(1)} degrees`,
      detail:
        "Angular tolerance is visualized as a cone around the ray; it communicates model uncertainty, not probability.",
    },
    ...sourceRefs.map((source) => ({
      id: source.id,
      label: source.kind,
      value: source.label,
      detail: source.note,
      href: source.href,
    })),
  ];
}

function formatFrameTrailValue(
  frameMark: TrajectoryFrameMark | null,
  frameSample: TrajectoryFrameSample | null | undefined,
): string {
  if (frameMark) return `Z${frameMark.frame} - ${frameMark.label}`;
  if (frameSample) return `Z${frameSample.frame} interpolated`;
  return "Manual target";
}

function formatFrameTrailDetail(
  frameMark: TrajectoryFrameMark | null,
  frameSample: TrajectoryFrameSample | null | undefined,
): string {
  if (frameMark) return frameMark.summary;
  if (frameSample) {
    return `Interpolated ${Math.round(frameSample.interpolation * 100)}% from Z${frameSample.lowerMark.frame} to Z${frameSample.upperMark.frame}; target and tolerance come from the configured frame marker path.`;
  }
  return "The current target or tolerance has been adjusted manually from the frame presets.";
}

function formatPoint(point: TrajectoryPoint): string {
  return `X ${point.x.toFixed(1)} / Y ${point.y.toFixed(1)} / Z ${point.z.toFixed(1)}`;
}

function interpolate(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}
