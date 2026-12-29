import { it, expect } from "vitest";
import { fly } from "./pilot";
import { blank } from "../src/game/progress";
it("crosses Emerald and defeats Guardian with input only", () => {
  const g = fly(blank(), false, false);
  expect(g.state).toBe("clear");
});
it("trials", () => {
  const g = fly(blank(), true, false);
  expect(g.state).toBe("result");
});
it("intercepts the patrol, clears guards, sabotages engines and escapes", () => {
  const g = fly({ ...blank(), region: 1, reach: 1 }, false, false);
  expect(g.s.flags).toContain("recorder");
  expect(g.state).toBe("clear");
});
it("survives Stormbelt without purchases", () => {
  const g = fly({ ...blank(), region: 2, reach: 2 }, false, false);
  expect(g.state).toBe("clear");
});
it("chases Leviathan, destroys siphons, overloads core, finishes", () => {
  const g = fly({ ...blank(), region: 3, reach: 3 }, false, false);
  expect(g.phase).toBe(3);
  expect(g.state).toBe("ending");
  expect(g.s.won).toBe(true);
});
import { Game } from "../src/game/game";
import { keys } from "../src/game/movement";
import { decode } from "../src/game/progress";
it("keeps a personal best after save migration and replay without duplicating the reward", () => {
  const first = fly(blank(), true),
    saved = decode(JSON.stringify(first.s))!;
  expect(saved.bests[0]).toBeGreaterThan(0);
  const again = fly(saved, true);
  expect(again.s.shards).toBe(2);
  expect(again.s.bests[0]).toEqual(first.s.bests[0]);
});
it("restores the exposed core without respawning either siphon", () => {
  const s = {
    ...blank(),
    cp: 4,
    region: 3,
    reach: 3,
    flags: ["m0", "m2", "m3", "pursuit"],
  };
  const g = new Game(s);
  g.r.hp = 0;
  for (let i = 0; i < 120; i++) g.tick(keys());
  expect(g.phase).toBe(2);
  expect(g.r.ground).toBe(g.decks[4]);
  expect(g.fight.enemies.map((m) => m.kind)).toContain("Core");
  expect(g.alive("Siphon")).toBe(false);
});
it("lets the ship carry the passenger from either boarding lane", () => {
  for (const x of [-6, 6]) {
    const g = new Game({
      ...blank(),
      region: 1,
      reach: 1,
      cp: 2,
      flags: ["board", "m1", "m2", "m3", "m4"],
    });
    g.r.p.x = x;
    const offset = g.r.p.clone().sub(g.decks[2].p);
    for (let i = 0; i < 700; i++) {
      g.tick(keys());
      expect(g.r.ground).toBe(g.decks[2]);
      expect(g.r.p.clone().sub(g.decks[2].p).distanceTo(offset)).toBeLessThan(
        0.005,
      );
    }
    expect(g.r.ground).toBe(g.decks[2]);
    expect(g.r.p.x - g.decks[2].p.x).toBeCloseTo(x);
    g.dispose();
  }
});
