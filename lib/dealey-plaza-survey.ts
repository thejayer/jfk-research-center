import surveyJson from "./dealey-plaza-survey.json";
import { PLAZA_ELM_CENTERLINE_XZ } from "./plaza-elm-centerline";
import { plazaPointToLegacy } from "./plaza-legacy-transform";
import { solveTrajectory, type TrajectoryPoint } from "./trajectory";

export type SurveyDms = { degrees: number; minutes: number };

export type Ce884Row = {
  label: string;
  zapruderFrame: number | null;
  stationLabel: string | null;
  stationFeet: number | null;
  elevationFeet: number;
  rifleAngle: SurveyDms;
  rifleLineOfSightFeet: number;
  bridgeAngle: SurveyDms;
  bridgeLineOfSightFeet: number;
};

export type SurveySightlineMeasurement = {
  lineDistanceFeet: number;
  horizontalDistanceFeet: number;
  depressionDegrees: number;
};

export type SurveySightlineCheck = SurveySightlineMeasurement & {
  id: string;
  expectedDistanceFeet: number;
  expectedDepressionDegrees: number;
  distanceErrorFeet: number;
  depressionErrorDegrees: number;
  pass: boolean;
};

export type PositionACircleIntersection = {
  alongBaselineFeet: number;
  offLineFeet: number;
  downBaseline: boolean;
  windowSide: boolean;
};

export type Ce902Z313Readout = SurveySightlineMeasurement & {
  id: "ce902-z313";
  expectedDistanceFeet: number;
  expectedDepressionDegrees: number;
  distanceErrorFeet: number;
  depressionErrorDegrees: number;
  repeatsCe884Z313: true;
  independentCorroboration: false;
  label: string;
};

export type RangeVsStationFit = {
  alongBaselineOffsetFeet: number;
  windowDistanceFromCSquared: number;
  windowDistanceFromCFeet: number;
  offLineDistanceFeet: number;
  maxResidualFeet: number;
  rmsResidualFeet: number;
};

export type StationCBaseline = {
  origin: TrajectoryPoint;
  unit: { x: number; z: number };
  bearingFromEastDegrees: number;
  windowAlongBaselineFeet: number;
  windowOffLineFeet: number;
  geometryChoice: string;
};

export type Ce884RangeResidual = {
  label: string;
  zapruderFrame: number | null;
  stationFeet: number | null;
  observedHorizontalFeet: number;
  predictedHorizontalFeet: number;
  residualFeet: number;
};

export type PlacedFrameVsScene = {
  frame: number;
  placedX: number;
  placedZ: number;
  placedY: number;
  roadY: number;
  roadGapFeet: number;
  elmLateralOffsetFeet: number;
};

/** Honest agreement claimed for CE 884 residual readouts. */
export const SURVEY_HONEST_TOLERANCE_FEET = 1;

const DISTANCE_TOLERANCE_FEET = SURVEY_HONEST_TOLERANCE_FEET;
const DEPRESSION_TOLERANCE_DEGREES = 0.5;

export const CE884_NOT_PROOF = surveyJson.notProof;
export const CE884_DISPUTES = surveyJson.disputes;
export const SURVEY_CITATIONS = surveyJson.citations;
export const CE883_READABLE = surveyJson.ce883Readable;
export const SURVEY_OMITTED_FIGURES = surveyJson.omitted;
export const CE884_ROWS: readonly Ce884Row[] = surveyJson.ce884.rows;
export const CE902 = surveyJson.ce902;
export const STATION_C = surveyJson.stationC;
export const STATION_C_FEET = surveyJson.stationC.stationFeet;
export const HOUSTON_WEST_CURB_PLAZA_X =
  surveyJson.stationC.houstonWestCurbPlazaX;
export const SHANEYFELT_DISTANCE_TO_STATION_C_FEET = surveyJson.stationC
  .shaneyfeltDistanceToStationCFeet as Readonly<Record<string, number>>;
export const SHANEYFELT_POSITION_A_DISTANCE_TO_STATION_C_FEET =
  surveyJson.stationC.shaneyfeltPositionADistanceToStationCFeet;

