import { describe, expect, it } from "vitest";
import { PLAZA_VIEWS } from "@/components/dealey-plaza/plaza-1963-views";
import {
  SURVEY_WINDOW_ORIGIN,
  surveyFrameTrajectory,
} from "../dealey-plaza-survey";
import { legacyPointToPlaza } from "../plaza-legacy-transform";
import { solveTrajectory } from "../trajectory";
import {
  buildSolvedComparisonRays,
  HYPOTHESIS_BUNDLES,
  HYPOTHESIS_ORIGIN_BOUNDS,
  HYPOTHESIZED_POSITIONS,
  getHypothesizedPosition,
} from "../trajectory-hypotheses";

describe("hypothesized Dealey Plaza shooter positions", () => {
  it("defines all 7 curated positions with unique IDs/shapes, valid views, and neutral metadata", () => {
    expect(HYPOTHESIZED_POSITIONS).toHaveLength(7);

    const ids = new Set(HYPOTHESIZED_POSITIONS.map((p) => p.id));
    const shapes = new Set(HYPOTHESIZED_POSITIONS.map((p) => p.shape));
    expect(ids.size).toBe(7);
    expect(shapes.size).toBe(7);

    for (const pos of HYPOTHESIZED_POSITIONS) {
      expect(Object.prototype.hasOwnProperty.call(PLAZA_VIEWS, pos.viewId)).toBe(true);
      expect(pos.uncertaintyDegrees).toBeGreaterThan(0);
      expect(pos.muzzleVelocityFps).toBeGreaterThan(0);
      expect(pos.claimStatus.trim().length).toBeGreaterThan(0);
      expect(pos.attribution.trim().length).toBeGreaterThan(0);
      expect(pos.summary.trim().length).toBeGreaterThan(0);
      expect(pos.colorCss).toMatch(/^var\(--ray-[a-z-]+,\s*#[0-9a-f]{6}\)$/i);
    }
  });

  it("round-trips legacy origin coordinates to plazaOrigin and fits inside slider bounds", () => {
    for (const pos of HYPOTHESIZED_POSITIONS) {
      const roundTripped = legacyPointToPlaza(pos.origin);
      expect(roundTripped.x).toBeCloseTo(pos.plazaOrigin.x, 4);
      expect(roundTripped.y).toBeCloseTo(pos.plazaOrigin.y, 4);
      expect(roundTripped.z).toBeCloseTo(pos.plazaOrigin.z, 4);

      expect(pos.origin.x).toBeGreaterThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.x.min);
      expect(pos.origin.x).toBeLessThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.x.max);
      expect(pos.origin.y).toBeGreaterThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.y.min);
      expect(pos.origin.y).toBeLessThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.y.max);
      expect(pos.origin.z).toBeGreaterThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.z.min);
      expect(pos.origin.z).toBeLessThanOrEqual(HYPOTHESIS_ORIGIN_BOUNDS.z.max);
    }
  });

  it("satisfies key 1963 plaza geometric invariants", () => {
    const tsbdSe = getHypothesizedPosition("tsbd-se-6th")!;
    const filesKnoll = getHypothesizedPosition("files-knoll-fence")!;
    const dalTex = getHypothesizedPosition("nicoletti-daltex-2nd")!;
    const southKnoll = getHypothesizedPosition("fiester-south-knoll")!;
    const recordsRoof = getHypothesizedPosition("records-bldg-roof")!;
    const stormDrain = getHypothesizedPosition("elm-storm-drain")!;
    const tsbdSw = getHypothesizedPosition("tsbd-sw-6th")!;

    expect(tsbdSe.origin).toEqual(SURVEY_WINDOW_ORIGIN);

    // Behind stockade fence ~8-10 ft west of north pergola/wall corner.
    expect(filesKnoll.plazaOrigin.x).toBeGreaterThanOrEqual(-270);
    expect(filesKnoll.plazaOrigin.x).toBeLessThanOrEqual(-240);
    expect(filesKnoll.plazaOrigin.z).toBeGreaterThanOrEqual(-265);
    expect(filesKnoll.plazaOrigin.z).toBeLessThanOrEqual(-245);

    // Dal-Tex 2nd floor gives a flatter downward angle to Z225 than TSBD SE 6th floor.
    const z225 = surveyFrameTrajectory(225);
    const dalTexAngle = solveTrajectory(dalTex.origin, z225).elevationAngleDegrees;
    const tsbdAngle = solveTrajectory(tsbdSe.origin, z225).elevationAngleDegrees;
    expect(dalTexAngle).toBeGreaterThan(tsbdAngle);
    expect(dalTexAngle).toBeLessThan(0);

    // South Knoll sits south of Main Street, opposite Elm from the north grassy knoll.
    expect(southKnoll.plazaOrigin.z).toBeGreaterThan(100);
    expect(filesKnoll.plazaOrigin.z).toBeLessThan(-200);

    // County Records roof is above 90 ft east of Houston Street.
    expect(recordsRoof.plazaOrigin.x).toBeGreaterThan(30);
    expect(recordsRoof.plazaOrigin.y).toBeGreaterThan(90);

    // Elm Street north storm drain sits above road ribbon (-22.126 ft) at curb level near the Triple Underpass.
    expect(stormDrain.plazaOrigin.x).toBeLessThan(-350);
    expect(stormDrain.plazaOrigin.y).toBeGreaterThan(-22.126);
    expect(stormDrain.plazaOrigin.y).toBeLessThan(-15);

    // TSBD SW 6th-floor window sits on the same south facade & elevation as SE bay.
    expect(tsbdSw.plazaOrigin.x).toBeLessThan(-100);
    expect(tsbdSw.plazaOrigin.y).toBeCloseTo(64.7143, 3);
    expect(tsbdSw.plazaOrigin.z).toBe(-275);
  });

  it("resolves all 4 hypothesis bundles and tracks scrubber frames in follow mode", () => {
    expect(HYPOTHESIS_BUNDLES).toHaveLength(4);
    for (const bundle of HYPOTHESIS_BUNDLES) {
      const rays = buildSolvedComparisonRays(bundle.entries, 225, true);
      expect(rays).toHaveLength(bundle.entries.length);
      for (const ray of rays) {
        expect(ray.solution.lineDistanceFeet).toBeGreaterThan(0);
        expect(ray.solution.timeOfFlightSeconds).toBeCloseTo(
          ray.solution.lineDistanceFeet / ray.muzzleVelocityFps,
          6,
        );
        expect(ray.coneRadiusFeet).toBeGreaterThan(0);
        expect(ray.showCone).toBe(true);
      }
    }

    const follow210 = buildSolvedComparisonRays(
      [{ positionId: "files-knoll-fence", frame: "follow" }],
      210,
      false,
    );
    const follow313 = buildSolvedComparisonRays(
      [{ positionId: "files-knoll-fence", frame: "follow" }],
      313,
      false,
    );
    expect(follow210[0]?.targetFrame).toBe(210);
    expect(follow313[0]?.targetFrame).toBe(313);
    expect(follow210[0]?.target).not.toEqual(follow313[0]?.target);
    expect(follow210[0]?.showCone).toBe(false);
  });
});
