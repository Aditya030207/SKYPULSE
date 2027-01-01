import { Box3 } from "three";
import { expect, it, onTestFinished } from "vitest";
import { deck, dt, keys, Runner, V } from "../src/game/movement";
import { Physics } from "../src/game/physics";

it("stops a dash at a wall thinner than a single step and preserves sliding", ({
  onTestFinished,
}) => {
  const wall = new Box3(new V(-5, -1, -1.05), new V(5, 4, -1));
  const physics = new Physics([], [wall]);
  onTestFinished(() => physics.dispose());
  const p = new V(),
    v = new V(5, 0, -28);
  for (let i = 0; i < 6; i++) physics.move(p, v, dt, false);
  expect(p.z).toBeGreaterThan(-0.66);
  expect(p.z).toBeLessThan(-0.6);
  expect(p.x).toBeCloseTo(5 * dt * 6);
  expect(v.z).toBeCloseTo(0);
  expect(v.x).toBeCloseTo(5);
});

it("hits a deck underside without snapping up and lands back on the lower floor", ({
  onTestFinished,
}) => {
  const floor = deck(0, 0, 0),
    upper = deck(0, 6.5, 0);
  const r = new Runner([floor, upper]),
    k = keys();
  onTestFinished(() => r.physics.dispose());
  r.reset(floor);
  r.v.set(0, 25, 0);
  r.ground = undefined;
  let peak = 0;
  for (let i = 0; i < 120; i++) {
    r.tick(k, [], false);
    peak = Math.max(peak, r.p.y);
  }
  expect(peak).toBeGreaterThan(0.7);
  expect(peak).toBeLessThan(0.86);
  expect(r.ground).toBe(floor);
});

it("raycasts against the current lift position and clears stale hits", ({
  onTestFinished,
}) => {
  const lift = deck(0, 0, 0, 1, 1, "lift");
  const physics = new Physics([lift], []);
  onTestFinished(() => physics.dispose());
  const from = new V(0, 5, 0),
    to = new V(0, -5, 0);
  expect(physics.clearance(from, to)).toBeCloseTo(5);
  const p = new V(10, 5, 0),
    v = new V();
  lift.velocity.set(4, 2, 0);
  for (let i = 0; i < 60; i++) {
    lift.p.addScaledVector(lift.velocity, dt);
    physics.move(p, v, dt, false);
  }
  expect(physics.clearance(from, to)).toBeCloseTo(10);
  from.x = to.x = 2;
  expect(physics.clearance(from, to)).toBeCloseTo(4);
});

it("replaces the Jolt world on restart without keeping previous terrain", () => {
  for (let i = 0; i < 24; i++) {
    const physics = new Physics([deck(0, -i, 0)], []);
    expect(physics.clearance(new V(0, 2, 0), new V(0, -30, 0))).toBeCloseTo(
      2 + i,
    );
    physics.dispose();
    physics.dispose();
  }
});

it.each([false, true])(
  "catches a 1.35 m mission ledge only with headroom (canopy=%s)",
  (blocked) => {
    const platform = deck(0, 1.35, -4, 3, 2);
    const canopy = deck(0, 3, -3, 3, 1);
    canopy.thickness = 0.2;
    const physics = new Physics(blocked ? [platform, canopy] : [platform], []);
    onTestFinished(() => physics.dispose());
    const p = new V(0, 0, -1.59),
      v = new V(0, 0, -14);
    const floor = physics.move(p, v, dt, true);
    expect(floor).toBe(blocked ? undefined : platform);
    expect(p.y).toBeCloseTo(blocked ? 0 : platform.p.y, 2);
  },
);
