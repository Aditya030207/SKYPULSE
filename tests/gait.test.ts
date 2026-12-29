import { expect, it } from "vitest";
import { footstep, thighLength, shinLength } from "../src/realm/gait";
it("plants one sole and joins both knees to the ankles throughout the stride", () => {
  for (let i = 0; i < 210; i++) {
    const a = footstep(i / 100, -1),
      b = footstep(i / 100, 1);
    expect(Math.min(a.lift, b.lift)).toBeCloseTo(0, 7);
    for (const f of [a, b]) {
      expect(
        f.hip -
          thighLength * Math.cos(f.thigh) -
          shinLength * Math.cos(f.thigh + f.bend),
      ).toBeCloseTo(0.075 + f.lift, 5);
      expect(
        -thighLength * Math.sin(f.thigh) -
          shinLength * Math.sin(f.thigh + f.bend),
      ).toBeCloseTo(f.z, 5);
    }
  }
});
it("prevents sliding during stance at different body heights", () => {
  for (const scale of [0.93, 1, 1.08]) {
    const anchor = footstep(0.1, -1, scale).z * scale - 0.1;
    expect(footstep(0.45, -1, scale).z * scale - 0.45).toBeCloseTo(anchor);
  }
});
