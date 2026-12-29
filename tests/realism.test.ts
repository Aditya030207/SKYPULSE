import { acoustics } from "../src/realm/acoustics";
import { it, expect, onTestFinished } from "vitest";
import { REALISM_CONFIG as cfg } from "../src/realism";
import { Journey } from "../src/realm/journey";
import { dt, V, Runner, keys, deck } from "../src/game/movement";
import { Cable, reel, sling } from "../src/realm/tether";
import { Mantle, drag, flyWing, grip, rebound } from "../src/realm/traversal";

it("pins both Verlet ends, whips on launch, drops slack and straightens under tension", () => {
  const c = new Cable(),
    from = new V(0, 12, 0),
    end = new V(0, 12, -24);
  c.reset(from);
  for (let i = 1; i <= 8; i++) c.step(from, end, 24, i / 16, 1, 0);
  expect(c.points.length).toBe(cfg.rope.nodes);
  expect(c.points.at(-1)?.z).toBeCloseTo(-12);
  expect(Math.max(...c.points.map((p) => Math.abs(p.x)))).toBeGreaterThan(0.08);
  for (let i = 9; i <= 16; i++) c.step(from, end, 24, i / 16, 1, 0);
  for (let i = 0; i < 45; i++) c.step(from, end, 24, 1, 1, 1);
  for (let i = 0; i < 152; i++) c.step(from, end, 24.85, 1, 1, 0);
  expect(c.points[7].y).toBeLessThan(11.8);
  for (let i = 0; i < 60; i++) c.step(from, end, 24, 1, 1, 1);
  expect(c.points[0].equals(from)).toBe(true);
  expect(c.points.at(-1)?.equals(end)).toBe(true);
  for (const p of c.points) expect(p.y).toBeCloseTo(from.y, 2);
});
it("keeps passive line length through slack and transfers release speed into lift", () => {
  const v = new V(0, 2, -31),
    speed = v.length();
  expect(reel(v, new V(0, 1, 0), 20, 24, 0)).toBe(24);
  sling(v, 1);
  expect(v.y).toBeGreaterThan(6);
  expect(v.length()).toBeCloseTo(speed, 8);
});
it("trades height for speed in a dive, then redirects it upward without a free boost", () => {
  const v = new V(0, -5, -34);
  for (let i = 0; i < 90; i++) {
    v.y -= cfg.flight.gravity * dt;
    flyWing(v, -0.96, 3.4, i * dt, 23);
  }
  const speed = v.length();
  expect(speed).toBeGreaterThan(36);
  expect(v.y).toBeLessThan(-14);
  for (let i = 0; i < 86; i++) flyWing(v, 0.94, 3.4, i * dt, 23);
  expect(v.y).toBeGreaterThan(8);
  expect(v.length()).toBeLessThan(speed);
  const fast = new V(60, 0, 0),
    slow = new V(30, 0, 0);
  drag(fast, 0.002);
  drag(slow, 0.002);
  expect(60 - fast.x).toBeGreaterThan(3.9 * (30 - slow.x));
});
it("preserves walking traction and applies slide friction and rebound by material", () => {
  expect(grip("metal", false, true)).toBeLessThan(
    grip("concrete", false, true),
  );
  expect(grip("glass", false, true)).toBeLessThan(grip("metal", false, true));
  expect(grip("glass", true, false)).toBe(grip("concrete", true, false));
  expect(rebound("metal", 45)).toBeGreaterThan(rebound("glass", 45));
  expect(rebound("concrete", 45)).toBe(0);
});
it.each([0.58, 1.35])(
  "sweeps up and over a %s m lip without intersecting the wall",
  (height) => {
    const floor = deck(0, 0, 0),
      roof = deck(0, height, -4, 3, 2);
    roof.thickness = height;
    const r = new Runner([floor, roof]),
      m = new Mantle();
    onTestFinished(() => r.physics.dispose());
    r.reset(floor);
    r.p.z = -1.62;
    expect(m.begin(r, roof, new V(0, 0, 1))).toBe(true);
    for (let i = 0; i < 70; i++) {
      const old = r.p.clone();
      if (m.active) m.drive(r);
      else r.v.set(0, -1, 0);
      r.ground = r.physics.move(r.p, r.v, dt, false, r.ground);
      expect(old.distanceTo(r.p)).toBeLessThan(0.21);
      if (r.p.z < -2) expect(r.p.y).toBeGreaterThanOrEqual(height - 0.01);
    }
    expect(r.ground).toBe(roof);
  },
);
it("rejects a mantle under an overhang", () => {
  const floor = deck(0, 0, 0),
    roof = deck(0, 1.4, -4, 3, 2),
    ceiling = deck(0, 2.4, -3, 3, 3);
  ceiling.thickness = 0.2;
  const blocked = new Runner([floor, roof, ceiling]);
  onTestFinished(() => blocked.physics.dispose());
  blocked.reset(floor);
  blocked.p.z = -1.62;
  expect(new Mantle().begin(blocked, roof, new V(0, 0, 1))).toBe(false);
});
it("accepts a late jump and buffers a jump just before touchdown", () => {
  const g = new Journey(),
    k = keys(),
    r = g.r;
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  g.tick(k);
  expect(r.coyote).toBe(0.15);
  r.ground = undefined;
  r.p.y = 3;
  r.jump = 2;
  for (let i = 0; i < 15; i++) g.tick(k);
  k.hit.add("jump");
  g.tick(k);
  expect(r.v.y).toBeGreaterThan(10);
  g.travel(4, true);
  r.p.y = 0.38;
  r.ground = undefined;
  r.jump = 2;
  r.v.y = -6;
  g.tick(k);
  k.hit.clear();
  expect(r.buffer).toBe(0.15);
  for (let i = 0; i < 14; i++) g.tick(k);
  expect(r.v.y).toBeGreaterThan(8);
});
it("arrests a vertical fall and lets the second jump cancel glide", () => {
  const g = new Journey(),
    r = g.r,
    k = keys();
  onTestFinished(() => r.physics.dispose());
  r.p.y = 230;
  r.ground = undefined;
  r.v.set(0, -40, 0);
  k.down.add("jump");
  for (let i = 0; i < 120; i++) g.tick(k);
  expect(r.v.y).toBeGreaterThan(-10);
  k.hit.add("jump");
  g.tick(k);
  expect(r.glide).toBe(false);
  expect(r.v.y).toBeGreaterThan(8);
});

