import { describe, expect, it } from "vitest";
import {
  legacyPointToPlaza,
  plazaPointToLegacy,
} from "../plaza-legacy-transform";

describe("legacy plaza transform", () => {
  it("round-trips a point through the rigid 20° map", () => {
    const original = { x: -46.14134405, y: 64.71428571428572, z: 37.451860075 };
    const plaza = legacyPointToPlaza(original);
    const back = plazaPointToLegacy(plaza);

    expect(plaza.x).toBeCloseTo(-26.25, 5);
    expect(plaza.z).toBeCloseTo(-275, 5);
    expect(back.x).toBeCloseTo(original.x, 6);
    expect(back.y).toBeCloseTo(original.y, 10);
    expect(back.z).toBeCloseTo(original.z, 6);
  });
});
