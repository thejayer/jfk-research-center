import surveyJson from "./dealey-plaza-survey.json";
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

const DISTANCE_TOLERANCE_FEET = 0.05;
const DEPRESSION_TOLERANCE_DEGREES = 0.03;

export const CE884_NOT_PROOF = surveyJson.notProof;
export const CE884_DISPUTES = surveyJson.disputes;
export const SURVEY_CITATIONS = surveyJson.citations;
export const CE883_READABLE = surveyJson.ce883Readable;
export const SURVEY_OMITTED_FIGURES = surveyJson.omitted;
export const CE884_ROWS: readonly Ce884Row[] = surveyJson.ce884.rows;
export const CE902 = surveyJson.ce902;

export const SURVEY_WINDOW_PLAZA: TrajectoryPoint = {
  x: surveyJson.placement.rifleInWindowPlaza[0]!,
  y: surveyJson.placement.rifleInWindowPlaza[1]!,
  z: surveyJson.placement.rifleInWindowPlaza[2]!,
};

const DOWN_ELM_PLAZA = surveyJson.placement.downElmPlazaXZ;
const downElmDx = DOWN_ELM_PLAZA[0]! - SURVEY_WINDOW_PLAZA.x;
const downElmDz = DOWN_ELM_PLAZA[1]! - SURVEY_WINDOW_PLAZA.z;
const downElmLength = Math.hypot(downElmDx, downElmDz) || 1;
const DOWN_ELM_U = {
  x: downElmDx / downElmLength,
  z: downElmDz / downElmLength,
};

export const SURVEY_WINDOW_ORIGIN: TrajectoryPoint =
  plazaPointToLegacy(SURVEY_WINDOW_PLAZA);

export const CE884_ZAPRUDER_ROWS: readonly Ce884Row[] = CE884_ROWS.filter(
  (row): row is Ce884Row & { zapruderFrame: number } =>
    row.zapruderFrame != null,
);

export function dmsToDegrees(angle: SurveyDms): number {
  return angle.degrees + angle.minutes / 60;
}

export function formatDms(angle: SurveyDms): string {
  const sign = angle.degrees < 0 || angle.minutes < 0 ? "−" : "";
  const degrees = Math.abs(angle.degrees);
  const minutes = Math.abs(angle.minutes);
  return `${sign}${degrees}°${String(minutes).padStart(2, "0")}′`;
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

export function placeCe884RowPlaza(row: Ce884Row): TrajectoryPoint {
  const angle = (dmsToDegrees(row.rifleAngle) * Math.PI) / 180;
  const horizontal = row.rifleLineOfSightFeet * Math.cos(angle);
  const drop = row.rifleLineOfSightFeet * Math.sin(angle);
  return {
    x: SURVEY_WINDOW_PLAZA.x + DOWN_ELM_U.x * horizontal,
    y: SURVEY_WINDOW_PLAZA.y - drop,
    z: SURVEY_WINDOW_PLAZA.z + DOWN_ELM_U.z * horizontal,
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
): SurveySightlineCheck {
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
    pass:
      Math.abs(distanceErrorFeet) <= DISTANCE_TOLERANCE_FEET &&
      Math.abs(depressionErrorDegrees) <= DEPRESSION_TOLERANCE_DEGREES,
  };
}

export const SURVEY_SIGHTLINE_TOLERANCE = {
  distanceFeet: DISTANCE_TOLERANCE_FEET,
  depressionDegrees: DEPRESSION_TOLERANCE_DEGREES,
} as const;

/** Must match `grade` in components/dealey-plaza/plaza-1963.ts. */
export function plazaRoadGradeAtX(x: number): number {
  return Math.min(0, Math.max(-24, (x * 24) / 425));
}

export function impliedWindowElevationFeet(row: Ce884Row): number {
  const angle = (dmsToDegrees(row.rifleAngle) * Math.PI) / 180;
  return row.elevationFeet + row.rifleLineOfSightFeet * Math.sin(angle);
}

export function impliedWindowElevationStats(): {
  values: Array<{ label: string; elevationFeet: number }>;
  minFeet: number;
  maxFeet: number;
  spreadFeet: number;
} {
  const values = CE884_ROWS.map((row) => ({
    label: row.label,
    elevationFeet: impliedWindowElevationFeet(row),
  }));
  const elevations = values.map((item) => item.elevationFeet);
  const minFeet = Math.min(...elevations);
  const maxFeet = Math.max(...elevations);
  return { values, minFeet, maxFeet, spreadFeet: maxFeet - minFeet };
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

export type PlacedFrameVsRoadGrade = {
  frame: number;
  placedY: number;
  roadY: number;
  deltaFeet: number;
};

export function placedFramesVsRoadGrade(): PlacedFrameVsRoadGrade[] {
  return CE884_ZAPRUDER_ROWS.map((row) => {
    const placed = placeCe884RowPlaza(row);
    const roadY = plazaRoadGradeAtX(placed.x);
    return {
      frame: row.zapruderFrame!,
      placedY: placed.y,
      roadY,
      deltaFeet: placed.y - roadY,
    };
  });
}
