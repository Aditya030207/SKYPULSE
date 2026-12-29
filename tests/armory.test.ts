import { it, expect } from "vitest";
import { Journey, restore } from "../src/realm/journey";
import {
  newProfile,
  decodeProfile,
  spendPoint,
  level,
  available,
  equip,
  physical,
  light,
  health,
  weapons,
  wings,
} from "../src/realm/loadout";
import { keys, V } from "../src/game/movement";
it("shares unlocks between runners, enforces requirements and prevents point debt", () => {
  const p = newProfile();
  expect(equip(p, "skin", 1)).toBe(false);
  expect(spendPoint(p, 2)).toBe(false);
  p.xp = 100;
  expect(level(p)).toBe(2);
  for (const key of ["skin", "weapon", "wing"] as const)
    expect(equip(p, key, 1)).toBe(true);
  expect(spendPoint(p, 3)).toBe(true);
  expect(physical(40, p)).toBeCloseTo(46);
  expect(light(40, p)).toEqual(40);
  expect(spendPoint(p, 4)).toBe(true);
  expect(light(40, p)).toBeCloseTo(46);
  expect(available(p)).toBe(0);
  expect(spendPoint(p, 1)).toBe(false);
  for (const hero of [0, 1]) {
    const saved = restore(JSON.stringify({ version: 1, hero, profile: p }));
    expect(saved.profile).toEqual(p);
    expect(saved.hero).toBe(hero);
  }
});
it("rejects overallocated points and locked gear on load", () => {
  const p = decodeProfile({
    xp: 100,
    stats: [2, 1, 0, 0, 0, 0],
    weapon: 3,
    skin: -1,
    wing: 11,
  });
  expect(p.stats).toEqual([0, 0, 0, 0, 0, 0]);
  expect(p.weapon + p.skin + p.wing).toBe(0);
  expect(level({ ...p, xp: 1e6 })).toBe(16);
});
it("applies defense, strength, vitality and distinct light weapon patterns", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys(),
    p = g.data.profile;
  onTestFinished(() => g.r.physics.dispose());
  p.xp = 1200;
  for (const i of [0, 1, 2, 4]) spendPoint(p, i);
  expect(health(p)).toBe(120);
  expect(physical(29, p)).toBe(33);
  g.r.immune = 0;
  g.fight.damage(50, new V());
  expect(g.r.hp).toBe(53);
  for (let i = 0; i < 4; i++) {
    expect(equip(p, "weapon", i)).toBe(true);
    g.fight.bolts = [];
    g.fight.shot = 0;
    k.hit.add("shoot");
    g.fight.tick(k);
    expect(g.fight.bolts).toHaveLength(i === 1 ? 3 : 1);
    expect(g.fight.bolts[0].damage).toBeCloseTo(weapons[i].damage * 1.15);
    expect(g.fight.bolts[0].v.length()).toBeCloseTo(weapons[i].speed);
  }
});
it("glider tiers change speed and sink rate while held in flight", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.data.profile.xp = 1000;
  k.down.add("jump");
  k.down.add("forward");
  for (let i = 0; i < 4; i++) {
    g.travel(4);
    expect(equip(g.data.profile, "wing", i)).toBe(true);
    g.r.ground = undefined;
    g.r.p.y = 210;
    g.r.v.y = -6;
    for (let n = 0; n < 180; n++) g.tick(k);
    expect(g.r.glide).toBe(true);
    expect(g.r.speed).toBeCloseTo(wings[i].speed, 0);
  }
});
it("tracks the mouse yaw when idle and keeps a defeated machine cleared", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  k.yaw = 0.84;
  g.tick(k);
  expect(g.r.facing).toBeCloseTo(0.84);
  const npc = g.fight.enemies[0];
  g.fight.hit(npc, 500);
  g.fight.hit(npc, 500);
  expect(g.data.profile.xp).toBe(60);
  g.travel(1);
  g.travel(4);
  expect(g.fight.enemies).not.toContain(npc);
  expect(g.data.profile.xp).toBe(100);
});