export const SURVEY_WINDOW_PLAZA: TrajectoryPoint = {
  x: surveyJson.placement.rifleInWindowPlaza[0]!,
  y: surveyJson.placement.rifleInWindowPlaza[1]!,
  z: surveyJson.placement.rifleInWindowPlaza[2]!,
};

export const SURVEY_WINDOW_ORIGIN: TrajectoryPoint =
  plazaPointToLegacy(SURVEY_WINDOW_PLAZA);

export const CE884_ZAPRUDER_ROWS: readonly Ce884Row[] = CE884_ROWS.filter(
  (row): row is Ce884Row & { zapruderFrame: number } =>
    row.zapruderFrame != null,
);

export const STATION_C_BASELINE_GEOMETRY_CHOICE =
  "Station C is anchored on Houston's west curb (scene x = -20). Of the two points at the fitted window-to-C distance, C south of the TSBD south wall sits on the Houston/Elm corner; the north candidate would put C inside the depository. The baseline unit is the (W−C)·û = −b solution that heads down Elm toward the underpass (west and south) with the window on the RIGHT (NW/TSBD) side of û, facing down Elm.";

export const SCENE_ELM_OFFSET_NOTE =
  "Lateral offsets are plan distances to the scene Elm centerline, the same centripetal Catmull-Rom used to draw the Elm ribbon (closed=false, tension=0.5).";

/** Must match `ribbon(elm, 40)` in components/dealey-plaza/plaza-1963.ts: CatmullRomCurve3 defaults. */
export const SCENE_ELM_CATMULLROM = {
  closed: false,
  curveType: "centripetal" as const,
  tension: 0.5,
  lift: 0.18,
};

export const SCENE_ELM_CENTERLINE_XZ = PLAZA_ELM_CENTERLINE_XZ;

export const POSITION_A_PLACEMENT_SENTENCE =
  "Position A's station cell is blank, and A is placed by range only along an assumed direction parallel to the baseline through the window.";

export const CE902_Z313_REPEAT_LABEL =
  "CE 902's Z313 rifle figures repeat CE 884's Z313 row; this residual is a readout, not independent corroboration.";

export function dmsToDegrees(angle: SurveyDms): number {
  return angle.degrees + angle.minutes / 60;
}

export function formatDms(angle: SurveyDms): string {
  const sign = angle.degrees < 0 || angle.minutes < 0 ? "−" : "";
  const degrees = Math.abs(angle.degrees);
  const minutes = Math.abs(angle.minutes);
  return `${sign}${degrees}°${String(minutes).padStart(2, "0")}′`;
}

export function rifleHorizontalRangeFeet(row: Ce884Row): number {
  const angle = (dmsToDegrees(row.rifleAngle) * Math.PI) / 180;
  return row.rifleLineOfSightFeet * Math.cos(angle);
}

export function bridgeHorizontalRangeFeet(row: Ce884Row): number {
  const angle = (dmsToDegrees(row.bridgeAngle) * Math.PI) / 180;
  return row.bridgeLineOfSightFeet * Math.cos(angle);
}

export function distanceToStationCFeet(row: Ce884Row): number | null {
  if (row.stationFeet == null) return null;
  return row.stationFeet - STATION_C_FEET;
}

/**
 * Least squares for r_i^2 = t_i^2 + 2 b t_i + c over CE 884 Zapruder rows.
 * t_i = station_i − 2+34.5; r_i is a horizontal range (rifle or bridge).
 */
