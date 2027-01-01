import { expect, it } from "vitest";
import { Journey, restore } from "../src/realm/journey";
import { keys } from "../src/game/movement";
it("releases a city swing with momentum and resolves hundreds of rooftops", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  expect(g.map.decks.length).toBeGreaterThan(850);
  k.down.add("forward");
  k.down.add("grapple");
  k.hit.add("grapple");
  for (let i = 0; i < 140; i++) {
    g.tick(k);
    k.hit.clear();
  }
  expect(g.r.rope).toBeDefined();
  k.down.delete("grapple");
  g.tick(k);
  expect(g.r.rope).toBeUndefined();
  expect(g.r.speed).toBeGreaterThan(16);
  for (let i = 0; i < 620; i++) g.tick(k);

  expect(g.r.p.z).toBeLessThan(80);
});
it("can speak to a citizen, deliver a letter, and collect a seal", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.travel(4, true);
  expect(g.active.length).toBeGreaterThan(1);
  const npc = g.active[0];
  g.r.p.copy(npc.p);
  k.hit.add("use");
  g.tick(k);
  k.hit.clear();
  expect(g.data.delivery).toBe(5);
  g.travel(5);
  g.tick(k);
  expect(g.data.letters).toEqual([]);
  g.r.p.copy(g.district.seals[4]);
  g.r.ground = undefined;
  g.tick(k);
  expect(g.data.letters).toEqual([4]);
  g.r.p.copy(g.district.seals[0]);
  g.r.ground = undefined;
  g.tick(k);
  expect(g.data.seals).toEqual([29, 25]);
  expect(restore("bad").ward).toBe(4);
});
it("holds a stable horizon, swings and resets safely in every district", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  const seals = new Set<string>();
  for (let i = 0; i < 9; i++) {
    g.travel(i);
    for (let j = 0; j < 90; j++) g.tick(k);
    expect(g.r.v.y).toBe(0);
    expect(g.r.ground).toBe(g.district.gate);
    k.down.add("forward");
    k.down.add("grapple");
    k.hit.add("grapple");
    g.tick(k);
    k.hit.clear();
    k.down.clear();
    expect(g.r.rope).toBeDefined();
    for (const seal of g.district.seals) seals.add(seal.toArray().join(","));
    g.r.p.y = -45;
    g.tick(k);
    expect(g.r.rope).toBeUndefined();
    expect(g.r.p.y).toBe(92);
  }
  expect(seals.size).toBe(45);
});
it("links two swings and climbs to the High Aurel terrace from a fresh start", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) {
      g.tick(k);
      k.hit.clear();
    }
  };
  k.down.add("forward");
  for (const [hold, launch] of [
    [111, 108],
    [163, 68],
  ]) {
    k.down.add("grapple");
    k.hit.add("grapple");
    steps(hold);
    k.down.delete("grapple");
    steps(launch);
  }
  k.down.add("sprint");
  steps(219);
  expect(g.data.seals).toContain(24);
});
it("uses the bridges to walk between districts without a load screen", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.travel(4, true);
  g.r.p.set(202, 0, 0);
  k.down.add("right");
  k.down.add("sprint");
  for (let i = 0; i < 1220; i++) g.tick(k);
  expect(g.data.ward).toEqual(5);
  expect(g.r.p.x).toBeGreaterThan(326);
  expect(g.r.p.y).toBe(0);
});

it("counts vertical velocity even in a hands-free fall", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.r.p.set(0, 85, 128);
  g.r.ground = undefined;
  for (let i = 0; i < 60; i++) g.tick(k);
  const initial = g.speed;
  for (let i = 0; i < 60; i++) g.tick(k);
  expect(g.r.speed).toBe(0);
  expect(g.speed).toBeGreaterThan(initial + 10);
  expect(g.speed).toBeCloseTo(-g.r.v.y);
});
it("fires from a dive and turns descent into sustained forward travel", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  const step = (count: number) => {
    for (let i = 0; i < count; i++) {
      g.tick(k);
      k.hit.clear();
    }
  };
  k.down.add("forward");
  k.down.add("sprint");
  step(37);
  k.down.add("power");
  step(133);
  const entry = g.speed;
  expect(entry).toBeGreaterThan(65);
  k.down.delete("power");
  k.down.add("grapple");
  k.hit.add("grapple");
  step(1);
  const anchor = g.r.rope;
  expect(anchor).toBeDefined();
  expect(g.shotProgress).toBeLessThan(1);
  expect(g.r.v.y).toBeLessThan(-62);
  step(49);
  expect(g.shotProgress).toBe(1);
  expect(g.r.speed).toBeGreaterThan(entry * 0.8);
  expect(g.r.p.y).toBeGreaterThan(12);
  step(34);
  expect(g.r.v.y).toBeGreaterThan(5);
  step(45);
  expect(g.r.rope).toBeDefined();
  expect(g.r.rope).not.toBe(anchor);
});
it("can cancel a flying hook without a free launch", ({ onTestFinished }) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  k.hit.add("grapple");
  k.down.add("grapple");
  g.tick(k);
  expect(g.r.rope).toBeDefined();
  k.hit.clear();
  k.down.clear();
  g.tick(k);
  expect(g.r.rope).toBeUndefined();
  expect(g.r.launch).toBe(0);
  expect(g.chain).toBe(0);
});
it("lands on the elevated galleries in each ward", ({ onTestFinished }) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  expect(g.map.skyways.length).toBeGreaterThan(30);
  for (const path of g.map.skyways) {
    g.r.reset(path);
    g.r.ground = undefined;
    g.r.p.y += 3;
    for (let i = 0; i < 70; i++) g.tick(k);
    expect(g.r.ground).toBe(path);
  }
});