function landing(reduced = false, diving = true) {
  const g = new Journey(),
    k = keys(),
    r = g.r;
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  r.ground = undefined;
  r.p.y = 1;
  r.v.set(0, -42, -17);
  k.down.add("forward");
  if (diving) k.down.add("power");
  for (let i = 0; i < 10 && !r.ground; i++) g.tick(k, reduced);
  expect(r.ground).toBeDefined();
  return { g, k, r };
}
it("holds a heavy dive for exactly the configured ticks and recovers", () => {
  const { g, k, r } = landing();
  const start = r.time;
  expect(g.roll).toBe(cfg.motion.rollDuration);
  expect(g.compression).toBeCloseTo(1);
  for (let i = 0; i < cfg.motion.stopTicks; i++) g.tick(k);
  expect(r.time).toBe(start);
  g.tick(k);
  expect(r.time).toBeGreaterThan(start);
  for (let i = 0; i < 65; i++) g.tick(k);
  expect(g.roll).toBe(0);
  expect(g.compression).toBe(0);
});
it("lets a fresh jump interrupt impact and clears landing state on travel", () => {
  const { g, k, r } = landing();
  k.hit.add("jump");
  g.tick(k);
  expect(r.v.y).toBeGreaterThan(0);
  expect(g.stopTicks + g.roll).toBe(0);
  g.travel(0);
  expect(g.slide + g.compression + g.impact).toBe(0);
});
it("never stops a regular landing or reduced-motion play", () => {
  expect(landing(true).g.stopTicks).toBe(0);
  const { g } = landing(false, false);
  expect(g.roll + g.stopTicks).toBe(0);
});
it("sounds a single latch only on contact after cable flight", () => {
  const events: string[] = [];
  const g = new Journey((id) => events.push(id)),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  k.down.add("grapple");
  k.hit.add("grapple");
  g.tick(k);
  expect(events).toContain("hook");
  expect(events).not.toContain("latch");
  k.hit.clear();
  for (let i = 0; i < 38; i++) g.tick(k);
  expect(events.filter((x) => x === "latch")).toHaveLength(1);
});

it("fades city rumble at altitude and gates strain by load and speed", () => {
  const street = acoustics(0, 0, 1),
    roof = acoustics(0, 300, 0),
    swing = acoustics(65, 300, 1);
  expect(roof.rumble).toBeLessThan(street.rumble);
  expect(roof.cityHz).toBeLessThan(street.cityHz);
  expect(roof.airHz).toBeGreaterThan(street.airHz);
  expect(swing.air).toBeGreaterThan(roof.air);
  expect(street.strain + acoustics(65, 100, 0).strain).toBe(0);
  expect(swing.strain).toBeGreaterThan(0);
});
