import { Box3 } from "three";
import { expect, it, onTestFinished } from "vitest";
import { Enemy } from "../src/game/levels";
import { deck, V, dt, Runner, keys } from "../src/game/movement";
import {
  advanceBoss,
  bossNear,
  bossRay,
  sweepContact,
} from "../src/game/bossContact";
import { courts, keepers } from "../src/game/bosses";
import { Combat } from "../src/game/combat";
import { blank } from "../src/game/progress";
import { REALISM_CONFIG } from "../src/realism";

function setup() {
  const floor = deck(0, 0, 0, 28);
  const m = new Enemy("m0", "Guardian", floor, 0, 1.9, 0);
  m.style = courts[0];
  const eye = new V(0, 1.9, 7);
  advanceBoss(m, 0, eye);
  return { floor, m, eye };
}
const forward = new V(0, 0, -1);
it("allows a bolt through air under the manta and catches its projected harpoon", () => {
  const { m, eye } = setup();
  expect(bossRay(m, new V(0, 0.58, 7), forward, 12, eye)).toBe(Infinity);
  const tip = new V(0.93, 1.62, 2.15);
  expect(bossNear(m, tip, 0.1, true)).toBeDefined();
  expect(bossRay(m, new V(0.93, 1.62, 7), forward, 5.1, eye)).toBeLessThan(5.1);
  expect(bossRay(m, eye, forward, 3, eye)).toBe(Infinity);
});
it("confirms each actual body has shootable geometry, independent of the rendering clock", () => {
  for (const style of [...courts, ...keepers]) {
    const { m, eye } = setup();
    m.style = style;
    advanceBoss(m, 0.2, eye);
    const d = bossRay(m, eye, forward, 12, eye);
    expect(Number.isFinite(d), style.name).toBe(true);
    expect(bossRay(m, eye, forward, 12, eye)).toBeCloseTo(d);
    expect(bossRay(m, eye.clone().setY(8), forward, 12, eye)).toBe(Infinity);
  }
});
it("stops at the first actual surface for a shot crossing a complete boss in one tick", () => {
  const { m, floor, eye } = setup();
  const r = new Runner([floor], []);
  onTestFinished(() => r.physics.dispose());
  r.reset(floor);
  r.p.z = 7;
  const f = new Combat(r, { mobs: [m] }, blank(), () => {});
  f.fire(eye.clone(), forward.clone(), 20, false);
  f.bolts[0].v.setLength(14 / dt);
  f.tick(keys());
  expect(m.hp).toBeLessThan(m.max);
  expect(f.sparks[0].p.z).toBeGreaterThan(1);
  expect(f.bolts).toHaveLength(0);
});
it("tests the face and depth of each Leviathan weak point", () => {
  const { m, eye } = setup();
  m.style = undefined;
  for (const [kind, radius] of [
    ["Core", 2.06],
    ["Siphon", 2.18],
  ] as const) {
    m.kind = kind;
    expect(bossRay(m, eye, forward, 4, eye)).toBe(Infinity);
    expect(
      bossRay(m, eye.clone().setX(radius - 0.02), forward, 8, eye),
    ).toBeLessThan(8);
    expect(bossRay(m, eye.clone().setX(radius + 0.02), forward, 8, eye)).toBe(
      Infinity,
    );
    expect(
      bossRay(m, eye.clone().setX(radius + 0.02), new V(-1, 0, 0), 8, eye),
    ).toBe(Infinity);
  }
});
it("leaves the rear, the outside edge and high jumps safe throughout all 14 sweeps", () => {
  for (const style of [...courts, ...keepers]) {
    const { m, eye } = setup();
    m.style = style;
    m.attack = "sweep";
    m.phase = "recover";
    m.mark.copy(eye);
    m.hits = 1;
    const radius = m.contactProfile![1];
    let connected = false;
    for (let i = 0; i < 18; i++) {
      m.released = i * dt;
      advanceBoss(m, i * dt, eye);
      for (const p of [
        new V(0, 0, -2),
        new V(0, 0, radius + 0.01),
        new V(0, 5, 2),
      ])
        expect(sweepContact(m, p)).toBeUndefined();
      const hit = sweepContact(m, new V(0, 0, radius - 0.1));
      if (i * dt > REALISM_CONFIG.bosses.contact.active)
        expect(hit).toBeUndefined();
      if (hit) connected = true;
    }
    expect(connected, style.name).toBe(true);
  }
});
it.each([true, false])(
  "resolves blade, bolt and committed sweep with cover=%s",
  (cover) => {
    const { floor, m } = setup();
    const wall = new Box3(new V(-5, 0, 2.7), new V(5, 4, 2.9));
    const r = new Runner([floor], cover ? [wall] : []);
    onTestFinished(() => r.physics.dispose());
    r.reset(floor);
    r.immune = 0;
    r.p.z = 3.2;
    const f = new Combat(r, { mobs: [m] }, blank(), () => {});
    const k = keys();
    k.hit.add("blade");
    f.tick(k);
    k.hit.clear();
    expect(m.hp < m.max).toBe(!cover);
    const hp = m.hp;
    f.fire(new V(0, 1.9, 3.2), forward.clone(), 20, false);
    f.bolts[0].v.setLength(9 / dt);
    f.tick(k);
    expect(m.hp < hp).toBe(!cover);
    m.stagger = 0;
    m.phase = "recover";
    m.attack = "sweep";
    m.mark.copy(r.chest);
    m.clock = 1;
    m.released = 0;
    m.sweepSpent = false;
    for (let i = 0; i < 17; i++) f.tick(k);
    expect(r.hp < 100).toBe(!cover);
  },
);