export function fitRangeSquaredVsStation(
  rangeFeet: (row: Ce884Row) => number,
): RangeVsStationFit {
  const samples = CE884_ZAPRUDER_ROWS.map((row) => {
    const t = row.stationFeet! - STATION_C_FEET;
    const range = rangeFeet(row);
    return { t, y: range * range - t * t, range };
  });
  const n = samples.length;
  let sumT = 0;
  let sumY = 0;
  let sumTT = 0;
  let sumTY = 0;
  for (const sample of samples) {
    sumT += sample.t;
    sumY += sample.y;
    sumTT += sample.t * sample.t;
    sumTY += sample.t * sample.y;
  }
  const twoB = (n * sumTY - sumT * sumY) / (n * sumTT - sumT * sumT);
  const c = (sumY - twoB * sumT) / n;
  const b = twoB / 2;
  const residuals = samples.map((sample) => {
    const predicted = Math.sqrt(
      sample.t * sample.t + 2 * b * sample.t + c,
    );
    return sample.range - predicted;
  });
  const maxResidualFeet = Math.max(
    ...residuals.map((residual) => Math.abs(residual)),
  );
  const rmsResidualFeet = Math.sqrt(
    residuals.reduce((sum, residual) => sum + residual * residual, 0) / n,
  );
  return {
    alongBaselineOffsetFeet: b,
    windowDistanceFromCSquared: c,
    windowDistanceFromCFeet: Math.sqrt(c),
    offLineDistanceFeet: Math.sqrt(Math.max(0, c - b * b)),
    maxResidualFeet,
    rmsResidualFeet,
  };
}

export const RIFLE_BASELINE_FIT = fitRangeSquaredVsStation(
  rifleHorizontalRangeFeet,
);
export const BRIDGE_BASELINE_FIT = fitRangeSquaredVsStation(
  bridgeHorizontalRangeFeet,
);

function solveStationCBaseline(fit: RangeVsStationFit): StationCBaseline {
  const window = SURVEY_WINDOW_PLAZA;
  const cX = HOUSTON_WEST_CURB_PLAZA_X;
  const b = fit.alongBaselineOffsetFeet;
  const c = fit.windowDistanceFromCSquared;
  const d = fit.offLineDistanceFeet;
  const dx = window.x - cX;
  const southOffset = Math.sqrt(Math.max(0, c - dx * dx));
  // C south of the TSBD south wall, on Houston at Elm — not north into the building.
  const cZ = window.z + southOffset;
  const vX = window.x - cX;
  const vZ = window.z - cZ;
  const jx = -vZ;
  const jz = vX;
  // û_minus: down Elm (west and south); window on the TSBD / right (NW) side of û, facing down Elm.
  let uX = (-b / c) * vX - (d / c) * jx;
  let uZ = (-b / c) * vZ - (d / c) * jz;
  const length = Math.hypot(uX, uZ) || 1;
  uX /= length;
  uZ /= length;
  return {
    origin: { x: cX, y: 0, z: cZ },
    unit: { x: uX, z: uZ },
    bearingFromEastDegrees: (Math.atan2(uZ, uX) * 180) / Math.PI,
    windowAlongBaselineFeet: b,
    windowOffLineFeet: d,
    geometryChoice: STATION_C_BASELINE_GEOMETRY_CHOICE,
  };
}

export const STATION_C_BASELINE = solveStationCBaseline(RIFLE_BASELINE_FIT);
export const STATION_C_PLAZA = STATION_C_BASELINE.origin;

export function impliedWindowElevationFeet(row: Ce884Row): number {
  const angle = (dmsToDegrees(row.rifleAngle) * Math.PI) / 180;
  return row.elevationFeet + row.rifleLineOfSightFeet * Math.sin(angle);
}

export function impliedWindowElevationStats(): {
  values: Array<{ label: string; elevationFeet: number }>;
  minFeet: number;
  maxFeet: number;
  spreadFeet: number;
  meanFeet: number;
} {
  const values = CE884_ROWS.map((row) => ({
    label: row.label,
    elevationFeet: impliedWindowElevationFeet(row),
  }));
  const elevations = values.map((item) => item.elevationFeet);
  const minFeet = Math.min(...elevations);
  const maxFeet = Math.max(...elevations);
  const meanFeet =
    elevations.reduce((sum, value) => sum + value, 0) / elevations.length;
  return { values, minFeet, maxFeet, spreadFeet: maxFeet - minFeet, meanFeet };
}

export const WINDOW_ELEVATION_DATUM_FEET =
  SURVEY_WINDOW_PLAZA.y - impliedWindowElevationStats().meanFeet;

function predictedHorizontalFromFit(
  t: number,
  fit: RangeVsStationFit,
): number {
  return Math.sqrt(
    t * t + 2 * fit.alongBaselineOffsetFeet * t + fit.windowDistanceFromCSquared,
  );
}

