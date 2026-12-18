import { timingSafeEqual } from "node:crypto";

/**
 * Constant-time string compare. Length mismatches still run an equal-length
 * compare so the duration does not leak the expected length.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  const length = Math.max(left.length, right.length, 1);
  const paddedLeft = Buffer.alloc(length);
  const paddedRight = Buffer.alloc(length);
  left.copy(paddedLeft);
  right.copy(paddedRight);
  const sameLength = left.length === right.length;
  const sameBytes = timingSafeEqual(paddedLeft, paddedRight);
  return sameLength && sameBytes;
}
