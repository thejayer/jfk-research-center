import { describe, expect, it } from "vitest";
import { HISTORICAL_DEALEY_IMAGE } from "../historical-map-overlay";
import {
  decideHistoricalOverlayPaint,
  isHistoricalOverlayPointInImage,
} from "../historical-overlay-paint";
import {
  TRAJECTORY_FRAME_MARKS,
  buildTrajectoryFrameSample,
} from "../trajectory-evidence";
import { TRAJECTORY_PRESETS } from "../trajectory-presets";
import {
  SURVEY_WINDOW_ORIGIN,
  surveyFrameTrajectory,
} from "../dealey-plaza-survey";

function expectedOverlayNote(
  inImageFrames: number[],
  offImageFrames: number[],
): string {
  const inNames = inImageFrames.map((frame) => `Z${frame}`).join(", ");
  const offNames = offImageFrames.map((frame) => `Z${frame}`).join(", ");
  const total = inImageFrames.length + offImageFrames.length;
  return (
    `CE 884 placements are not mapped onto this schematic CE 359 overlay, so none of the ${total} frame marks or the survey sightline are drawn here. ` +
    `The ${inImageFrames.length} that currently project inside the photo (${inNames}) would land at the wrong place on the photo. ` +
    `${offImageFrames.length} of ${total} project outside the photo: ${offNames}.`
  );
}

const WINDOW_ARIA_LABEL =
  "Historical Dealey Plaza image with witness positions";
const KNOLL_ARIA_LABEL =
  "Historical Dealey Plaza image with active trajectory, uncertainty footprint, and witness positions";

function expectInImage(point: { x: number; y: number }) {
  expect(point.x).toBeGreaterThanOrEqual(0);
  expect(point.x).toBeLessThanOrEqual(HISTORICAL_DEALEY_IMAGE.width);
  expect(point.y).toBeGreaterThanOrEqual(0);
  expect(point.y).toBeLessThanOrEqual(HISTORICAL_DEALEY_IMAGE.height);
  expect(isHistoricalOverlayPointInImage(point)).toBe(true);
}

function expectNoSurveySightline(
  decision: ReturnType<typeof decideHistoricalOverlayPaint>,
) {
  expect(decision.target.paint).toBe(false);
  expect(decision.ray.paint).toBe(false);
  expect(decision.cone.paint).toBe(false);
  for (const frame of decision.frames) {
    expect(frame.paint).toBe(false);
  }
}

