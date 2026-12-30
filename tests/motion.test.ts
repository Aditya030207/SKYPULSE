import { it, expect, onTestFinished } from "vitest";
import { Fall, internalForces } from "../src/realm/fall";
import { Vector3 as V, MathUtils } from "three";
import { bank, stride } from "../src/realm/performance";
import { Strand } from "../src/art/strand";
import { Journey } from "../src/realm/journey";
import { keys } from "../src/game/movement";
import { REALISM_CONFIG as cfg, on } from "../src/realism";
const a = cfg.animation;
it("increases stride length while shortening the support phase", () => {
  expect(stride(4.71)).toMatchObject({ length: 2.89, stance: 0.29 });
  expect(stride(9.77).length).toBeCloseTo(4.2);
  expect(stride(9.77).stance).toBeCloseTo(0.19);
  expect(MathUtils.radToDeg(bank(4.71, 1 / 9))).toBeCloseTo(14.1, 0);
  expect(bank(14, 0)).toBe(0);
});
it("retains original run timing with stride warping off", () => {
  a.enabled[6] = false;
  onTestFinished(() => {
    a.enabled[6] = true;
  });
  expect(stride(9.77).length).toBe(a.stride);
  expect(on(4)).toBe(true);
  expect(on(20)).toBe(false);
});
it("filters cloth at fixed substeps and preserves the length of every section", () => {
  const run = (fps: number) => {
    const strand = new Strand(22, 1, 0.4, false);
    for (let i = 0; i < fps; i++)
      strand.step(
        1 / fps,
        new V(0, -0.7, 1),
        (i + 1) / fps,
        0.6,
        i === 0,
        true,
      );
    return strand.points;
  };
  const p = run(60),
    q = run(120);
  for (let i = 1; i < p.length; i++) {
    expect(p[i].distanceTo(p[i - 1])).toBeCloseTo(1 / 22, 6);
    expect(p[i].distanceTo(q[i])).toBeLessThan(0.001);
  }
});
it("keeps apex assistance independent from display settings and leaves takeoff immediate", () => {
  const test = (enabled: boolean, reduced: boolean) => {
    a.enabled[8] = enabled;
    const g = new Journey(),
      k = keys();
    onTestFinished(() => g.r.physics.dispose());
    g.travel(4, true);
    k.hit.add("jump");
    g.tick(k, reduced);
    expect(g.r.v.y).toBeGreaterThan(10);
    k.hit.clear();
    let frames = 0;
    while (!g.r.ground && frames < 280) {
      frames++;
      g.tick(k, reduced);
    }
    return frames;
  };
  onTestFinished(() => {
    a.enabled[8] = true;
  });
  const recorded = test(true, false);
  expect(test(true, true)).toBe(recorded);
  expect(recorded).toBeGreaterThan(test(false, false));
});
it("removes net translation and torque, including after clamping", () => {
  const p = new Fall().p,
    f = p.map((v, i) => new V(i * i * 7, 3 * i, v.z * 16));
  internalForces(p, f);
  const torque = new V(),
    force = new V();
  p.forEach((v, i) => {
    force.add(f[i]);
    torque.add(v.clone().cross(f[i]));
    expect(f[i].length()).toBeLessThanOrEqual(a.maxPull + 1e-7);
  });
  expect(torque.length()).toBeLessThan(1e-7);
  expect(force.length()).toBeLessThan(1e-7);
});
it("drops a 23 point rig without tunnelling or frame-rate dependence", () => {
  const x = new Fall(),
    y = new Fall();
  expect(x.p.length).toBe(23);
  for (let i = 1; i <= 90; i++) {
    x.advance(i / 60);
    for (const p of x.p) {
      expect(p.y).toBeGreaterThan(0);
      expect(p.length()).toBeLessThan(21);
    }
  }
  y.advance(1.5);
  expect(x.p[0].y).toBeLessThan(1);
  expect(x.p[0].z).toBeLessThan(-1);
  expect(x.p[4].distanceTo(y.p[4])).toBeLessThan(0.001);
});
