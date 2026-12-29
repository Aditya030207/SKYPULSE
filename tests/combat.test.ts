import { expect, it } from "vitest";
import { Game } from "../src/game/game";
import { blank, buy, skills, decode } from "../src/game/progress";
import { keys, V } from "../src/game/movement";
it("fires traveling bolts and awards once", () => {
  const g = new Game(blank()),
    k = keys(),
    m = g.map.mobs[0];
  g.r.reset(g.decks[1]);
  k.yaw = 1.22;
  k.down.add("shoot");
  for (let i = 0; i < 220 && m.hp > 0; i++) g.tick(k);
  expect(m.hp).toBe(0);
  expect(g.s.shards).toBe(1);
  g.fight.hit(m, 5);
  expect(g.s.shards).toBe(1);
});
it("uses invulnerability, pulse cap and cooldown", () => {
  const g = new Game(blank()),
    k = keys();
  g.r.immune = 0;
  g.fight.damage(20, new V());
  g.fight.damage(20, new V());
  expect(g.r.hp).toBe(80);
  g.r.gain(1000);
  k.hit.add("power");
  g.tick(k);
  g.tick(k);
  expect(g.r.energy).toBe(75);
});
it("migrates and rejects invalid slots", () => {
  expect(decode("bad")).toBeUndefined();
  expect(decode('{"version":1}')).toEqual(blank());
  expect(decode('{"version":2,"region":8}')).toBeUndefined();
});
it("buys every upgrade once", () => {
  let s = blank();
  expect(buy(s, 0)).toBe(false);
  s.shards = 18;
  skills.forEach((_, i) => {
    expect(buy(s, i)).toBe(true);
    expect(buy(s, i)).toBe(false);
  });
  expect(s.shards).toBe(0);
});
it("saves a relay once and restores after a fall", () => {
  const s = blank(),
    g = new Game(s),
    k = keys();
  g.r.reset(g.decks[1]);
  k.hit.add("use");
  g.tick(k);
  expect(s.cp).toBe(1);
  g.r.p.y = -25;
  g.r.ground = undefined;
  for (let i = 0; i < 110; i++) g.tick(k);
  expect(g.r.ground).toBe(g.decks[1]);
  expect(new Game(s).objective[0]).toBe(3);
});
it("spends full charge on overdrive and expires an anchor", () => {
  const g = new Game(blank()),
    k = keys();
  g.s.ability = 2;
  k.hit.add("power");
  g.tick(k);
  k.hit.clear();
  expect(g.fight.anchor).toBeDefined();
  expect(g.r.energy).toBe(30);
  for (let i = 0; i < 740; i++) g.tick(k);
  expect(g.fight.anchor).toBeUndefined();
  g.r.energy = 100;
  g.s.ability = 3;
  k.hit.add("power");
  g.tick(k);
  expect(g.r.energy).toBe(0);
  expect(g.r.over).toBe(6);
});
it("stuns a nearby drone and loses sight beyond the aggro radius", () => {
  const g = new Game(blank()),
    k = keys(),
    m = g.map.mobs[0];
  g.r.reset(g.decks[1]);
  g.s.ability = 1;
  m.hp = 120;
  k.hit.add("power");
  g.tick(k);
  expect(m.phase).toBe("recover");
  g.r.reset(g.decks[4]);
  k.hit.clear();
  g.tick(k);
  expect(m.phase).toBe("idle");
});
