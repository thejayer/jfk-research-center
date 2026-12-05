import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  BRIDGE_BASELINE_FIT,
  CE884_DISPUTES,
  CE884_NOT_PROOF,
  CE884_ROWS,
  CE884_ZAPRUDER_ROWS,
  CE902,
  CE902_Z313_REPEAT_LABEL,
  POSITION_A_PLACEMENT_SENTENCE,
  RIFLE_BASELINE_FIT,
  SCENE_ELM_CATMULLROM,
  SCENE_ELM_CENTERLINE_XZ,
  SCENE_ELM_OFFSET_NOTE,
  SHANEYFELT_DISTANCE_TO_STATION_C_FEET,
  SHANEYFELT_POSITION_A_DISTANCE_TO_STATION_C_FEET,
  STATION_C,
  STATION_C_BASELINE,
  STATION_C_BASELINE_GEOMETRY_CHOICE,
  STATION_C_FEET,
  STATION_C_PLAZA,
  SURVEY_HONEST_TOLERANCE_FEET,
  SURVEY_OMITTED_FIGURES,
  SURVEY_WINDOW_ORIGIN,
  SURVEY_WINDOW_PLAZA,
  WINDOW_ELEVATION_DATUM_FEET,
  ce884BridgeRangeResiduals,
  ce884RifleRangeResiduals,
  checkCe902Z313,
  dmsToDegrees,
  distanceToStationCFeet,
  formatDms,
  getCe884Row,
  impliedWindowElevationStats,
  placeCe884RowPlaza,
  placedFramesVsScene,
  plazaRoadGradeAtX,
  positionADiscrepancyCopy,
  positionAOffBaseline,
  positionAShaneyfeltRangeIntersections,
  sceneElmCenterlinePoint,
  stationSpacing161to313,
  surveyFrameTrajectory,
} from "../dealey-plaza-survey";
import { PLAZA_ELM_CENTERLINE_XZ } from "../plaza-elm-centerline";
import { TRAJECTORY_FRAME_MARKS } from "../trajectory-evidence";
import { solveTrajectory } from "../trajectory";
import { grade } from "../../components/dealey-plaza/plaza-1963";

const SURVEY_JSON_SOURCE = readFileSync(
  new URL("../dealey-plaza-survey.json", import.meta.url),
  "utf8",
);

