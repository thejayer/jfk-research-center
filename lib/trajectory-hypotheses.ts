import type { PlazaView } from "@/components/dealey-plaza/plaza-1963-views";
import {
  SURVEY_WINDOW_PLAZA,
  surveyFrameTrajectory,
} from "./dealey-plaza-survey";
import { plazaPointToLegacy } from "./plaza-legacy-transform";
import { buildTrajectoryFrameSample } from "./trajectory-evidence";
import {
  solveTrajectory,
  type TrajectoryPoint,
  type TrajectorySolution,
} from "./trajectory";

export const HYPOTHESIS_ORIGIN_BOUNDS = {
  x: { min: -170, max: 260 },
  y: { min: -30, max: 115 },
  // Set to -520 so fiester-south-knoll (legacy z ≈ -500.4) stays comfortably inside range.
  z: { min: -520, max: 100 },
} as const;

export type ShooterMarkerShape =
  | "circle"
  | "diamond"
  | "square"
  | "triangle"
  | "hexagon"
  | "cross"
  | "ring";

export type ComparisonRay = {
  id: string;
  shortLabel: string;
  name: string;
  colorHex: string;
  colorCss: string;
  colorInt: number;
  shape: ShooterMarkerShape;
  origin: TrajectoryPoint;
  target: TrajectoryPoint;
  targetFrame: number;
  uncertaintyDegrees: number;
  muzzleVelocityFps: number;
  showCone: boolean;
};

export type HypothesizedPosition = {
  id: string;
  shortLabel: string;
  name: string;
  claimStatus: string;
  summary: string;
  attribution: string;
  weaponLabel: string;
  muzzleVelocityFps: number;
  plazaOrigin: TrajectoryPoint;
  origin: TrajectoryPoint;
  defaultFrame: number;
  uncertaintyDegrees: number;
  viewId: PlazaView;
  colorHex: string;
  colorCss: string;
  colorInt: number;
  shape: ShooterMarkerShape;
};

export type HypothesisBundle = {
  id: string;
  name: string;
  description: string;
  entries: ReadonlyArray<{ positionId: string; frame: number }>;
};

export type HypothesisSelection = {
  positionId: string;
  frame: number | "follow";
};

export type SolvedComparisonRay = ComparisonRay & {
  solution: TrajectorySolution;
  coneRadiusFeet: number;
  weaponLabel: string;
  claimStatus: string;
  viewId: PlazaView;
};

function definePosition(
  spec: Omit<HypothesizedPosition, "origin">,
): HypothesizedPosition {
  return {
    ...spec,
    origin: plazaPointToLegacy(spec.plazaOrigin),
  };
}

/**
 * Curated Dealey Plaza candidate shooter origins for neutral spatial geometry comparison.
 *
 * Positions are anchored in 1963 plaza coordinates (feet, Houston/Main = (0,0),
 * +X east, +Z south, Y up) and mapped to the sandbox's legacy frame via
 * `plazaPointToLegacy`. Only public primary/published sources are cited; inclusion
 * does not endorse any claim or establish forensic proof.
 */
