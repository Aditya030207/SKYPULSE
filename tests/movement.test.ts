import { it, expect } from "vitest";
import { V, keys, deck, Runner, dt } from "../src/game/movement";
import { Chase } from "../src/game/camera";
import { Box3 } from "three";
const start = deck(0, 0, 0),
  finish = deck(0, 1, -32, 10),
  anchor = new V(0, 9, -21),
  wall = new Box3(new V(-2, -1, -6), new V(2, 8, -5));
const run = (fps: number) => {
  const k = keys(),
    r = new Runner();
  r.reset(start);
  k.down.add("forward");
  k.down.add("sprint");
  const out: number[] = [];
  for (let i = 0; i < fps * 3; i++) {
    if (i === fps / 2) {
      k.hit.add("jump");
      k.down.add("jump");
    }
    if (i === fps * 0.7) k.hit.add("grapple");
    if (i === fps * 1.2 && r.rope) k.hit.add("grapple");
    if (i === fps * 1.8) k.down.clear();
    for (let j = 0; j < 120 / fps; j++) {
      r.tick(k, [start, finish], [], [anchor], false);
      k.hit.clear();
    }
    if (i % (fps / 2) === fps / 2 - 1) out.push(r.p.z, r.p.y);
  }
  expect(r.ground).toBe(finish);
  return out;
};
it("lands the same swing at 30/60/120 Hz", () => {
  expect(run(30)).toEqual(run(60));
  expect(run(60)).toEqual(run(120));
});
it("obstruction blocks anchors and shortens camera", () => {
  let r = new Runner(),
    k = keys();
  expect(r.target(k, [anchor], [wall])).toBeUndefined();
  k.yaw = Math.PI;
  r.p.z = -3;
  let c = new Chase();
  c.follow(r, k, [wall], dt, 1);
  expect(c.position.z).toBeGreaterThan(-5);
});
it("moves with deck, inherits once", () => {
  let r = new Runner(),
    b = deck(0, 0, 0),
    k = keys();
  b.velocity.x = 3;
  r.reset(b);
  for (let i = 0; i < 120; i++) {
    b.p.x += dt * 3;
    r.tick(k, [b], [], [], false);
  }
  expect(r.p.x).toBeCloseTo(3);
  k.hit.add("jump");
  r.tick(k, [b], [], [], false);
  expect(r.v.x).toBe(3);
});
it("limits repeated attachment speed and energy", () => {
  let r = new Runner(),
    k = keys();
  k.hit.add("grapple");
  for (let i = 0; i < 700; i++) {
    r.tick(k, [], [], [anchor], false);
    expect(r.v.length()).toBeLessThan(34.01);
  }
  expect(r.energy).toBeLessThanOrEqual(60);
});
it("keeps the runner framed far from origin", () => {
  let r = new Runner(),
    k = keys(),
    cam = new Chase();
  r.reset(deck(16, 12, -143));
  cam.follow(r, k, [], 0.016, 1);
  expect(cam.getWorldPosition(new V()).distanceTo(r.p)).toBeLessThan(6);
  expect(Math.abs(r.chest.project(cam).x)).toBeLessThan(0.4);
});
it("stays grounded through changing vertical platform velocity", () => {
  let r = new Runner(),
    b = deck(0, 0, 0),
    k = keys();
  r.reset(b);
  for (let i = 0; i < 1400; i++) {
    let h = Math.sin(dt * i);
    b.velocity.y = (h - b.p.y) / dt;
    b.p.y = h;
    r.tick(k, [b], [], [], false);
    expect(r.ground).toBe(b);
    expect(r.p.y).toBe(h);
  }
});
it("keeps the boom above the arena while aiming high", () => {
  let r = new Runner(),
    k = keys(),
    b = deck(0, 10, -158, 18),
    cam = new Chase();
  r.reset(b);
  k.pitch = 0.74;
  cam.follow(r, k, [], dt, 1, 63, 0.65, false, [b]);
  expect(cam.position.y).toBeGreaterThan(10.4);
});
