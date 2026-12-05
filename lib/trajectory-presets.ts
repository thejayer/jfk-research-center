import { SURVEY_WINDOW_ORIGIN, surveyFrameTrajectory } from "./dealey-plaza-survey";
import type { TrajectoryPoint } from "./trajectory";

export type TrajectoryPreset = {
  id: string;
  name: string;
  summary: string;
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  uncertaintyDegrees: number;
  sources: Array<{
    label: string;
    note: string;
  }>;
};

export const TRAJECTORY_PRESETS: TrajectoryPreset[] = [
  {
    id: "tsbd-window-generic",
    name: "TSBD window to generic target",
    summary:
      "CE 884 rifle-in-window origin to the Z225 station on the Station C baseline. Commission figures, not a claimed shot path.",
    origin: SURVEY_WINDOW_ORIGIN,
    target: surveyFrameTrajectory(225),
    uncertaintyDegrees: 2.1,
    sources: [
      {
        label: "Origin",
        note: "Sixth-floor southeast window as CE 883/884 rifle-in-window, placed at the reconstructed SE bay. Not proof of a shooter.",
      },
      {
        label: "Target",
        note: "CE 884 Z225 station 3+88.3 on the Station C baseline. Commission tabulation, not a historical finding that a shot occurred there.",
      },
    ],
  },
  {
    id: "tsbd-window-lower-elm",
    name: "TSBD window to lower Elm Street",
    summary:
      "CE 884 rifle-in-window origin to the Z313 station on the Station C baseline (CE 902 265.3 ft / 15°21′ repeats CE 884's Z313 row; a readout, not independent corroboration).",
    origin: SURVEY_WINDOW_ORIGIN,
    target: surveyFrameTrajectory(313),
    uncertaintyDegrees: 3.4,
    sources: [
      {
        label: "Scene geometry",
        note: "Z313 target is the CE 884 station on the Station C baseline, not a fitted Elm centerline. CE 902 265.3 ft / 15°21′ repeats CE 884's Z313 figures; this residual is a readout, not independent corroboration.",
      },
      {
        label: "Uncertainty",
        note: "Wider cone communicates unresolved vehicle/body/frame placement assumptions.",
      },
    ],
  },
  {
    id: "knoll-candidate-line",
    name: "Knoll candidate line",
    summary:
      "A non-conclusive comparison ray from the grassy knoll region toward the same target envelope.",
    origin: { x: 50, y: 12, z: 24 },
    target: { x: 46, y: 5, z: -58 },
    uncertaintyDegrees: 4.2,
    sources: [
      {
        label: "Origin",
        note: "Candidate region only; not a claim of a shot source or authenticated position.",
      },
      {
        label: "Purpose",
        note: "Supports geometry comparison against other hypotheses with identical math.",
      },
    ],
  },
];

export function getTrajectoryPreset(id: string): TrajectoryPreset {
  return TRAJECTORY_PRESETS.find((preset) => preset.id === id) ?? TRAJECTORY_PRESETS[0]!;
}
