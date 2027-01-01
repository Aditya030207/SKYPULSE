import { expect, it, onTestFinished } from "vitest";
import { Enemy } from "../src/game/levels";
import { dt, keys, V } from "../src/game/movement";
import { Journey } from "../src/realm/journey";
import { REALISM_CONFIG as cfg } from "../src/realism";

function street() {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  g.travel(4, true);
  g.fight.map.mobs = [];
  return g;
}

it("uses the same Jolt cover for tree trunks, luminaires, counters and ropes in every district", () => {
  const g = street();
  for (const d of g.map.districts) {
    const ray = (x: number, y: number, z: number, dx: number, dz: number) => {
      const p = new V(d.x + x, y, d.z + z);
      return g.r.physics.clearance(p, p.clone().add(new V(dx, 0, dz)));
    };
    expect(ray(6, 1, 30, 4, 0)).toBeCloseTo(1.21, 2);
    expect(ray(4, 2, 88, 5, 0)).toBeLessThan(3);
    expect(ray(10, 1, 43, 0, 5)).toBeCloseTo(2, 2);
    expect(ray(10, 2.64, 43, 0, 5)).toBeLessThan(1.5);
    expect(ray(10, 2.1, 43, 0, 5)).toBeCloseTo(5);
    expect(ray(18.55, 1, 43, 0, 6)).toBeCloseTo(6);
    expect(ray(0, 6.1, 49, 0, -33)).toBeCloseTo(33);
  }
});

it("passes posts, planters and stall edges without a spurious wall climb on either side", () => {
  const g = street(),
    r = g.r;
  for (const side of [-1, 1])
    for (const [x, z, yaw, steps] of [
      [7.42, 24, Math.PI, 110],
      [10, 39, 0, 128],
      [15.7, 38, Math.PI, 161],
      [7, 83, Math.PI, 86],
    ]) {
      g.travel(4, true);
      g.fight.map.mobs = [];
      const k = keys();
      k.yaw = yaw;
      k.down.add("forward");
      k.down.add("sprint");
      r.p.set(x * side, 0, z);
      r.prev.copy(r.p);
      r.v.set(0, 0, -Math.cos(yaw) * 14);
      let wall = false,
        noProgress = 0,
        longest = 0;
      for (let t = 0; t < steps; t++) {
        const prev = r.p.clone();
        g.tick(k);
        if (r.wall || g.mantle.active) wall = true;
        noProgress = prev.distanceToSquared(r.p) < 1e-6 ? noProgress + 1 : 0;
        longest = Math.max(longest, noProgress);
      }
      expect(wall).toBe(false);
      expect(longest).toBeLessThan(12);
      expect(Math.abs(r.p.z - z)).toBeGreaterThan(7);
    }
});

it("keeps the vendor lane open, and lets merchants return and speak only across a clear line", () => {
  const g = street(),
    p = g.r.p;
  g.r.v.set(14, 0, 0);
  let closest = Infinity,
    propGap = Infinity;
  for (let i = 0; i < 275; i++) {
    g.cityTime += dt;
    p.set(-26 + 14 * dt * i, 0, 44);
    g.locals();
    for (const n of g.active) {
      closest = Math.min(closest, p.distanceTo(n.p));
      for (const b of g.district.street.near(n.p)) {
        const x = Math.abs(n.p.x - b.p.x) - b.w,
          z = Math.abs(n.p.z - b.p.z) - b.d;
        propGap = Math.min(propGap, Math.max(x, z));
      }
    }
  }
  expect(closest).toBeGreaterThan(0.8);
  expect(propGap).toBeGreaterThan(0.32);
  const vendor = new V(-15.7, 0, 44);
  expect(g.active.some((n) => n.p.distanceTo(vendor) < 0.05)).toBe(true);
  p.set(-15.7, 0, 47.9);
  expect(g.canSpeak(vendor)).toBe(false);
  p.set(-15.7, 0, 42);
  expect(g.canSpeak(vendor)).toBe(true);
});

it("blocks hostile shots and blade hits through a counter but allows the same attacks in the aisle", () => {
  const g = street(),
    f = g.fight,
    k = keys();
  for (const [x, cover] of [
    [15.7, true],
    [18.55, false],
  ] as const) {
    const m = new Enemy("test", "Drone", g.district.ground, x, 1.15, 44.4);
    m.stagger = m.cool = 2;
    m.phase = "recover";
    m.clock = 1;
    f.map.mobs = [m];
    f.clearAttacks();
    f.slash = 0;
    g.r.hp = 100;
    g.r.immune = 0;
    g.r.p.set(x, 0, 47.2);
    f.fire(m.p, new V(0, 0, 1), 10, true);
    k.hit.add("blade");
    for (let i = 0; i < 25; i++) {
      f.tick(k);
      k.hit.clear();
    }
    expect(m.hp === m.max).toBe(cover);
    expect(g.r.hp === 100).toBe(cover);
  }
});

it("clips the leading shoulder on a glancing charge even when the centreline misses a post", () => {
  const g = street(),
    m = new Enemy("test", "Ravager", g.district.ground, 8.05, 1.4, 27);
  g.r.p.set(8.05, 0, 34);
  m.phase = "charge";
  m.clock = 1;
  m.vel.set(0, 0, 31);
  for (let i = 0; i < 12; i++) g.fight.ai(m);
  expect(m.p.z).toBeLessThanOrEqual(
    30 - 0.21 - m.radius * cfg.street.enemyShoulder + 0.001,
  );
  expect(m.phase).toBe("recover");
});

it("does not let a guardian push the runner sideways into the corner of a booth", () => {
  const g = street(),
    m = new Enemy("test", "Guardian", g.district.ground, 13, 1.9, 44.8);
  g.fight.map.mobs = [m];
  g.r.p.set(13, 0, 43.7);
  m.p.set(12.55, 1.9, 43.2);
  g.fight.tick(keys());
  expect(
    Math.hypot(Math.max(0, 13.59 - g.r.p.x), Math.max(0, 45 - g.r.p.z)),
  ).toBeGreaterThan(0.34);
});
