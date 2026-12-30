import { expect, it, onTestFinished } from "vitest";
import { Journey } from "../src/realm/journey";
import { span, half } from "../src/realm/kingdom";
import { keys } from "../src/game/movement";

function edge(id: number) {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.travel(id, true);
  g.r.p.copy(g.district.ground.p);
  g.r.ground = g.district.ground;
  return { g, k };
}
it.each([1, 3, 5, 7])(
  "stops a sprint on the outermost street in district %i and allows returning",
  (id) => {
    const { g, k } = edge(id);
    const axis = id === 3 || id === 5 ? "x" : "z",
      sign = id < 4 ? -1 : 1;
    const r = g.r;
    r.p[axis] = sign * (g.mapLimit - 4);
    r.prev.copy(r.p);
    r.v[axis] = sign * 35;
    k.yaw = axis === "x" ? (sign * Math.PI) / 2 : sign > 0 ? Math.PI : 0;
    k.down.add("forward");
    k.down.add("sprint");
    for (let i = 0; i < 160; i++) g.tick(k);
    expect(g.atLimit).toBe(true);
    expect(r.p[axis]).toBe(sign * g.mapLimit);
    expect(r.v[axis]).toBe(0);
    expect(r.ground).toBe(g.district.ground);
    expect(g.district.id).toBe(id);
    k.yaw += Math.PI;
    for (let i = 0; i < 55; i++) g.tick(k);
    expect(g.atLimit).toBe(false);
    expect(sign * r.v[axis]).toBeLessThan(0);
  },
);
it("keeps vertical and tangential flight at the boundary and blocks corner dashes", () => {
  const { g, k } = edge(8),
    r = g.r;
  r.ground = undefined;
  r.p.set(g.mapLimit - 0.01, 110, span);
  r.v.set(45, 8, 8);
  r.prev.copy(r.p);
  g.tick(k);
  expect(r.p.x).toBe(g.mapLimit);
  expect(r.v.x).toBe(0);
  expect(r.v.z).toBeGreaterThan(0);
  expect(r.v.y).toBeGreaterThan(0);
  r.p.z = g.mapLimit - 0.01;
  k.yaw = (3 * Math.PI) / 4;
  k.hit.add("dodge");
  g.tick(k);
  expect(r.p.x).toBe(g.mapLimit);
  expect(r.p.z).toBe(g.mapLimit);
  expect(g.atLimit).toBe(true);
});
it("leaves the crossings between islands open", () => {
  const { g, k } = edge(4),
    r = g.r;
  r.ground = undefined;
  r.p.set(half - 0.1, 115, 0);
  r.v.x = 32;
  r.prev.copy(r.p);
  for (let i = 0; i < 10; i++) g.tick(k);
  expect(r.p.x).toBeGreaterThan(half);
  expect(g.atLimit).toBe(false);
});
