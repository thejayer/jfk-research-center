import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CE884_DISPUTES,
  CE884_NOT_PROOF,
  CE884_ROWS,
  CE884_ZAPRUDER_ROWS,
  CE902,
  SURVEY_OMITTED_FIGURES,
  SURVEY_WINDOW_ORIGIN,
  checkCe884Table,
  checkCe902Z313,
  dmsToDegrees,
  formatDms,
  getCe884Row,
  impliedWindowElevationStats,
  placedFramesVsRoadGrade,
  plazaRoadGradeAtX,
  stationSpacing161to313,
  surveyFrameTrajectory,
} from "../dealey-plaza-survey";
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
  });

  it("transcribes every CE 884 Zapruder row used as a frame mark", () => {
    expect(CE884_ZAPRUDER_ROWS.map((row) => row.zapruderFrame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(TRAJECTORY_FRAME_MARKS.map((mark) => mark.frame)).toEqual(
      CE884_ZAPRUDER_ROWS.map((row) => row.zapruderFrame),
    );
  });

  it("notes CE 884 disputes and that the survey is not a shot-path proof", () => {
    expect(CE884_NOT_PROOF.toLowerCase()).toContain("not independent proof");
    expect(CE884_DISPUTES).toMatch(/161/);
    expect(CE884_DISPUTES).toMatch(/168/);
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

describe("by-construction placement readouts", () => {
  it("places each CE 884 Zapruder frame from that row's rifle LOS and depression", () => {
    const checks = checkCe884Table(SURVEY_WINDOW_ORIGIN);
    expect(checks.length).toBe(14);
    for (const check of checks) {
      expect(Math.abs(check.distanceErrorFeet)).toBeLessThan(0.05);
      expect(Math.abs(check.depressionErrorDegrees)).toBeLessThan(0.03);
    }
  });

  it("places Z313 at the CE 884/902 rifle LOS and depression", () => {
    const z313 = surveyFrameTrajectory(313);
    const solution = solveTrajectory(SURVEY_WINDOW_ORIGIN, z313);
    const vsCe902 = checkCe902Z313(SURVEY_WINDOW_ORIGIN, z313);

    expect(solution.lineDistanceFeet).toBeCloseTo(265.3, 1);
    expect(Math.abs(solution.elevationAngleDegrees)).toBeCloseTo(
      dmsToDegrees({ degrees: 15, minutes: 21 }),
      2,
    );
    expect(vsCe902.lineDistanceFeet).toBeCloseTo(265.3, 1);
    expect(formatDms(CE902.angleToRifle)).toBe("15°21′");
  });

  it("uses the same origin for the default window preset and CE 884 frames", () => {
    const mark = TRAJECTORY_FRAME_MARKS.find((item) => item.frame === 313);
    expect(mark?.target).toEqual(surveyFrameTrajectory(313));
  });
});

describe("independent CE 884 measurements (columns not used to place)", () => {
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

  it("measures station 161-to-313 and along-ray horizontal as two figures, not a street fit", () => {
    const spacing = stationSpacing161to313();
    expect(spacing.stationDeltaFeet).toBeCloseTo(136.1, 5);
    expect(spacing.alongRayHorizontalFeet).toBeCloseTo(133.375, 3);
    expect(spacing.placedHorizontalFeet).toBeCloseTo(133.375, 3);
  });

  it("measures placed-point Y versus procedural Elm grade() at each frame", () => {
    const rows = placedFramesVsRoadGrade();
    const z313 = rows.find((row) => row.frame === 313);
    const deltas = rows.map((row) => row.deltaFeet);

    expect(rows.map((row) => row.frame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(Math.min(...deltas)).toBeCloseTo(7.67, 2);
    expect(Math.max(...deltas)).toBeCloseTo(9.491, 3);
    expect(z313?.placedY).toBeCloseTo(-5.515, 3);
    expect(z313?.roadY).toBeCloseTo(-13.184, 3);
    expect(z313?.deltaFeet).toBeCloseTo(7.67, 2);
  });

  it("keeps plazaRoadGradeAtX equal to plaza-1963 grade() including clamps", () => {
    for (const x of [-500, -425, -300, -233.474, -86, 0, 50, 200, 425, 500]) {
      expect(plazaRoadGradeAtX(x)).toBe(grade(x));
    }
  });
});
