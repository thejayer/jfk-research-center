import type { TrajectoryPoint } from "./trajectory";

/**
 * Rigid 20° map used by `legacyToPlaza` in the 3D scene.
 *
 * The sandbox stores origin/target in the original trajectory frame
 * (+X east, +Y up, +Z north). The reconstructed plaza is Houston/Main origin,
 * +X east, +Z south. This transform is rotation plus translation only — no
 * scale — so CE 884 line-of-sight distances are preserved.
 *
 * Cos/sin are the seven-digit values already used by the scene. Changing them
 * would silently move stockade and other visual-estimate poses.
 */
export const LEGACY_TO_PLAZA_COS = 0.9396926;
export const LEGACY_TO_PLAZA_SIN = 0.3420201;

export function legacyPointToPlaza(point: TrajectoryPoint): TrajectoryPoint {
  const x = point.x + 48;
  const z = point.z - 36;
  return {
    x: -25 - LEGACY_TO_PLAZA_COS * x + LEGACY_TO_PLAZA_SIN * z,
    y: point.y,
    z: -273 - LEGACY_TO_PLAZA_SIN * x - LEGACY_TO_PLAZA_COS * z,
  };
}

export function plazaPointToLegacy(point: TrajectoryPoint): TrajectoryPoint {
  const xp = point.x + 25;
  const zp = point.z + 273;
  const u =
    -LEGACY_TO_PLAZA_COS * xp - LEGACY_TO_PLAZA_SIN * zp;
  const v =
    LEGACY_TO_PLAZA_SIN * xp - LEGACY_TO_PLAZA_COS * zp;
  return { x: u - 48, y: point.y, z: v + 36 };
}
