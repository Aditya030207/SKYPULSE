import { Box3, Ray } from "three";
import { expect, it, onTestFinished } from "vitest";
import { Physics } from "../src/game/physics";
import { deck, dt, keys, V } from "../src/game/movement";
import { Journey } from "../src/realm/journey";
import { CameraArm } from "../src/realm/camera-arm";
import { Cable } from "../src/realm/tether";
import { REALISM_CONFIG as cfg } from "../src/realism";

const wall = new Box3(new V(0.38, -4, -2), new V(3, 7, 2));
function checkSweep(from: V, to: V, box: Box3) {
  const ray = new Ray(from, to.clone().sub(from).normalize());
  const contact = ray.intersectBox(
    box.clone().expandByScalar(cfg.camera.lensRadius - 1e-5),
    new V(),
  );
  expect(!contact || from.distanceTo(contact) >= from.distanceTo(to)).toBe(
    true,
  );
}
function world(boxes: Box3[]) {
  const physics = new Physics([], boxes);
  onTestFinished(() => physics.dispose());
  return physics;
}

it("slides the whole lens past a corner missed by the centre ray", () => {
  const physics = world([wall]),
    arm = new CameraArm();
  const chest = new V(),
    eye = new V(0.32, 1, 5);
  expect(physics.clearance(chest, eye)).toBeCloseTo(eye.length());
  arm.place(physics, chest, new V(), eye, 1 / 60, true);
  checkSweep(chest, eye, wall);
  expect(eye.x).toBeLessThan(0.1);
  expect(eye.z).toBe(5);
  expect(eye.y).toBe(1);
  // Free the camera gradually when leaving cover, immediately on fast travel.
  chest.z = 6;
  arm.place(physics, chest, new V(), eye.set(0.32, 1, 11), 1 / 60, false);
  expect(eye.x).toBeGreaterThan(0.04);
  expect(eye.x).toBeLessThan(0.32);
  arm.place(physics, chest, new V(), eye.set(0.32, 1, 11), 1 / 60, true);
  expect(eye.x).toBe(0.32);
});

it.each([30, 60, 120])(
  "holds the view under a low bridge beside a wall at %i Hz",
  (fps) => {
    const roof = new Box3(new V(-8, 0.6, -2), new V(8, 1.9, 2));
    const physics = world([wall, roof]),
      arm = new CameraArm();
    const speed = new V(0, 0, -70),
      chest = new V(),
      eye = new V();
    for (let i = 0; i <= fps / 3; i++) {
      chest.z = 11 - (70 * i) / fps;
      eye.copy(chest).add(new V(2.5, 3, 5));
      arm.place(physics, chest, speed, eye, 1 / fps, i === 0);
      expect(physics.clearance(chest, eye)).toBeCloseTo(
        chest.distanceTo(eye),
        4,
      );
      expect(eye.z - chest.z).toBeCloseTo(5);
      checkSweep(chest, eye, wall);
      checkSweep(chest, eye, roof);
    }
  },
);

it("refreshes moving decks and discards stale nearby bounds", () => {
  const b = deck(0, 6, 0, 2, 2, "lift"),
    physics = new Physics([b], []);
  onTestFinished(() => physics.dispose());
  const boxes: Box3[] = [];
  expect(physics.boxesNear(new V(), 3, boxes)).toBe(1);
  expect(boxes[0].min.y).toBe(2);
  b.p.y = 14;
  expect(physics.boxesNear(new V(), 3, boxes)).toBe(0);
  expect(physics.boxesNear(new V(0, 15, 0), 3, boxes)).toBe(1);
  expect(boxes[0].min.y).toBe(10);
});

it("keeps the animated hand and whip out of a wall without editing cable physics", () => {
  const physics = world([wall]),
    cable = new Cable();
  const nodes = cable.points,
    end = new V(0, 3, 6);
  for (let i = 0; i < nodes.length; i++)
    nodes[i].copy(end).multiplyScalar(i / (nodes.length - 1));
  nodes[2].x = 1;
  const before = nodes.map((n) => n.clone());
  for (const grip of [new V(0.18, 0, 0), new V(0.8, 0, 0)]) {
    const path = cable.renderPath(physics, grip, false);
    expect(path.at(-1)).toEqual(end);
    expect(path[0].x).toBeLessThan(wall.min.x);
    expect(path[0].x).toBeGreaterThan(0.15);
    for (let i = 1; i < path.length; i++)
      expect(physics.clearance(path[i - 1], path[i])).toBeCloseTo(
        path[i - 1].distanceTo(path[i]),
        4,
      );
    expect(nodes).toEqual(before);
  }
});

it("cancels a shot as soon as the flying tip reaches an intervening wall", () => {
  const g = new Journey(),
    r = g.r,
    k = keys();
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  g.fight.map.mobs = [];
  r.p.set(9, 24, 110);
  r.ground = undefined;
  r.rope = r.chest.add(new V(24, 12, 0));
  r.length = r.chest.distanceTo(r.rope);
  g.shotTime = 0.18;
  k.down.add("grapple");
  g.tick(k);
  expect(r.rope).toBeDefined();
  for (let i = 0; i < 3; i++) g.tick(k);
  expect(r.rope).toBeUndefined();
  expect(r.launch).toBe(0);
  expect(g.chain).toBe(0);
});

it("blocks every intercity support and leaves an open passage on both axes", () => {
  const g = new Journey(),
    physics = g.r.physics;
  onTestFinished(() => physics.dispose());
  expect(g.map.piers.length).toBe(g.map.bridges.length * 6);
  for (const { shaft } of g.map.piers) {
    const p = shaft.p
      .clone()
      .setY(-10)
      .add(new V(0, 0, 5));
    const v = new V(0, 0, -70);
    for (let i = 0; i < 10; i++) physics.move(p, v, dt, false);
    expect(p.z - shaft.p.z).toBeGreaterThan(shaft.d + 0.34);
    expect(v.z).toBeCloseTo(0, 3);
  }
  for (const b of g.map.bridges) {
    const across = b.w > b.d ? new V(0, 0, 1) : new V(1, 0, 0);
    const along = b.w > b.d ? new V(1, 0, 0) : new V(0, 0, 1);
    const from = b.p
      .clone()
      .setY(-6)
      .addScaledVector(along, cfg.bridges.bay / 2)
      .addScaledVector(across, 15);
    const to = from.clone().addScaledVector(across, -30);
    expect(physics.clearance(from, to)).toBeCloseTo(30);
  }
});