export const HYPOTHESIZED_POSITIONS: readonly HypothesizedPosition[] = [
  definePosition({
    id: "tsbd-se-6th",
    shortLabel: "TSBD SE 6F",
    name: "TSBD 6th-Floor SE Window",
    claimStatus: "Official inquiry baseline",
    summary:
      "Southeast corner bay on the sixth floor of the Texas School Book Depository, matching the CE 883/884 rifle-in-window baseline used elsewhere on this page. Placed at the reconstructed bay; Commission figures are not independent proof of a shot path.",
    attribution:
      "Warren Commission CE 883 / CE 884 (WH17 pp. 901–902); HSCA",
    weaponLabel: "6.5×52mm Carcano ref.",
    muzzleVelocityFps: 2165,
    plazaOrigin: SURVEY_WINDOW_PLAZA,
    defaultFrame: 313,
    uncertaintyDegrees: 2.1,
    viewId: "window",
    colorHex: "#b3422f",
    colorCss: "var(--ray-tsbd-se, #b3422f)",
    colorInt: 0xb3422f,
    shape: "circle",
  }),
  definePosition({
    id: "files-knoll-fence",
    shortLabel: "Knoll Fence (Files)",
    name: "Grassy Knoll Fence (Files)",
    claimStatus: "Disputed confession / visual estimate",
    summary:
      "Visual estimate behind the six-foot wooden stockade fence roughly eight to ten feet west of the concrete wall/north pergola corner. James Files claimed to have fired a fatal shot from this vicinity; the FBI reviewed his 1994 account and found it uncorroborated and not credible.",
    attribution:
      "James Files interviews (1994); FBI Dallas file 89-DL-60165 (Vol. 4); grassy knoll witness accounts",
    weaponLabel: ".221 Fireball XP-100 ref.",
    muzzleVelocityFps: 2650,
    plazaOrigin: { x: -254, y: 2.9, z: -255 },
    defaultFrame: 313,
    uncertaintyDegrees: 3.5,
    viewId: "filesKnoll",
    colorHex: "#1d6b52",
    colorCss: "var(--ray-files-knoll, #1d6b52)",
    colorInt: 0x1d6b52,
    shape: "diamond",
  }),
  definePosition({
    id: "nicoletti-daltex-2nd",
    shortLabel: "Dal-Tex 2F",
    name: "Dal-Tex Building, 2nd Floor (Nicoletti / Dal-Tex)",
    claimStatus: "Hypothesized position / visual estimate",
    summary:
      "Second-floor west bay of the Dal-Tex Building facing Houston Street across from the TSBD. Provides a markedly flatter downward angle along Elm Street than the TSBD sixth floor. Included strictly as a geometric comparison; no physical evidence places a shooter there.",
    attribution:
      "James Files interviews (1994; transcript in FBI Dallas file 89-DL-60165, Vol. 4 — FBI deemed Files's allegations uncorroborated and not credible); Josiah Thompson, Six Seconds in Dallas (1967); Jim Marrs, Crossfire (1989)",
    weaponLabel: "Centerfire rifle ref.",
    muzzleVelocityFps: 2600,
    plazaOrigin: { x: 38, y: 20.75, z: -279.5 },
    defaultFrame: 225,
    uncertaintyDegrees: 3.0,
    viewId: "daltex2nd",
    colorHex: "#8b5a14",
    colorCss: "var(--ray-daltex, #8b5a14)",
    colorInt: 0x8b5a14,
    shape: "square",
  }),
  definePosition({
    id: "fiester-south-knoll",
    shortLabel: "South Knoll",
    name: "South Knoll / Parking Lot (Fiester / Plumlee)",
    claimStatus: "Disputed forensic claim / visual estimate",
    summary:
      "South knoll embankment overlooking the south parking lot and south end of the Triple Underpass. Sherry Fiester's blood-spatter and head-orientation reconstruction projected the Z313 head-shot cone toward this south-side sector rather than the north grassy knoll; Tosh Plumlee's 1992 account likewise describes a sound from the south side. Neither the Warren Commission nor the HSCA adopted a south-knoll shot; included strictly for geometric comparison.",
    attribution:
      "Sherry Fiester, Enemy of the Truth (2012); Tosh Plumlee 1992 Dealey Plaza account",
    weaponLabel: "Centerfire rifle ref.",
    muzzleVelocityFps: 2600,
    plazaOrigin: { x: -335, y: -6.0, z: 185 },
    defaultFrame: 313,
    uncertaintyDegrees: 4.0,
    viewId: "southKnoll",
    colorHex: "#6b3fa0",
    colorCss: "var(--ray-south-knoll, #6b3fa0)",
    colorInt: 0x6b3fa0,
    shape: "triangle",
  }),
  definePosition({
    id: "records-bldg-roof",
    shortLabel: "Records Roof",
    name: "Dallas County Records Building Roof",
    claimStatus: "Hypothesized position / visual estimate",
    summary:
      "West roof parapet of the Dallas County Records Building east of Houston Street. Frequently discussed in multi-shooter crossfire hypotheses as an elevated rear-left line of sight over Dealey Plaza lawns.",
    attribution:
      "Josiah Thompson, Six Seconds in Dallas (1967); Jim Marrs, Crossfire (1989)",
    weaponLabel: "Centerfire rifle ref.",
    muzzleVelocityFps: 2600,
    plazaOrigin: { x: 39, y: 95, z: -150 },
    defaultFrame: 225,
    uncertaintyDegrees: 3.5,
    viewId: "recordsRoof",
    colorHex: "#1f5f8b",
    colorCss: "var(--ray-records-roof, #1f5f8b)",
    colorInt: 0x1f5f8b,
    shape: "hexagon",
  }),
  definePosition({
    id: "elm-storm-drain",
    shortLabel: "Storm Drain",
    name: "Elm Street North Storm Drain",
    claimStatus: "Disputed hypothesis / visual estimate",
    summary:
      "Near-curb position along the north side of Elm Street approaching the Triple Underpass. Cited in some secondary conspiracy literature as a low-angle frontal position and explicitly disputed by other researchers.",
    attribution:
      "Secondary conspiracy literature (variously attributing a curb-level frontal shot; disputed by other researchers)",
    weaponLabel: "Curb-level frontal ref.",
    muzzleVelocityFps: 2165,
    plazaOrigin: { x: -395, y: -22.0, z: -78 },
    defaultFrame: 313,
    uncertaintyDegrees: 4.5,
    viewId: "stormDrain",
    colorHex: "#9c2f6b",
    colorCss: "var(--ray-storm-drain, #9c2f6b)",
    colorInt: 0x9c2f6b,
    shape: "cross",
  }),
  definePosition({
    id: "tsbd-sw-6th",
    shortLabel: "TSBD SW 6F",
    name: "TSBD 6th-Floor SW Window",
    claimStatus: "Witness-cited alternate bay / visual estimate",
    summary:
      "Westernmost south-facade bay on the TSBD sixth floor. Included to compare the sightline described by Arnold Rowland, who testified to seeing two men on the sixth floor before the motorcade arrived.",
    attribution:
      "Arnold Rowland testimony (Warren Commission Vol. 2, pp. 165–190)",
    weaponLabel: "6.5×52mm Carcano ref.",
    muzzleVelocityFps: 2165,
    plazaOrigin: { x: -113.75, y: 64.71428571428571, z: -275 },
    defaultFrame: 225,
    uncertaintyDegrees: 2.5,
    viewId: "depository",
    colorHex: "#3f6d3a",
    colorCss: "var(--ray-tsbd-sw, #3f6d3a)",
    colorInt: 0x3f6d3a,
    shape: "ring",
  }),
];

