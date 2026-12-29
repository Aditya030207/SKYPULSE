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