describe("CE 884 / CE 883 transcription", () => {
  it("keeps the Commission's Z313 figures identical on CE 884 and CE 902", () => {
    const row = getCe884Row(313);
    expect(row?.rifleLineOfSightFeet).toBe(265.3);
    expect(row?.rifleAngle).toEqual({ degrees: 15, minutes: 21 });
    expect(CE902.distanceToRifleFeet).toBe(265.3);
    expect(CE902.angleToRifle).toEqual({ degrees: 15, minutes: 21 });
    expect(CE902.distanceToStationCFeet).toBe(230.8);
  });

  it("does not invent Position A's missing station number", () => {
    const positionA = CE884_ROWS.find((row) => row.label === "A");
    expect(positionA?.stationFeet).toBeNull();
    expect(positionA?.zapruderFrame).toBeNull();
    expect(
      SURVEY_OMITTED_FIGURES.some((item) =>
        item.figure.includes("Position A station"),
      ),
    ).toBe(true);
    const placed = positionAOffBaseline();
    expect(placed.stationInvented).toBe(false);
    expect(placed.rePlacedUsingShaneyfelt44).toBe(false);
    expect(placed.shaneyfeltDistanceToStationCFeet).toBe(44);
    expect(SHANEYFELT_POSITION_A_DISTANCE_TO_STATION_C_FEET).toBe(44);
    expect(placed.placedDistanceToStationCFeet).toBeCloseTo(57.42, 2);
    expect(placed.placedDistanceToStationCFeet).not.toBeCloseTo(44, 0);
    const { intersections, windowSideDownBaseline } =
      positionAShaneyfeltRangeIntersections();
    expect(intersections).toHaveLength(2);
    const farSide = intersections.find(
      (point) => point !== windowSideDownBaseline,
    );
    expect(windowSideDownBaseline.downBaseline).toBe(true);
    expect(windowSideDownBaseline.windowSide).toBe(true);
    expect(windowSideDownBaseline.alongBaselineFeet).toBeCloseTo(43.15, 2);
    expect(windowSideDownBaseline.offLineFeet).toBeCloseTo(8.60, 2);
    expect(placed.windowSideDownBaselineOffLineFeet).toBe(
      windowSideDownBaseline.offLineFeet,
    );
    expect(farSide?.alongBaselineFeet).toBeCloseTo(-22.98, 2);
    expect(farSide?.offLineFeet).toBeCloseTo(-37.52, 2);
    const copy = positionADiscrepancyCopy();
    expect(copy).toContain(
      "Shaneyfelt gives Position A 44 ft from Station C",
    );
    expect(copy).toContain(
      "the range-only placement puts A 57.42 ft from C",
    );
    expect(copy).toContain(
      "Position A was not re-placed using the 44 ft figure",
    );
    expect(copy).toContain(
      `A point 44 ft from Station C and ${placed.horizontalRangeFeet.toFixed(1)} ft (horizontal range) from the window exists about ${placed.windowSideDownBaselineOffLineFeet.toFixed(1)} ft off the line, so the gap tests the placement assumption, not the survey.`,
    );
    expect(POSITION_A_PLACEMENT_SENTENCE).toBe(
      "Position A's station cell is blank, and A is placed by range only along an assumed direction parallel to the baseline through the window.",
    );
    expect(SURVEY_JSON_SOURCE).toContain(POSITION_A_PLACEMENT_SENTENCE);
    expect(
      readFileSync(
        new URL("../../docs/dealey-plaza-1963/README.md", import.meta.url),
        "utf8",
      ),
    ).toContain(POSITION_A_PLACEMENT_SENTENCE);
  });

  it("transcribes every CE 884 Zapruder row used as a frame mark", () => {
    expect(CE884_ZAPRUDER_ROWS.map((row) => row.zapruderFrame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(TRAJECTORY_FRAME_MARKS.map((mark) => mark.frame)).toEqual(
      CE884_ZAPRUDER_ROWS.map((row) => row.zapruderFrame),
    );
  });

  it("notes CE 884 disputes as researcher claims and that the survey is not a shot-path proof", () => {
    expect(CE884_NOT_PROOF.toLowerCase()).toContain("not independent proof");
    expect(CE884_DISPUTES).toMatch(/161/);
    expect(CE884_DISPUTES).toMatch(/168/);
    expect(CE884_DISPUTES).toMatch(/171/);
    expect(CE884_DISPUTES).toMatch(/208/);
    expect(CE884_DISPUTES).toMatch(/Marcus/);
    expect(CE884_DISPUTES).toMatch(/Breneman/);
    expect(CE884_DISPUTES).toMatch(/Purvis/);
    expect(CE884_DISPUTES).toMatch(/Marler/);
    expect(CE884_DISPUTES.toLowerCase()).toContain("researcher claims");
  });

  it("says CE 882 is illegible at WH17 p. 901 and does not claim a CE 882 fit", () => {
    expect(SURVEY_JSON_SOURCE).toMatch(/CE 882 is illegible at the WH17 p\. 901/);
    expect(SURVEY_JSON_SOURCE.toLowerCase()).toContain(
      "does not claim a ce 882 fit",
    );
    expect(SURVEY_JSON_SOURCE).not.toMatch(/Elm 495 ft/);
    expect(SURVEY_JSON_SOURCE).not.toMatch(/430\.01/);
    expect(SURVEY_JSON_SOURCE).not.toMatch(/433\.97/);
  });

  it("keeps printed CE 884 digits, including Z207 174.3 and trailing zeros", () => {
    expect(getCe884Row(207)?.rifleLineOfSightFeet).toBe(174.3);
    expect(SURVEY_JSON_SOURCE).toMatch(
      /"zapruderFrame": 207[\s\S]*?"rifleLineOfSightFeet": 174\.3/,
    );
    expect(SURVEY_JSON_SOURCE).not.toMatch(
      /"zapruderFrame": 207[\s\S]*?"rifleLineOfSightFeet": 174\.9/,
    );
    expect(SURVEY_JSON_SOURCE).toMatch(
      /"zapruderFrame": 166[\s\S]*?"elevationFeet": 429\.20/,
    );
    expect(SURVEY_JSON_SOURCE).toMatch(
      /"zapruderFrame": 210[\s\S]*?"elevationFeet": 426\.80/,
    );
  });
});

describe("Station C", () => {
  it("records Shaneyfelt station 2+34.5 on Houston's west curb line", () => {
    expect(STATION_C.stationLabel).toBe("2+34.5");
    expect(STATION_C_FEET).toBe(234.5);
    expect(STATION_C.houstonWestCurbPlazaX).toBe(-20);
    expect(STATION_C.citationId).toBe("shaneyfelt-station-c");
    expect(STATION_C_PLAZA.x).toBe(-20);
    expect(SURVEY_JSON_SOURCE).toContain(
      "https://historymatters.com/archive/jfk/wc/wcvols/wh5/pdf/WH5_Shaneyfelt.pdf",
    );
  });

  it("reproduces Shaneyfelt distances to Station C to 0.1 ft", () => {
    const expected: Record<number, number> = {
      161: 94.7,
      166: 95.6,
      185: 114.8,
      186: 116.3,
      207: 136.6,
      210: 138.9,
      225: 153.8,
      313: 230.8,
    };
    for (const [frame, feet] of Object.entries(expected)) {
      const row = getCe884Row(Number(frame));
      expect(distanceToStationCFeet(row!)).toBeCloseTo(feet, 5);
      expect(SHANEYFELT_DISTANCE_TO_STATION_C_FEET[frame]).toBe(feet);
      expect(Math.abs(distanceToStationCFeet(row!)! - feet)).toBeLessThan(0.1);
    }
  });
});

describe("Station C baseline fit from CE 884", () => {
  it("locks the rifle-window least-squares numbers", () => {
    expect(RIFLE_BASELINE_FIT.alongBaselineOffsetFeet).toBeCloseTo(22.647, 3);
    expect(RIFLE_BASELINE_FIT.windowDistanceFromCFeet).toBeCloseTo(39.592, 3);
    expect(RIFLE_BASELINE_FIT.offLineDistanceFeet).toBeCloseTo(32.475, 3);
    expect(RIFLE_BASELINE_FIT.maxResidualFeet).toBeCloseTo(0.727, 3);
    expect(RIFLE_BASELINE_FIT.rmsResidualFeet).toBeCloseTo(0.365, 3);
    expect(RIFLE_BASELINE_FIT.maxResidualFeet).toBeLessThan(
      SURVEY_HONEST_TOLERANCE_FEET,
    );
  });

  it("anchors C on x=-20 and heads down Elm with the window on the TSBD side", () => {
    expect(STATION_C_PLAZA.x).toBe(-20);
    expect(STATION_C_PLAZA.z).toBeCloseTo(-235.904, 3);
    expect(STATION_C_BASELINE.bearingFromEastDegrees).toBeCloseTo(136.027, 3);
    expect(STATION_C_BASELINE.unit.x).toBeLessThan(0);
    expect(STATION_C_BASELINE.unit.z).toBeGreaterThan(0);
    expect(STATION_C_BASELINE.windowAlongBaselineFeet).toBeCloseTo(22.647, 3);
    expect(STATION_C_BASELINE.windowOffLineFeet).toBeCloseTo(32.475, 3);
    expect(STATION_C_BASELINE.geometryChoice).toMatch(/down Elm/);
    expect(STATION_C_BASELINE.geometryChoice).toMatch(/TSBD/);
    expect(STATION_C_BASELINE.geometryChoice).toMatch(/RIGHT \(NW\/TSBD\)/);
    expect(STATION_C_BASELINE.geometryChoice.toLowerCase()).not.toMatch(
      /\bleft\b/,
    );
    expect(STATION_C_BASELINE_GEOMETRY_CHOICE).toBe(
      STATION_C_BASELINE.geometryChoice,
    );

    const vX = SURVEY_WINDOW_PLAZA.x - STATION_C_PLAZA.x;
    const vZ = SURVEY_WINDOW_PLAZA.z - STATION_C_PLAZA.z;
    expect(Math.hypot(vX, vZ)).toBeCloseTo(
      RIFLE_BASELINE_FIT.windowDistanceFromCFeet,
      5,
    );
    expect(
      vX * STATION_C_BASELINE.unit.x + vZ * STATION_C_BASELINE.unit.z,
    ).toBeCloseTo(-RIFLE_BASELINE_FIT.alongBaselineOffsetFeet, 5);
    const leftX = -STATION_C_BASELINE.unit.z;
    const leftZ = STATION_C_BASELINE.unit.x;
    expect(vX * leftX + vZ * leftZ).toBeCloseTo(
      RIFLE_BASELINE_FIT.offLineDistanceFeet,
      5,
    );
  });

  it("keeps the reconstructed window plan point and origin unchanged", () => {
    expect(SURVEY_WINDOW_PLAZA).toEqual({
      x: -26.25,
      y: 64.71428571428571,
      z: -275,
    });
    expect(SURVEY_WINDOW_ORIGIN.x).toBeCloseTo(-46.14134405, 8);
    expect(SURVEY_WINDOW_ORIGIN.y).toBe(64.71428571428571);
    expect(SURVEY_WINDOW_ORIGIN.z).toBeCloseTo(37.451860075, 8);
  });

  it("places Zapruder frames on the Station C baseline in plan", () => {
    for (const row of CE884_ZAPRUDER_ROWS) {
      const placed = placeCe884RowPlaza(row);
      const t = row.stationFeet! - STATION_C_FEET;
      expect(placed.x).toBeCloseTo(
        STATION_C_PLAZA.x + STATION_C_BASELINE.unit.x * t,
        8,
      );
      expect(placed.z).toBeCloseTo(
        STATION_C_PLAZA.z + STATION_C_BASELINE.unit.z * t,
        8,
      );
      expect(placed.y).toBeCloseTo(
        row.elevationFeet + WINDOW_ELEVATION_DATUM_FEET,
        8,
      );
    }
  });
});

describe("CE 884 residual readouts", () => {
  it("reports rifle range residuals that are not independent of the two fitted parameters", () => {
    const residuals = ce884RifleRangeResiduals();
    expect(residuals).toHaveLength(14);
    const maxAbs = Math.max(
      ...residuals.map((row) => Math.abs(row.residualFeet)),
    );
    expect(maxAbs).toBeCloseTo(0.727, 3);
    expect(maxAbs).toBeLessThan(SURVEY_HONEST_TOLERANCE_FEET);
  });

  it("fits the K-B handrail independently of the window", () => {
    expect(-BRIDGE_BASELINE_FIT.alongBaselineOffsetFeet).toBeCloseTo(479.935, 3);
    expect(BRIDGE_BASELINE_FIT.offLineDistanceFeet).toBeCloseTo(73.901, 3);
    expect(BRIDGE_BASELINE_FIT.maxResidualFeet).toBeCloseTo(0.669, 3);
    expect(BRIDGE_BASELINE_FIT.maxResidualFeet).toBeLessThan(
      SURVEY_HONEST_TOLERANCE_FEET,
    );
    const maxAbs = Math.max(
      ...ce884BridgeRangeResiduals().map((row) => Math.abs(row.residualFeet)),
    );
    expect(maxAbs).toBeCloseTo(BRIDGE_BASELINE_FIT.maxResidualFeet, 5);
  });

  it("computes implied window elevation ELEV + K-R·sin(R-K-H) for Position A and every Zapruder row", () => {
    const stats = impliedWindowElevationStats();
    expect(stats.values.map((item) => item.label)).toEqual([
      "A",
      "161",
      "166",
      "185",
      "186",
      "207",
      "210",
      "222",
      "225",
      "231",
      "235",
      "240",
      "249",
      "255",
      "313",
    ]);
    expect(stats.minFeet).toBeCloseTo(491.053, 3);
    expect(stats.maxFeet).toBeCloseTo(492.144, 3);
    expect(stats.spreadFeet).toBeCloseTo(1.091, 3);
    expect(stats.spreadFeet).toBeLessThanOrEqual(1.2);
  });

  it("labels the CE 902 Z313 residual as a CE 884 repeat readout, not independent corroboration", () => {
    const z313 = surveyFrameTrajectory(313);
    const solution = solveTrajectory(SURVEY_WINDOW_ORIGIN, z313);
    const vsCe902 = checkCe902Z313(SURVEY_WINDOW_ORIGIN, z313);
    const ce884 = getCe884Row(313);

    expect(CE902.distanceToRifleFeet).toBe(ce884?.rifleLineOfSightFeet);
    expect(CE902.angleToRifle).toEqual(ce884?.rifleAngle);
    expect(vsCe902.repeatsCe884Z313).toBe(true);
    expect(vsCe902.independentCorroboration).toBe(false);
    expect(vsCe902.label).toBe(CE902_Z313_REPEAT_LABEL);
    expect(vsCe902).not.toHaveProperty("pass");
    expect(solution.lineDistanceFeet).toBeCloseTo(265.3, 0);
    expect(vsCe902.distanceErrorFeet).toBeCloseTo(-0.36, 2);
    expect(formatDms(CE902.angleToRifle)).toBe("15°21′");
  });

  it("uses the same origin for the default window preset and CE 884 frames", () => {
    const mark = TRAJECTORY_FRAME_MARKS.find((item) => item.frame === 313);
    expect(mark?.target).toEqual(surveyFrameTrajectory(313));
  });

  it("measures station 161-to-313 along the baseline as the station delta", () => {
    const spacing = stationSpacing161to313();
    expect(spacing.stationDeltaFeet).toBeCloseTo(136.1, 5);
    expect(spacing.alongRayHorizontalFeet).toBeCloseTo(133.375, 3);
    expect(spacing.placedHorizontalFeet).toBeCloseTo(136.1, 3);
  });
});

describe("scene discrepancy versus CE 884 K", () => {
  it("measures placed-point Y versus procedural Elm grade() and lateral offset from the scene Elm centerline", () => {
    const rows = placedFramesVsScene();
    const z313 = rows.find((row) => row.frame === 313);
    const z161 = rows.find((row) => row.frame === 161);

    expect(rows.map((row) => row.frame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(z313?.elmLateralOffsetFeet).toBeCloseTo(63.00, 1);
    expect(z161?.elmLateralOffsetFeet).toBeCloseTo(41.63, 1);
    expect(z313?.elmLateralOffsetFeet).toBeGreaterThan(60);
    expect(z313?.elmLateralOffsetFeet).toBeLessThan(75);
    expect(z313?.roadGapFeet).toBeCloseTo(5.20, 2);
    expect(Math.abs(z313?.roadGapFeet ?? 0)).toBeGreaterThan(1);
    expect(SCENE_ELM_OFFSET_NOTE).toContain(
      "same centripetal Catmull-Rom used to draw the Elm ribbon",
    );
  });

  it("exports the same Elm centerline points the scene draws", () => {
    expect(PLAZA_ELM_CENTERLINE_XZ).toEqual([
      [95, -250],
      [0, -250],
      [-85, -220],
      [-180, -157],
      [-295, -84],
      [-425, -60],
      [-530, -60],
    ]);
    expect(SCENE_ELM_CENTERLINE_XZ).toBe(PLAZA_ELM_CENTERLINE_XZ);
  });

  it("matches THREE.CatmullRomCurve3 used to draw the Elm ribbon at sample t", () => {
    const points = SCENE_ELM_CENTERLINE_XZ.map(
      ([x, z]) =>
        new THREE.Vector3(
          x,
          grade(x) + SCENE_ELM_CATMULLROM.lift,
          z,
        ),
    );
    const curve = new THREE.CatmullRomCurve3(
      points,
      SCENE_ELM_CATMULLROM.closed,
      SCENE_ELM_CATMULLROM.curveType,
      SCENE_ELM_CATMULLROM.tension,
    );
    expect(SCENE_ELM_CATMULLROM.curveType).toBe("centripetal");
    expect(SCENE_ELM_CATMULLROM.closed).toBe(false);
    expect(SCENE_ELM_CATMULLROM.tension).toBe(0.5);
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      const ours = sceneElmCenterlinePoint(t);
      const theirs = curve.getPoint(t);
      expect(ours.x).toBeCloseTo(theirs.x, 10);
      expect(ours.y).toBeCloseTo(theirs.y, 10);
      expect(ours.z).toBeCloseTo(theirs.z, 10);
    }
  });

  it("keeps plazaRoadGradeAtX equal to plaza-1963 grade() including clamps", () => {
    for (const x of [-500, -425, -300, -233.474, -86, 0, 50, 200, 425, 500]) {
      expect(plazaRoadGradeAtX(x)).toBe(grade(x));
    }
  });
});