describe("historical overlay paint", () => {
  it("does not paint any of the 14 CE 884 frame marks", () => {
    const sample = buildTrajectoryFrameSample(225);
    const decision = decideHistoricalOverlayPaint({
      origin: TRAJECTORY_PRESETS[0]!.origin,
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });

    expect(TRAJECTORY_FRAME_MARKS.map((mark) => mark.frame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(decision.frames).toHaveLength(14);
    for (const frame of decision.frames) {
      expect(frame.paint).toBe(false);
    }
    const inImageFrames = [
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255,
    ];
    const offImageFrames = [313];
    expect(inImageFrames).toHaveLength(13);
    expect(offImageFrames).toHaveLength(1);
    expect(decision.inImageFrames).toEqual(inImageFrames);
    expect(decision.offImageFrames).toEqual(offImageFrames);
    expect(decision.note).toBe(
      expectedOverlayNote(inImageFrames, offImageFrames),
    );
    expect(decision.note).toContain(
      "not mapped onto this schematic CE 359 overlay",
    );
    expect(decision.note).toContain(
      "The 13 that currently project inside the photo (Z161, Z166, Z185, Z186, Z207, Z210, Z222, Z225, Z231, Z235, Z240, Z249, Z255)",
    );
    expect(decision.note).toContain(
      "1 of 14 project outside the photo: Z313",
    );
  });

  it("omits the default Z225 target, ray, cone, and frame mark; keeps the survey origin", () => {
    const sample = buildTrajectoryFrameSample(225);
    const decision = decideHistoricalOverlayPaint({
      origin: TRAJECTORY_PRESETS[0]!.origin,
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });

    expect(decision.origin.paint).toBe(true);
    expectInImage(decision.origin.point);
    expectNoSurveySightline(decision);
    expect(decision.ariaLabel).toBe(WINDOW_ARIA_LABEL);
    expect(decision.frames.find((item) => item.frame === 225)?.paint).toBe(
      false,
    );
    for (const point of decision.paintedPoints) {
      expectInImage(point);
    }
  });

  it("does not paint window-preset Z225 and Z313 targets, rays, or cones", () => {
    const windowPresets = TRAJECTORY_PRESETS.filter((preset) =>
      preset.id.startsWith("tsbd-window"),
    );
    expect(windowPresets.map((preset) => preset.id)).toEqual([
      "tsbd-window-generic",
      "tsbd-window-lower-elm",
    ]);

    for (const preset of windowPresets) {
      const decision = decideHistoricalOverlayPaint({
        origin: preset.origin,
        target: preset.target,
        uncertaintyDegrees: preset.uncertaintyDegrees,
      });
      expect(decision.origin.paint).toBe(true);
      expectInImage(decision.origin.point);
      expectNoSurveySightline(decision);
      expect(decision.ariaLabel).toBe(WINDOW_ARIA_LABEL);
      for (const point of decision.paintedPoints) {
        expectInImage(point);
      }
    }
  });

  it("does not paint selected in-image CE 884 frames Z185 and Z210 as target, ray, cone, or mark", () => {
    for (const frame of [185, 210]) {
      const sample = buildTrajectoryFrameSample(frame);
      expect(sample).not.toBeNull();
      const decision = decideHistoricalOverlayPaint({
        origin: SURVEY_WINDOW_ORIGIN,
        target: sample!.target,
        uncertaintyDegrees: sample!.uncertaintyDegrees,
      });
      expect(decision.origin.paint).toBe(true);
      expectInImage(decision.origin.point);
      expectNoSurveySightline(decision);
      expect(decision.frames.find((item) => item.frame === frame)?.paint).toBe(
        false,
      );
      for (const point of decision.paintedPoints) {
        expectInImage(point);
      }
    }
  });

  it("paints unmodified knoll origin/target/ray/cone only when those points are in-image", () => {
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    );
    expect(knoll?.origin).toEqual({ x: 50, y: 12, z: 24 });
    expect(knoll?.target).toEqual({ x: 46, y: 5, z: -58 });
    expect(knoll?.uncertaintyDegrees).toBe(4.2);

    const decision = decideHistoricalOverlayPaint({
      origin: knoll!.origin,
      target: knoll!.target,
      uncertaintyDegrees: knoll!.uncertaintyDegrees,
    });
    expect(decision.origin.paint).toBe(true);
    expect(decision.target.paint).toBe(true);
    expect(decision.ray.paint).toBe(true);
    expect(decision.cone.paint).toBe(true);
    expect(decision.ariaLabel).toBe(KNOLL_ARIA_LABEL);
    expectInImage(decision.origin.point);
    expectInImage(decision.target.point);
    expectInImage(decision.cone.origin);
    expectInImage(decision.cone.left);
    expectInImage(decision.cone.right);
    for (const frame of decision.frames) {
      expect(frame.paint).toBe(false);
    }
    for (const point of decision.paintedPoints) {
      expectInImage(point);
    }
  });

  it("does not paint a custom non-knoll target, ray, or cone", () => {
    const decision = decideHistoricalOverlayPaint({
      origin: SURVEY_WINDOW_ORIGIN,
      target: { x: 0, y: 0, z: 0 },
      uncertaintyDegrees: 2.1,
    });
    expect(decision.origin.paint).toBe(true);
    expectInImage(decision.origin.point);
    expectNoSurveySightline(decision);
    for (const point of decision.paintedPoints) {
      expectInImage(point);
    }
  });

  it("does not paint origin at the Z185 placement", () => {
    const z185 = surveyFrameTrajectory(185);
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    )!;
    for (const target of [z185, knoll.target]) {
      const decision = decideHistoricalOverlayPaint({
        origin: z185,
        target,
        uncertaintyDegrees: 3.5,
      });
      expect(decision.origin.paint).toBe(false);
      expectNoSurveySightline(decision);
      expect(decision.paintedPoints).toEqual([]);
    }
  });

  it("does not paint a custom origin at {0,0,0}", () => {
    const sample = buildTrajectoryFrameSample(225);
    const decision = decideHistoricalOverlayPaint({
      origin: { x: 0, y: 0, z: 0 },
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });
    expect(decision.origin.paint).toBe(false);
    expectNoSurveySightline(decision);
    expect(decision.paintedPoints).toEqual([]);
  });

  it("paints knoll origin only when the target is dragged off the knoll preset", () => {
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    )!;
    const decision = decideHistoricalOverlayPaint({
      origin: knoll.origin,
      target: { x: 0, y: 0, z: 0 },
      uncertaintyDegrees: knoll.uncertaintyDegrees,
    });
    expect(decision.origin.paint).toBe(true);
    expectInImage(decision.origin.point);
    expectNoSurveySightline(decision);
    for (const point of decision.paintedPoints) {
      expectInImage(point);
    }
  });

  it("builds the overlay aria-label from ray and cone paint flags", () => {
    const sample = buildTrajectoryFrameSample(225);
    const defaultDecision = decideHistoricalOverlayPaint({
      origin: TRAJECTORY_PRESETS[0]!.origin,
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });
    const generic = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "tsbd-window-generic",
    )!;
    const lowerElm = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "tsbd-window-lower-elm",
    )!;
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    )!;

    expect(defaultDecision.ariaLabel).toBe(WINDOW_ARIA_LABEL);
    expect(
      decideHistoricalOverlayPaint({
        origin: generic.origin,
        target: generic.target,
        uncertaintyDegrees: generic.uncertaintyDegrees,
      }).ariaLabel,
    ).toBe(WINDOW_ARIA_LABEL);
    expect(
      decideHistoricalOverlayPaint({
        origin: lowerElm.origin,
        target: lowerElm.target,
        uncertaintyDegrees: lowerElm.uncertaintyDegrees,
      }).ariaLabel,
    ).toBe(WINDOW_ARIA_LABEL);
    expect(
      decideHistoricalOverlayPaint({
        origin: knoll.origin,
        target: knoll.target,
        uncertaintyDegrees: knoll.uncertaintyDegrees,
      }).ariaLabel,
    ).toBe(KNOLL_ARIA_LABEL);
  });

  it("paints nothing when the knoll origin is dragged off the exact knoll coordinates", () => {
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    )!;
    const decision = decideHistoricalOverlayPaint({
      origin: { x: 51, y: 12, z: 24 },
      target: knoll.target,
      uncertaintyDegrees: knoll.uncertaintyDegrees,
    });
    expect(decision.origin.paint).toBe(false);
    expectNoSurveySightline(decision);
    expect(decision.paintedPoints).toEqual([]);
  });
});
