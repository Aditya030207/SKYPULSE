import { it, expect } from "vitest";
import { Journey, restore } from "../src/realm/journey";
import { keys, flat } from "../src/game/movement";
import { customs, residentsPerWard } from "../src/realm/customs";

it("keeps only the stationary guide on each launch deck", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  expect(g.people.length).toBe(9 * residentsPerWard);
  for (let id = 0; id < 9; id++) {
    g.travel(id);
    k.hit.add("use");
    g.tick(k);
    k.hit.clear();
    expect(g.notice).toContain(customs[id].resident);
    expect(g.notice).toContain(customs[id].beast);
    expect(g.active.filter((n) => n.p.y === g.district.gate.p.y)).toHaveLength(
      1,
    );
    expect(g.active.every((n) => n.p.y === 0 || n.stride === null)).toBe(true);
    expect(g.data.delivery).toBe(-1);
    for (let t = 0; t < 240; t++) g.tick(k);
    expect(g.r.hp).toBe(100);
  }
});
it("tracks local creatures, pays XP once and remembers cleared streets", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  for (let id = 0; id < 9; id++) {
    g.travel(id);
    expect(g.wildlife.length).toBe(customs[id].count);
    for (const e of g.wildlife) {
      g.track(k);
      expect(g.r.p.y).toBe(0);
      expect(
        e.p.clone().sub(g.r.p).setY(0).normalize().dot(flat(k.yaw)),
      ).toBeCloseTo(1);
      expect(g.r.physics.clearance(g.r.chest, e.p)).toBeCloseTo(
        e.p.distanceTo(g.r.chest),
      );
      for (let t = 0; t < 50; t++) g.tick(k);
      expect(e.phase).toBe("ready");
      const before = g.data.profile.xp;
      g.fight.hit(e, 1000);
      g.fight.hit(e, 1000);
      expect(g.data.profile.xp).toBe(before + 90);
    }
    expect(g.wildlife).toHaveLength(0);
  }
  expect(
    restore(JSON.stringify({ version: 1, ...g.data })).profile.defeated.length,
  ).toBe(15);
});
