import { describe, expect, it } from "vitest";
import {
  SURVEY_WINDOW_ORIGIN,
  surveyFrameTrajectory,
} from "../dealey-plaza-survey";
import {
  TRAJECTORY_PRESETS,
  getTrajectoryPreset,
} from "../trajectory-presets";

describe("trajectory presets", () => {
  it("defines sourced scenario presets", () => {
    expect(TRAJECTORY_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(
      TRAJECTORY_PRESETS.every(
        (preset) =>
          preset.id &&
          preset.name &&
          preset.summary &&
          preset.sources.length > 0 &&
          preset.uncertaintyDegrees > 0,
      ),
    ).toBe(true);
  });

  it("falls back to the first preset for unknown ids", () => {
    expect(getTrajectoryPreset("missing")).toBe(TRAJECTORY_PRESETS[0]);
  });

  it("keeps window-preset origins on the reconstructed bay and knoll unmoved", () => {
    const generic = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "tsbd-window-generic",
    )!;
    const lowerElm = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "tsbd-window-lower-elm",
    )!;
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    )!;

    expect(generic.origin).toEqual(SURVEY_WINDOW_ORIGIN);
    expect(lowerElm.origin).toEqual(SURVEY_WINDOW_ORIGIN);
    expect(generic.target).toEqual(surveyFrameTrajectory(225));
    expect(lowerElm.target).toEqual(surveyFrameTrajectory(313));
    expect(knoll.origin).toEqual({ x: 50, y: 12, z: 24 });
    expect(knoll.target).toEqual({ x: 46, y: 5, z: -58 });
    expect(knoll.uncertaintyDegrees).toBe(4.2);
    expect(lowerElm.summary).toMatch(/repeats CE 884's Z313 row/);
    expect(lowerElm.summary.toLowerCase()).not.toContain("residual check");
    expect(lowerElm.sources[0]?.note).toMatch(
      /readout, not independent corroboration/,
    );
  });
});