export const HYPOTHESIS_BUNDLES: readonly HypothesisBundle[] = [
  {
    id: "official-baseline",
    name: "Official baseline (TSBD SE)",
    description: "CE 883/884 sixth-floor southeast window baseline only.",
    entries: [{ positionId: "tsbd-se-6th", frame: 313 }],
  },
  {
    id: "files-outfit",
    name: "Files / Chicago Outfit",
    description:
      "James Files (grassy knoll fence, Z313) paired with Dal-Tex 2nd floor (Z225).",
    entries: [
      { positionId: "files-knoll-fence", frame: 313 },
      { positionId: "nicoletti-daltex-2nd", frame: 225 },
    ],
  },
  {
    id: "fiester-plumlee",
    name: "Fiester / Plumlee crossfire",
    description:
      "South Knoll Z313 projection paired with rear Dal-Tex 2nd floor and TSBD SE rays at Z225.",
    entries: [
      { positionId: "fiester-south-knoll", frame: 313 },
      { positionId: "nicoletti-daltex-2nd", frame: 225 },
      { positionId: "tsbd-se-6th", frame: 225 },
    ],
  },
  {
    id: "three-team-crossfire",
    name: "Three-team crossfire",
    description:
      "TSBD SE, Dal-Tex 2nd floor, County Records roof (Z225), and grassy knoll fence (Z313).",
    entries: [
      { positionId: "tsbd-se-6th", frame: 225 },
      { positionId: "nicoletti-daltex-2nd", frame: 225 },
      { positionId: "files-knoll-fence", frame: 313 },
      { positionId: "records-bldg-roof", frame: 225 },
    ],
  },
];

export function getHypothesizedPosition(
  id: string,
): HypothesizedPosition | null {
  return HYPOTHESIZED_POSITIONS.find((pos) => pos.id === id) ?? null;
}

export function resolveFrameTarget(frame: number): {
  frame: number;
  target: TrajectoryPoint;
} {
  const sample = buildTrajectoryFrameSample(frame);
  if (sample) {
    return { frame: sample.frame, target: sample.target };
  }
  return { frame: 313, target: surveyFrameTrajectory(313) };
}

export function buildSolvedComparisonRays(
  selections: readonly HypothesisSelection[],
  activeScrubberFrame: number,
  showCones: boolean,
): SolvedComparisonRay[] {
  const rays: SolvedComparisonRay[] = [];
  for (const selection of selections) {
    const pos = getHypothesizedPosition(selection.positionId);
    if (!pos) continue;
    const requestedFrame =
      selection.frame === "follow" ? activeScrubberFrame : selection.frame;
    const resolved = resolveFrameTarget(requestedFrame);
    const solution = solveTrajectory(
      pos.origin,
      resolved.target,
      pos.muzzleVelocityFps,
    );
    const coneRadiusFeet =
      Math.tan((pos.uncertaintyDegrees * Math.PI) / 180) *
      solution.lineDistanceFeet;
    rays.push({
      id: pos.id,
      shortLabel: pos.shortLabel,
      name: pos.name,
      colorHex: pos.colorHex,
      colorCss: pos.colorCss,
      colorInt: pos.colorInt,
      shape: pos.shape,
      origin: pos.origin,
      target: resolved.target,
      targetFrame: resolved.frame,
      uncertaintyDegrees: pos.uncertaintyDegrees,
      muzzleVelocityFps: pos.muzzleVelocityFps,
      showCone: showCones,
      solution,
      coneRadiusFeet,
      weaponLabel: pos.weaponLabel,
      claimStatus: pos.claimStatus,
      viewId: pos.viewId,
    });
  }
  return rays;
}
