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

const IN_IMAGE_FRAMES = [161, 166, 185, 186, 207, 210];
const OFF_IMAGE_FRAMES = [222, 225, 231, 235, 240, 249, 255, 313];

function expectInImage(point: { x: number; y: number }) {
  expect(point.x).toBeGreaterThanOrEqual(0);
  expect(point.x).toBeLessThanOrEqual(HISTORICAL_DEALEY_IMAGE.width);
  expect(point.y).toBeGreaterThanOrEqual(0);
  expect(point.y).toBeLessThanOrEqual(HISTORICAL_DEALEY_IMAGE.height);
  expect(isHistoricalOverlayPointInImage(point)).toBe(true);
}

describe("historical overlay paint", () => {
  it("paints only in-image CE 884 frame marks on the schematic overlay", () => {
    const sample = buildTrajectoryFrameSample(225);
    expect(sample).not.toBeNull();
    const decision = decideHistoricalOverlayPaint({
      origin: TRAJECTORY_PRESETS[0]!.origin,
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });

    expect(TRAJECTORY_FRAME_MARKS.map((mark) => mark.frame)).toEqual([
      161, 166, 185, 186, 207, 210, 222, 225, 231, 235, 240, 249, 255, 313,
    ]);
    expect(decision.inImageFrames).toEqual(IN_IMAGE_FRAMES);
    expect(decision.offImageFrames).toEqual(OFF_IMAGE_FRAMES);
    expect(decision.note).toBe(
      "CE 884 placements are not mapped onto this schematic CE 359 overlay. 8 of 14 frame marks are off the photo: Z222, Z225, Z231, Z235, Z240, Z249, Z255, Z313.",
    );

    for (const frame of decision.frames) {
      if (IN_IMAGE_FRAMES.includes(frame.frame)) {
        expect(frame.paint).toBe(true);
        expectInImage(frame.point);
      } else {
        expect(OFF_IMAGE_FRAMES).toContain(frame.frame);
        expect(frame.paint).toBe(false);
        expect(isHistoricalOverlayPointInImage(frame.point)).toBe(false);
      }
    }
  });

  it("omits the default Z225 target, ray, and cone; keeps the default origin", () => {
    const sample = buildTrajectoryFrameSample(225);
    const decision = decideHistoricalOverlayPaint({
      origin: TRAJECTORY_PRESETS[0]!.origin,
      target: sample!.target,
      uncertaintyDegrees: sample!.uncertaintyDegrees,
    });

    expect(decision.origin.paint).toBe(true);
    expectInImage(decision.origin.point);
    expect(decision.target.paint).toBe(false);
    expect(isHistoricalOverlayPointInImage(decision.target.point)).toBe(false);
    expect(decision.ray.paint).toBe(false);
    expect(decision.cone.paint).toBe(false);
    for (const point of decision.paintedPoints) {
      expectInImage(point);
    }
  });

  it("does not paint the window-preset Z225 and Z313 targets", () => {
    const windowPresets = TRAJECTORY_PRESETS.filter((preset) =>
      preset.id.startsWith("tsbd-window"),
    );
    expect(windowPresets.map((preset) => preset.id)).toEqual([
      "tsbd-window-generic",
      "tsbd-window-lower-elm",
    ]);

    const z225 = decideHistoricalOverlayPaint({
      origin: windowPresets[0]!.origin,
      target: windowPresets[0]!.target,
      uncertaintyDegrees: windowPresets[0]!.uncertaintyDegrees,
    });
    const z313 = decideHistoricalOverlayPaint({
      origin: windowPresets[1]!.origin,
      target: windowPresets[1]!.target,
      uncertaintyDegrees: windowPresets[1]!.uncertaintyDegrees,
    });

    expect(z225.target.paint).toBe(false);
    expect(z225.ray.paint).toBe(false);
    expect(z225.cone.paint).toBe(false);
    expect(isHistoricalOverlayPointInImage(z225.target.point)).toBe(false);
    expect(z313.target.paint).toBe(false);
    expect(z313.ray.paint).toBe(false);
    expect(z313.cone.paint).toBe(false);
    expect(isHistoricalOverlayPointInImage(z313.target.point)).toBe(false);
  });

  it("paints only in-image origin, target, frame, and cone points for every preset", () => {
    const knoll = TRAJECTORY_PRESETS.find(
      (preset) => preset.id === "knoll-candidate-line",
    );
    expect(knoll?.origin).toEqual({ x: 50, y: 12, z: 24 });
    expect(knoll?.target).toEqual({ x: 46, y: 5, z: -58 });

    for (const preset of TRAJECTORY_PRESETS) {
      const decision = decideHistoricalOverlayPaint({
        origin: preset.origin,
        target: preset.target,
        uncertaintyDegrees: preset.uncertaintyDegrees,
      });
      if (decision.origin.paint) expectInImage(decision.origin.point);
      else expect(isHistoricalOverlayPointInImage(decision.origin.point)).toBe(false);
      if (decision.target.paint) expectInImage(decision.target.point);
      else expect(isHistoricalOverlayPointInImage(decision.target.point)).toBe(false);
      if (decision.ray.paint) {
        expect(decision.origin.paint).toBe(true);
        expect(decision.target.paint).toBe(true);
      }
      if (decision.cone.paint) {
        expectInImage(decision.cone.origin);
        expectInImage(decision.cone.left);
        expectInImage(decision.cone.right);
      } else {
        expect(
          isHistoricalOverlayPointInImage(decision.cone.origin) &&
            isHistoricalOverlayPointInImage(decision.cone.left) &&
            isHistoricalOverlayPointInImage(decision.cone.right),
        ).toBe(false);
      }
      for (const point of decision.paintedPoints) {
        expectInImage(point);
      }
    }
  });
});