it("keeps the line under tension and lets go when a dive reaches the palace wall", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  k.down.add("forward");
  k.down.add("sprint");
  let latched = 0,
    wall = false,
    maxStretch = 0;
  for (let i = 0; i < 515; i++) {
    if (i === 37) k.down.add("power");
    if (i === 170) {
      k.down.delete("power");
      k.down.add("grapple");
      k.hit.add("grapple");
    }
    g.tick(k);
    k.hit.clear();
    if (g.r.rope && g.shotProgress === 1) {
      maxStretch = Math.max(
        maxStretch,
        g.r.chest.distanceTo(g.r.rope) - g.r.length,
      );
      latched++;
    }
    if (g.r.wall) {
      wall = true;
      expect(g.r.rope).toBeUndefined();
    }
  }
  expect(latched).toBeGreaterThan(120);
  expect(maxStretch).toBeLessThan(0.08);
  expect(wall).toBe(true);
});
it("transitions from running along the street into a wall climb and kick", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys(),
    r = g.r;
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  r.p.set(0, 0, 110);
  k.down.add("right");
  for (let i = 0; i < 235; i++) g.tick(k);
  expect(r.p.y).toBeGreaterThan(3);
  expect(r.wall).toBeGreaterThan(0);
  k.hit.add("jump");
  g.tick(k);
  expect(r.v.x).toBeLessThan(-5);
});
it("plays a directional collapse before returning to the same gate and retaining XP", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.travel(6, true);
  g.data.profile.xp = 550;
  g.r.immune = 0; // Let the hit land after gate protection.
  g.fight.damage(1000, g.r.p.clone().setX(g.r.p.x + 3));
  g.tick(k);
  expect(g.death).toBe(g.fallDuration);
  expect(g.r.hp).toBe(0);
  expect(g.r.v.x).toBeLessThan(0);
  k.down.add("grapple");
  k.hit.add("jump");
  for (let i = 0; i < 55; i++) g.tick(k);
  expect(g.death).toBeGreaterThan(0);
  expect(g.r.rope).toBeUndefined();
  expect(g.r.p.y).toBeCloseTo(0, 1);
  while (g.death > 0) g.tick(k);
  expect(g.r.hp).toBe(100);
  expect(g.r.ground).toBe(g.map.districts[6].gate);
  expect(g.data.profile.xp).toBe(550);
});

it("keeps both feet supported after climbing a corner with one shoulder outside the roof", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys(),
    r = g.r;
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  const b = g.district.houses.find(
    (h) => h.base.p.x === 22 && h.base.p.z === 110,
  )!.base;
  r.p.set(b.p.x + b.w - 0.12, b.p.y - 5, b.p.z + b.d + 1.8);
  r.ground = undefined;
  k.down.add("forward");
  let vaulted = false;
  for (let i = 0; i < 180; i++) {
    g.tick(k);
    if (g.mantle.active) {
      vaulted = true;
      k.down.clear();
    }
  }
  expect(vaulted).toBe(true);
  expect(r.ground).toBe(b);
  expect(r.p.x).toBeLessThan(b.p.x + b.w - 0.5);
  expect(r.p.z).toBeLessThan(b.p.z + b.d - 0.5);
});

it("releases a blocked line in the same step with no slingshot through the wall", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    r = g.r,
    k = keys();
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  r.p.set(9, 24, 110);
  r.ground = undefined;
  r.rope = r.p.clone().add({ x: 24, y: 12, z: 0 });
  r.length = r.chest.distanceTo(r.rope);
  g.shotAge = 1;
  g.shotTime = 0.1;
  k.down.add("grapple");
  k.down.add("right");
  expect(r.physics.clearance(r.chest, r.rope)).toBeLessThan(3);
  g.tick(k);
  expect(r.rope).toBeUndefined();
  expect(r.launch).toBe(0);
});