export function placeCe884RowPlaza(row: Ce884Row): TrajectoryPoint {
  const y = row.elevationFeet + WINDOW_ELEVATION_DATUM_FEET;
  if (row.stationFeet == null) {
    // Position A: station cell blank. Place by horizontal rifle range only
    // along an assumed direction parallel to the baseline through the window.
    // Do not invent a station.
    const range = rifleHorizontalRangeFeet(row);
    return {
      x: SURVEY_WINDOW_PLAZA.x + STATION_C_BASELINE.unit.x * range,
      y,
      z: SURVEY_WINDOW_PLAZA.z + STATION_C_BASELINE.unit.z * range,
    };
  }
  const t = row.stationFeet - STATION_C_FEET;
  return {
    x: STATION_C_PLAZA.x + STATION_C_BASELINE.unit.x * t,
    y,
    z: STATION_C_PLAZA.z + STATION_C_BASELINE.unit.z * t,
  };
}

export function placeCe884RowTrajectory(row: Ce884Row): TrajectoryPoint {
  return plazaPointToLegacy(placeCe884RowPlaza(row));
}

export function getCe884Row(frame: number): Ce884Row | null {
  return CE884_ROWS.find((row) => row.zapruderFrame === frame) ?? null;
}

export function surveyFrameTrajectory(frame: number): TrajectoryPoint {
  const row = getCe884Row(frame);
  if (!row) {
    throw new Error(`CE 884 has no Zapruder frame ${frame}`);
  }
  return placeCe884RowTrajectory(row);
}

export function measureSightline(
  origin: TrajectoryPoint,
  target: TrajectoryPoint,
): SurveySightlineMeasurement {
  const solution = solveTrajectory(origin, target);
  return {
    lineDistanceFeet: solution.lineDistanceFeet,
    horizontalDistanceFeet: solution.horizontalDistanceFeet,
    depressionDegrees: -solution.elevationAngleDegrees,
  };
}

export function checkSightlineAgainstRow(
  origin: TrajectoryPoint,
  target: TrajectoryPoint,
  row: Ce884Row,
): SurveySightlineCheck {
  const measured = measureSightline(origin, target);
  const expectedDistanceFeet = row.rifleLineOfSightFeet;
  const expectedDepressionDegrees = dmsToDegrees(row.rifleAngle);
  const distanceErrorFeet = measured.lineDistanceFeet - expectedDistanceFeet;
  const depressionErrorDegrees =
    measured.depressionDegrees - expectedDepressionDegrees;
  return {
    id: `ce884-${row.label}`,
    ...measured,
    expectedDistanceFeet,
    expectedDepressionDegrees,
    distanceErrorFeet,
    depressionErrorDegrees,
    pass:
      Math.abs(distanceErrorFeet) <= DISTANCE_TOLERANCE_FEET &&
      Math.abs(depressionErrorDegrees) <= DEPRESSION_TOLERANCE_DEGREES,
  };
}

export function checkCe884Table(
  origin: TrajectoryPoint = SURVEY_WINDOW_ORIGIN,
): SurveySightlineCheck[] {
  return CE884_ZAPRUDER_ROWS.map((row) =>
    checkSightlineAgainstRow(origin, placeCe884RowTrajectory(row), row),
  );
}

export function checkCe902Z313(
  origin: TrajectoryPoint,
  target: TrajectoryPoint,
): Ce902Z313Readout {
  const measured = measureSightline(origin, target);
  const expectedDistanceFeet = CE902.distanceToRifleFeet;
  const expectedDepressionDegrees = dmsToDegrees(CE902.angleToRifle);
  const distanceErrorFeet = measured.lineDistanceFeet - expectedDistanceFeet;
  const depressionErrorDegrees =
    measured.depressionDegrees - expectedDepressionDegrees;
  return {
    id: "ce902-z313",
    ...measured,
    expectedDistanceFeet,
    expectedDepressionDegrees,
    distanceErrorFeet,
    depressionErrorDegrees,
    repeatsCe884Z313: true,
    independentCorroboration: false,
    label: CE902_Z313_REPEAT_LABEL,
  };
}

