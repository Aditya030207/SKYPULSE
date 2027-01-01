import { it, expect, onTestFinished } from "vitest";
import { V, keys, deck, Runner, dt } from "../src/game/movement";
import { Enemy, type Kind } from "../src/game/levels";
import { customs } from "../src/realm/customs";
import {
  advanceBoss,
  bossRay,
  bossNear,
  chargeContact,
  muzzle,
} from "../src/game/bossContact";
import { intent, Combat } from "../src/game/combat";
import { blank } from "../src/game/progress";
import { Journey } from "../src/realm/journey";
import { Mantle } from "../src/realm/traversal";
import { REALISM_CONFIG as cfg } from "../src/realism";

const forward = new V(0, 0, -1);
const list = [
  "Drone",
  "Sentinel",
  "Ravager",
  "Warden",
  ...customs.map((c) => c.beast),
];
function spawn(name: string) {
  const city = customs.find((c) => c.beast === name);
  const kind = (city?.behavior ?? name) as Kind;
  const m = new Enemy(
    "m0",
    kind,
    deck(0, 0, 0, 36),
    0,
    kind === "Sentinel" ? 1.65 : 2,
    0,
  );
  m.species = city?.beast;
  const eye = new V(0, m.p.y, 10);
  advanceBoss(m, 0, eye);
  return { m, eye };
}
it.each(list)(
  "%s has a solid centre, clear air above, and a distinct cycle",
  (name) => {
    const { m, eye } = spawn(name);
    const cycle = cfg.minions.cycles[name];
    for (const [i, move] of cycle.entries()) {
      m.hits = i;
      expect(intent(m, 10)).toBe(move);
    }
    expect(Number.isFinite(bossRay(m, eye, forward, 15, eye))).toBe(true);
    expect(bossRay(m, eye.clone().setY(8), forward, 15, eye)).toBe(Infinity);
    expect(bossNear(m, m.p, 0.99)).toBeDefined();
  },
);
it("gives every species a different ranged sequence", () => {
  expect(new Set(list.map((n) => cfg.minions.cycles[n].join())).size).toBe(
    list.length,
  );
});
it("a Ravager lance connects once, a near miss beside its body is safe", () => {
  const { m, eye } = spawn("Ravager");
  m.p.y = 0.94;
  m.phase = "charge";
  m.attack = "dive";
  m.vel.z = 32;
  m.released = 0.2;
  advanceBoss(m, dt, eye);
  expect(chargeContact(m, new V(1.32, 0, 0.45))).toBeUndefined();
  expect(chargeContact(m, new V(0.2, 0, 2.28))).toBeDefined();
  m.sweepSpent = true;
  expect(chargeContact(m, new V(0.2, 0, 2.28))).toBeUndefined();
});
it("sends drone fire from alternating barrels and leaves the gap below a rotor open", () => {
  const { m, eye } = spawn("Drone");
  expect(bossRay(m, new V(1.03, 1.59, 7), forward, 12, eye)).toBe(Infinity);
  m.attack = "shot";
  m.mark.copy(eye);
  m.phase = "alert";
  m.warning = 0.36;
  m.clock = dt / 2;
  const r = new Runner([m.base]);
  onTestFinished(() => r.physics.dispose());
  r.reset(m.base);
  r.p.z = 10;
  const f = new Combat(r, { mobs: [m] }, blank(), () => {});
  f.tick(keys());
  const shot = f.bolts[0];
  expect(
    shot.p.clone().addScaledVector(shot.v, -dt).distanceTo(muzzle(m, 0)),
  ).toBeLessThan(0.001);
  const side = muzzle(m, 0).x;
  m.hits++;
  expect(side * muzzle(m, 0).x).toBeLessThan(0);
});
it("lets go on lateral input and kicks away even if forward was released", () => {
  const g = new Journey(),
    k = keys(),
    r = g.r;
  onTestFinished(() => r.physics.dispose());
  for (const kick of [true, false]) {
    g.travel(4, true);
    r.p.set(0, 0, 110);
    k.down.clear();
    k.hit.clear();
    k.down.add("right");
    for (let i = 0; i < 225; i++) g.tick(k);
    expect(r.wall).toBeGreaterThan(0);
    k.down.clear();
    if (kick) k.hit.add("jump");
    else k.down.add("forward");
    g.tick(k);
    k.hit.clear();
    expect(r.wall).toBe(0);
    if (kick) {
      expect(r.v.x).toBeLessThan(-8);
      k.down.add("right");
      for (let j = 0; j < 30; j++) {
        g.tick(k);
        expect(r.wall).toBe(0);
      }
    }
  }
});
it("rejects a mantle when a single shoulder would hit the overhang", () => {
  const floor = deck(0, 0, 0),
    roof = deck(0, 1.4, -4, 3, 2),
    side = deck(0.35, 2.4, -2.6, 0.12, 0.44);
  side.thickness = 0.38;
  const r = new Runner([floor, roof, side]);
  onTestFinished(() => r.physics.dispose());
  r.reset(floor);
  r.p.z = -1.62;
  expect(new Mantle().begin(r, roof, new V(0, 0, 1))).toBe(false);
});
it("drops away under the palace terrace instead of repeatedly climbing into it", () => {
  const g = new Journey(),
    r = g.r,
    k = keys();
  onTestFinished(() => r.physics.dispose());
  g.travel(4, true);
  g.fight.map.mobs = [];
  r.p.set(8, 31, 1.38);
  r.ground = undefined;
  k.down.add("forward");
  let bumps = 0;
  for (let i = 0; i < 280; i++) {
    g.tick(k);
    if (r.physics.ceiling) bumps++;
  }
  expect(bumps).toBeGreaterThan(0);
  expect(r.p.y).toBeLessThan(15);
  expect(r.wall).toBe(0);
  k.down.clear();
  k.down.add("back");
  for (let t = 0; t < 50; t++) g.tick(k);
  expect(r.p.z).toBeGreaterThan(3);
});
it.each(list)(
  "%s commits each ranged pattern and lets a runner clear the locked lane",
  (name) => {
    const r = new Runner([deck(0, 0, 0, 40)]);
    onTestFinished(() => r.physics.dispose());
    for (const [index, attack] of cfg.minions.cycles[name].entries()) {
      for (const evade of [false, true]) {
        const { m } = spawn(name);
        if (["Copper scarab", "Briar stag", "Cinder hound"].includes(name))
          m.p.y = m.start.y = 1.2;
        m.hits = index;
        m.cool = 0;
        r.reset(m.base);
        r.p.z = 10;
        r.hp = 100;
        r.immune = 0;
        const f = new Combat(r, { mobs: [m] }, blank(), () => {}),
          k = keys();
        let committed = false;
        for (let i = 0; i < 260; i++) {
          if (m.phase === "alert" && m.clock < 0.06) committed = true;
          if (evade && committed && r.p.x < 8) r.p.x += dt * 20;
          r.time += dt;
          f.tick(k);
          if (m.hits === index + 1) m.cool = 5;
        }
        expect(m.attack).toBe(attack);
        expect(committed).toBe(true);
        expect(r.hp < 100, attack + " evade=" + evade).toBe(!evade);
      }
    }
  },
);
