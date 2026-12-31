import { it, expect, afterEach } from "vitest";
import { Game } from "../src/game/game";
import { Enemy } from "../src/game/levels";
import { blank } from "../src/game/progress";
import { keys, V } from "../src/game/movement";
import { newProfile, weapons } from "../src/realm/loadout";
import { REALISM_CONFIG as cfg } from "../src/realism";

let game: Game;
afterEach(() => game.dispose());
function range(id: number, xz: number[][] = []) {
  game = new Game(blank());
  const f = game.fight;
  f.profile = newProfile();
  f.profile.weapon = id;
  f.kill = () => {};
  const targets = xz.map(
    ([x, z], i) => new Enemy("m" + i, "Engine", game.decks[0], x, 1.32, z),
  );
  f.map = { mobs: targets };
  const shoot = () => {
    const k = keys();
    k.hit.add("shoot");
    f.tick(k);
  };
  return { f, targets, shoot };
}
it("Barrel improves every light weapon without replacing its base damage", () => {
  const { f, shoot } = range(0);
  game.r.skills = ["Barrel"];
  for (const [i, w] of weapons.entries()) {
    f.profile!.weapon = i;
    f.shot = 0;
    shoot();
    expect(f.bolts.at(-1)!.damage).toBe(
      w.damage * cfg.arsenal.barrelMultiplier,
    );
  }
});
it("Prism Fan assigns three different targets and keeps its color through a gear swap", () => {
  const { f, targets, shoot } = range(1, [
    [0, -16],
    [-4, -16],
    [4, -16],
  ]);
  shoot();
  f.profile!.weapon = 2;
  expect(f.bolts.map((b) => b.weapon)).toEqual([1, 1, 1]);
  for (let i = 0; i < 32; i++) f.tick(keys());
  expect(targets.map((m) => m.max - m.hp)).toEqual([14, 14, 14]);
});
it("Sun Lance pierces in range order and hits each body only once", () => {
  const { f, targets, shoot } = range(2, [
    [0, -20],
    [0, -15],
    [0, -5],
    [0, -10],
  ]);
  for (const m of targets) m.hp = m.max = 500;
  shoot();
  for (let i = 0; i < 32; i++) f.tick(keys());
  expect(targets.map((m) => m.max - m.hp)).toEqual([0, 82, 82, 82]);
});
it("Starweaver leads a moving enemy and releases it after death", () => {
  const { f, targets, shoot } = range(3, [[0, -20]]);
  shoot();
  const b = f.bolts[0];
  targets[0].p.x = 4;
  targets[0].start.x = 4;
  f.tick(keys());
  expect(b.v.x).toBeGreaterThan(0);
  const v = b.v.clone();
  targets[0].hp = 0;
  f.tick(keys());
  expect(b.v.equals(v)).toBe(true);
});
it("holding aim after a shot prevents a sideways snap when stopping", () => {
  const { f, shoot } = range(0);
  shoot();
  game.r.facing = Math.PI / 2;
  f.tick(keys());
  expect(game.r.facing).toBeCloseTo(0);
});
it("hitstop keeps both interpolation endpoints on the same frame", () => {
  range(0);
  game.r.prev.add(new V(1, 0, 0));
  game.fight.freeze = 0.05;
  game.tick(keys());
  expect(game.r.prev.equals(game.r.p)).toBe(true);
});
it("stops a lance at a shield, preserving enemies behind it", () => {
  const { f, targets, shoot } = range(2, [
    [0, -5],
    [0, -11],
  ]);
  targets[0].shield = 1;
  shoot();
  for (let i = 0; i < 20; i++) f.tick(keys());
  expect(f.bolts).toHaveLength(0);
  expect(targets.map((m) => m.hp)).toEqual(targets.map((m) => m.max));
});
it("clips a lance at solid cover before the next enemy", () => {
  const { f, targets, shoot } = range(2, [
    [0, -6],
    [0, -16],
  ]);
  const wall = game.r.p.z - 10;
  game.r.physics.clearance = (a, b) => {
    const dist = a.distanceTo(b);
    return a.z >= wall && b.z < wall
      ? (dist * (a.z - wall)) / (a.z - b.z)
      : dist;
  };
  shoot();
  for (let i = 0; i < 24; i++) f.tick(keys());
  expect(targets[0].hp).toBe(0);
  expect(targets[1].hp).toBe(targets[1].max);
  expect(f.bolts).toHaveLength(0);
});