export const SURVEY_SIGHTLINE_TOLERANCE = {
  distanceFeet: DISTANCE_TOLERANCE_FEET,
  depressionDegrees: DEPRESSION_TOLERANCE_DEGREES,
} as const;

export function ce884RifleRangeResiduals(): Ce884RangeResidual[] {
  return CE884_ZAPRUDER_ROWS.map((row) => {
    const t = row.stationFeet! - STATION_C_FEET;
    const observedHorizontalFeet = rifleHorizontalRangeFeet(row);
    const predictedHorizontalFeet = predictedHorizontalFromFit(
      t,
      RIFLE_BASELINE_FIT,
    );
    return {
      label: row.label,
      zapruderFrame: row.zapruderFrame,
      stationFeet: row.stationFeet,
      observedHorizontalFeet,
      predictedHorizontalFeet,
      residualFeet: observedHorizontalFeet - predictedHorizontalFeet,
    };
  });
}

export function ce884BridgeRangeResiduals(): Ce884RangeResidual[] {
  return CE884_ZAPRUDER_ROWS.map((row) => {
    const t = row.stationFeet! - STATION_C_FEET;
    const observedHorizontalFeet = bridgeHorizontalRangeFeet(row);
    const predictedHorizontalFeet = predictedHorizontalFromFit(
      t,
      BRIDGE_BASELINE_FIT,
    );
    return {
      label: row.label,
      zapruderFrame: row.zapruderFrame,
      stationFeet: row.stationFeet,
      observedHorizontalFeet,
      predictedHorizontalFeet,
      residualFeet: observedHorizontalFeet - predictedHorizontalFeet,
    };
  });
}

export function positionAShaneyfeltRangeIntersections(): {
  intersections: [PositionACircleIntersection, PositionACircleIntersection];
  windowSideDownBaseline: PositionACircleIntersection;
} {
  const row = CE884_ROWS.find((item) => item.label === "A");
  if (!row) {
    throw new Error("CE 884 Position A is required");
  }
  const radiusFromWindow = rifleHorizontalRangeFeet(row);
  const radiusFromC = SHANEYFELT_POSITION_A_DISTANCE_TO_STATION_C_FEET;
  const origin = STATION_C_PLAZA;
  const window = SURVEY_WINDOW_PLAZA;
  const unit = STATION_C_BASELINE.unit;
  const windowAlong =
    (window.x - origin.x) * unit.x + (window.z - origin.z) * unit.z;
  let normalX = window.x - origin.x - windowAlong * unit.x;
  let normalZ = window.z - origin.z - windowAlong * unit.z;
  const normalLength = Math.hypot(normalX, normalZ) || 1;
  normalX /= normalLength;
  normalZ /= normalLength;
  const dx = window.x - origin.x;
  const dz = window.z - origin.z;
  const centerDistance = Math.hypot(dx, dz);
  const alongCenters =
    (radiusFromC * radiusFromC -
      radiusFromWindow * radiusFromWindow +
      centerDistance * centerDistance) /
    (2 * centerDistance);
  const height = Math.sqrt(
    Math.max(0, radiusFromC * radiusFromC - alongCenters * alongCenters),
  );
  const ux = dx / centerDistance;
  const uz = dz / centerDistance;
  const px = -uz;
  const pz = ux;
  const intersections = ([1, -1] as const).map((sign) => {
    const x = origin.x + alongCenters * ux + sign * height * px;
    const z = origin.z + alongCenters * uz + sign * height * pz;
    const alongBaselineFeet =
      (x - origin.x) * unit.x + (z - origin.z) * unit.z;
    const offLineFeet =
      (x - origin.x) * normalX + (z - origin.z) * normalZ;
    return {
      alongBaselineFeet,
      offLineFeet,
      downBaseline: alongBaselineFeet > 0,
      windowSide: offLineFeet > 0,
    };
  }) as [PositionACircleIntersection, PositionACircleIntersection];
  const windowSideDownBaseline = intersections.find(
    (point) => point.downBaseline && point.windowSide,
  );
  if (!windowSideDownBaseline) {
    throw new Error(
      "Position A 44 ft / range circle intersection has no down-baseline window-side root",
    );
  }
  return { intersections, windowSideDownBaseline };
}

