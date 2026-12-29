import { expect, it } from "vitest";
import { blank, decode } from "../src/game/progress";
import { routes, indexOfRoute, recordKey } from "../src/game/routes";
import { traces } from "./trace";
import { Game } from "../src/game/game";
import { keys, Runner, deck } from "../src/game/movement";
it("clears every route in order through the Leviathan with input only", () => {
  const runs = traces();
  expect(runs).toHaveLength(20);
  for (const [i, run] of runs.entries())
    expect(run.state, run.name).toBe(i === 19 ? "ending" : "clear");
});
it("keeps 20 unique courses, progress keys, and four original save positions", () => {
  const layouts = new Set<string>();
  for (const [i, route] of routes.entries()) {
    const g = new Game({ ...blank(), region: route.region, slot: route.slot });
    expect(g.index).toBe(i);
    layouts.add(JSON.stringify(g.decks.map((b) => b.p.toArray())));
    for (const [island] of route.tasks) expect(island).toBeLessThan(g.map.last);
    g.dispose();
  }
  expect(layouts.size).toBe(20);
  expect(new Set(routes.map(recordKey)).size).toBe(20);
  for (let region = 0; region < 4; region++) {
    const s = decode(
      JSON.stringify({
        version: 2,
        region,
        reach: region,
        bests: [10, 11, 12, 13],
        cp: 2,
        flags: ["m0"],
      }),
    )!;
    expect(indexOfRoute(s)).toBe([0, 5, 10, 19][region]);
    expect(s.bests[recordKey(s)]).toBe(10 + region);
    expect(s.bests).toHaveLength(20);
    expect(s.cp).toBe(2);
    expect(s.flags).toEqual(["m0"]);
  }
});
it("restores the next objective after activating a new route terminal", () => {
  const s = { ...blank(), slot: 1, unlocked: 1, reach: 1 };
  const g = new Game(s);
  g.r.reset(g.decks[1]);
  g.use();
  const again = new Game(decode(JSON.stringify(s))!);
  expect(again.objective[0]).toBe(3);
  expect(again.r.wings).toBe(true);
  expect(again.has("task1")).toBe(true);
  again.dispose();
  g.dispose();
});
it("keeps precision walking slow and brakes without sliding", () => {
  const b = deck(0, 0, 0),
    r = new Runner([b]),
    k = keys();
  r.reset(b);
  k.down.add("walk");
  k.down.add("forward");
  for (let i = 0; i < 90; i++) r.tick(k, [], false);
  expect(r.speed).toBeCloseTo(3.45);
  const z = r.p.z;
  k.down.clear();
  for (let i = 0; i < 12; i++) r.tick(k, [], false);
  expect(r.speed).toBe(0);
  expect(z - r.p.z).toBeLessThan(0.1);
  r.physics.dispose();
});
it("locks a drone shot after a readable warning and fires within a second", () => {
  const g = new Game(blank()),
    m = g.map.mobs[0],
    k = keys();
  g.r.reset(g.decks[1]);
  let warning = 0;
  for (let i = 0; i < 120; i++) {
    g.tick(k);
    if (m.phase === "alert") warning++;
  }
  expect(warning).toBeGreaterThan(34);
  expect(m.hits).toBe(1);
  g.dispose();
});
it("trades glide altitude for speed when diving", () => {
  function glide(pitch: number) {
    const r = new Runner(),
      k = keys();
    r.wings = true;
    r.v.set(0, -2, -18);
    k.down.add("jump");
    k.down.add("forward");
    k.pitch = pitch;
    for (let i = 0; i < 90; i++) r.tick(k, [], false);
    r.physics.dispose();
    return r;
  }
  const low = glide(-1),
    high = glide(0.45);
  expect(low.speed).toBeGreaterThan(high.speed);
  expect(low.p.y).toBeLessThan(high.p.y - 2);
});
