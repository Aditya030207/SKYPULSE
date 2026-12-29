import { expect, it } from "vitest";
import { dt, V } from "../src/game/movement";
import { carve, reel, steerDive } from "../src/realm/tether";
it("a slack rope cannot apply a force and a passive catch cannot add energy", () => {
  const axis = new V(0, 1, 0),
    v = new V(22, -3, 10);
  const initial = v.clone();
  reel(v, axis, 20, 22, 0);
  expect(v.equals(initial)).toBe(true);
  for (const speed of [2, 20, 41, 67]) {
    v.set(12, -speed, 16);
    const energy = v.lengthSq();
    reel(v, axis, 20, 20, 0);
    expect(v.lengthSq()).toBeLessThanOrEqual(energy + 0.00001);
    expect(
      axis.clone().multiplyScalar(20).addScaledVector(v, -dt).length(),
    ).toBeLessThanOrEqual(20.001);
  }
});
it("steering out of a dive rotates the flight path without creating speed", () => {
  const v = new V(12, -64, 23),
    initial = v.length();
  for (let i = 0; i < 30; i++) steerDive(v, -v.y, 15);
  expect(v.length()).toBeCloseTo(initial, 6);
  expect(v.y).toBeGreaterThan(-40);
});
it("banks into a street corner without braking or spending vertical momentum", () => {
  const v = new V(0, -20, -38);
  for (let i = 0; i < 0.5 / dt; i++) carve(v, new V(1, 0, 0), 13, 3.5);
  expect(Math.hypot(v.x, v.z)).toBeCloseTo(38);
  expect(v.y).toBe(-20);
  expect(v.x).toBeGreaterThan(32);
  expect(v.z).toBeLessThan(0);
});