export function positionAOffBaseline(): {
  placed: TrajectoryPoint;
  stationInvented: false;
  rePlacedUsingShaneyfelt44: false;
  horizontalRangeFeet: number;
  shaneyfeltDistanceToStationCFeet: number;
  placedDistanceToStationCFeet: number;
  windowSideDownBaselineOffLineFeet: number;
} {
  const row = CE884_ROWS.find((item) => item.label === "A");
  if (!row) {
    throw new Error("CE 884 Position A is required");
  }
  const placed = placeCe884RowPlaza(row);
  const { windowSideDownBaseline } = positionAShaneyfeltRangeIntersections();
  return {
    placed,
    stationInvented: false,
    rePlacedUsingShaneyfelt44: false,
    horizontalRangeFeet: rifleHorizontalRangeFeet(row),
    shaneyfeltDistanceToStationCFeet:
      SHANEYFELT_POSITION_A_DISTANCE_TO_STATION_C_FEET,
    placedDistanceToStationCFeet: Math.hypot(
      placed.x - STATION_C_PLAZA.x,
      placed.z - STATION_C_PLAZA.z,
    ),
    windowSideDownBaselineOffLineFeet: windowSideDownBaseline.offLineFeet,
  };
}

export function positionADiscrepancyCopy(): string {
  const readout = positionAOffBaseline();
  return (
    `Station cell blank, so placed by rifle range only (${readout.horizontalRangeFeet.toFixed(1)} ft); no station is invented. ` +
    `Shaneyfelt gives Position A ${readout.shaneyfeltDistanceToStationCFeet} ft from Station C; the range-only placement puts A ${readout.placedDistanceToStationCFeet.toFixed(2)} ft from C. ` +
    `Position A was not re-placed using the 44 ft figure. ` +
    `A point ${readout.shaneyfeltDistanceToStationCFeet} ft from Station C and ${readout.horizontalRangeFeet.toFixed(1)} ft (horizontal range) from the window exists about ${readout.windowSideDownBaselineOffLineFeet.toFixed(1)} ft off the line, so the gap tests the placement assumption, not the survey.`
  );
}

/** Must match `grade` in components/dealey-plaza/plaza-1963.ts. */
export function plazaRoadGradeAtX(x: number): number {
  return Math.min(0, Math.max(-24, (x * 24) / 425));
}

type CatmullRomPoint = { x: number; y: number; z: number };

function distanceToSquared(a: CatmullRomPoint, b: CatmullRomPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

function extrapolatePoint(
  keep: CatmullRomPoint,
  away: CatmullRomPoint,
): CatmullRomPoint {
  return {
    x: 2 * keep.x - away.x,
    y: 2 * keep.y - away.y,
    z: 2 * keep.z - away.z,
  };
}

/**
 * Pure-TS match of THREE.CatmullRomCurve3.getPoint for centripetal,
 * closed=false, tension=0.5 — including t1*=dt1; t2*=dt1 tangent rescale.
 * Do not import three.js here; the client bundle must keep three.js in
 * plaza-1963.ts and plaza-scene.tsx only.
 */
function catmullRomCentripetalPoint(
  points: readonly CatmullRomPoint[],
  t: number,
  closed: boolean,
): CatmullRomPoint {
  const count = points.length;
  const scaled = (count - (closed ? 0 : 1)) * t;
  let index = Math.floor(scaled);
  let weight = scaled - index;
  if (!closed && weight === 0 && index === count - 1) {
    index = count - 2;
    weight = 1;
  }
  const p0 =
    closed || index > 0
      ? points[(index - 1 + count) % count]!
      : extrapolatePoint(points[0]!, points[1]!);
  const p1 = points[index % count]!;
  const p2 = points[(index + 1) % count]!;
  const p3 =
    closed || index + 2 < count
      ? points[(index + 2) % count]!
      : extrapolatePoint(points[count - 1]!, points[count - 2]!);
  const pow = 0.25;
  let dt0 = Math.pow(distanceToSquared(p0, p1), pow);
  let dt1 = Math.pow(distanceToSquared(p1, p2), pow);
  let dt2 = Math.pow(distanceToSquared(p2, p3), pow);
  if (dt1 < 1e-4) dt1 = 1;
  if (dt0 < 1e-4) dt0 = dt1;
  if (dt2 < 1e-4) dt2 = dt1;
  const sample = (x0: number, x1: number, x2: number, x3: number) => {
    let tangent1 =
      (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
    let tangent2 =
      (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
    tangent1 *= dt1;
    tangent2 *= dt1;
    const c0 = x1;
    const c1 = tangent1;
    const c2 = -3 * x1 + 3 * x2 - 2 * tangent1 - tangent2;
    const c3 = 2 * x1 - 2 * x2 + tangent1 + tangent2;
    return c0 + c1 * weight + c2 * weight * weight + c3 * weight * weight * weight;
  };
  return {
    x: sample(p0.x, p1.x, p2.x, p3.x),
    y: sample(p0.y, p1.y, p2.y, p3.y),
    z: sample(p0.z, p1.z, p2.z, p3.z),
  };
}

function sceneElmControlPoints(): CatmullRomPoint[] {
  return SCENE_ELM_CENTERLINE_XZ.map(([x, z]) => ({
    x,
    y: plazaRoadGradeAtX(x) + SCENE_ELM_CATMULLROM.lift,
    z,
  }));
}

export function sceneElmCenterlinePoint(t: number): CatmullRomPoint {
  return catmullRomCentripetalPoint(
    sceneElmControlPoints(),
    t,
    SCENE_ELM_CATMULLROM.closed,
  );
}

export function distanceToSceneElmCenterline(
  x: number,
  z: number,
): number {
  let best = Infinity;
  const samples = 1024;
  for (let i = 0; i <= samples; i += 1) {
    const point = sceneElmCenterlinePoint(i / samples);
    const dist = Math.hypot(x - point.x, z - point.z);
    if (dist < best) best = dist;
  }
  return best;
}

export function placedFramesVsRoadGrade(): Array<{
  frame: number;
  placedY: number;
  roadY: number;
  deltaFeet: number;
}> {
  return placedFramesVsScene().map((row) => ({
    frame: row.frame,
    placedY: row.placedY,
    roadY: row.roadY,
    deltaFeet: row.roadGapFeet,
  }));
}

export function placedFramesVsScene(): PlacedFrameVsScene[] {
  return CE884_ZAPRUDER_ROWS.map((row) => {
    const placed = placeCe884RowPlaza(row);
    const roadY = plazaRoadGradeAtX(placed.x);
    return {
      frame: row.zapruderFrame!,
      placedX: placed.x,
      placedZ: placed.z,
      placedY: placed.y,
      roadY,
      roadGapFeet: placed.y - roadY,
      elmLateralOffsetFeet: distanceToSceneElmCenterline(placed.x, placed.z),
    };
  });
}

export function stationSpacing161to313(): {
  stationDeltaFeet: number;
  alongRayHorizontalFeet: number;
  placedHorizontalFeet: number;
} {
  const first = getCe884Row(161);
  const last = getCe884Row(313);
  if (first?.stationFeet == null || last?.stationFeet == null) {
    throw new Error("CE 884 Z161/Z313 station numbers are required");
  }
  const firstAngle = (dmsToDegrees(first.rifleAngle) * Math.PI) / 180;
  const lastAngle = (dmsToDegrees(last.rifleAngle) * Math.PI) / 180;
  const alongRayHorizontalFeet =
    last.rifleLineOfSightFeet * Math.cos(lastAngle) -
    first.rifleLineOfSightFeet * Math.cos(firstAngle);
  const firstPlaza = placeCe884RowPlaza(first);
  const lastPlaza = placeCe884RowPlaza(last);
  return {
    stationDeltaFeet: last.stationFeet - first.stationFeet,
    alongRayHorizontalFeet,
    placedHorizontalFeet: Math.hypot(
      lastPlaza.x - firstPlaza.x,
      lastPlaza.z - firstPlaza.z,
    ),
  };
}
