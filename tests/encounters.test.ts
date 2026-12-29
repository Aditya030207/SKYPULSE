import { Box3 } from "three";
import { warning } from "../src/art/warnings";
import { it, expect, onTestFinished } from "vitest";
import { Combat, intent } from "../src/game/combat";
import { Enemy, type Kind } from "../src/game/levels";
import { blank } from "../src/game/progress";
import { Runner, V, keys, deck, dt } from "../src/game/movement";
import { Journey } from "../src/realm/journey";
import { customs } from "../src/realm/customs";
import { newProfile, recoveryBonus } from "../src/realm/loadout";
import { routes } from "../src/game/routes";

function arena(kind: Kind, height = 3) {
  const floor = deck(0, 0, 0, 64),
    r = new Runner([floor], []);
  r.reset(floor);
  r.immune = 0;
  const e = new Enemy("m0", kind, floor, 0, height, -12),
    k = keys();
  const fight = new Combat(r, { mobs: [e] }, blank(), () => {});
  function step() {
    r.time += dt;
    r.immune = Math.max(0, r.immune - dt);
    fight.tick(k);
  }
  return { r, e, fight, step };
}
it("gives all 20 courses a different tactical focus", () => {
  expect(new Set(routes.map((r) => r.focus)).size).toBe(20);
  expect(routes.every((r) => r.focus.trim())).toBe(true);
});
it("dives from above and climbs away instead of resetting altitude during a charge", ({
  onTestFinished,
}) => {
  const { r, e, step } = arena("Ravager", 7);
  onTestFinished(() => r.physics.dispose());
  let low = Infinity,
    previous = e.p.y;
  for (let i = 0; i < 240; i++) {
    step();
    if (e.phase === "charge") {
      low = Math.min(low, e.p.y);
      expect(Math.abs(e.p.y - previous)).toBeLessThanOrEqual(34 * dt + 0.001);
    }
    previous = e.p.y;
  }
  expect(low).toBeLessThan(2);
  expect(r.hp).toBe(84);
  expect(e.p.y).toBeGreaterThan(5);
});
it.each(["Drone", "Guardian", "Sentinel", "Warden", "Siphon", "Core"] as const)(
  "%s warns before it can hurt a stationary runner",
  (kind) => {
    const { r, e, step } = arena(kind);
    onTestFinished(() => r.physics.dispose());
    let warning = 0;
    for (let i = 0; i < 360 && r.hp === 100; i++) {
      step();
      if (e.phase === "alert") warning += dt;
    }
    expect(warning).toBeGreaterThan(0.32);
    expect(r.hp).toBeLessThan(100);
  },
);
it("pins a Warden blast to the warning after the runner leaves", ({
  onTestFinished,
}) => {
  const { r, e, fight, step } = arena("Warden");
  onTestFinished(() => r.physics.dispose());
  for (let i = 0; i < 100; i++) {
    step();
    if (e.phase === "alert" && e.clock < 0.14) break;
  }
  expect(e.phase).toBe("alert");
  const locked = e.mark.clone();
  r.p.x = 6;
  for (let i = 0; i < 22; i++) step();
  expect(fight.zones[0].p.distanceTo(locked)).toBeLessThan(0.01);
  for (let i = 0; i < 180; i++) step();
  expect(r.hp).toBe(100);
});
it("keeps district ranks fixed and increases counter damage on level-up", ({
  onTestFinished,
}) => {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  const drone = g.mobs[4][0],
    elite = g.mobs[6][0];
  expect(g.mobs.map((w) => w[0].level)).toEqual(customs.map((c) => c.level));
  expect(elite.hp).toBeGreaterThan(drone.hp);
  drone.hits = elite.hits = 2;
  expect(intent(drone, 10)).toBe("shot");
  expect(intent(elite, 10)).toBe("volley");
  const p = newProfile();
  expect(recoveryBonus(p)).toBe(35);
  const guard = g.mobs[4][5];
  const counter = () => {
    guard.phase = "recover";
    guard.hp = 105;
    g.fight.hit(guard, 40);
    return 105 - guard.hp;
  };
  expect(counter()).toBe(54);
  g.data.profile.xp = 1500;
  expect(counter()).toBe(66);
  expect(elite.level).toBe(14);
});
it("lets the player sidestep the gryphon on cue and protects only the opening part of a dash", ({
  onTestFinished,
}) => {
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  g.track(k);
  const e = g.wildlife[0];
  for (let i = 0; i < 270; i++) {
    g.tick(k);
    if (e.phase === "alert" && e.clock < 0.05) break;
  }
  expect(e.phase).toBe("alert");
  k.down.add("right");
  k.hit.add("dodge");
  g.tick(k);
  k.hit.clear();
  expect(g.r.immune).toBeGreaterThan(0.2);
  g.fight.damage(16, new V());
  expect(g.r.hp).toBe(100);
  for (let i = 0; i < 72; i++) g.tick(k);
  expect(g.r.hp).toBe(100);
  expect(g.r.immune).toBe(0);
  expect(g.r.dash).toBeGreaterThan(0);
});
it("faces each sweep arc towards the committed strike", () => {
  const cue = warning(),
    floor = deck(0, 0, 0),
    e = new Enemy("m0", "Guardian", floor, 0, 2, 0);
  e.phase = "alert";
  e.attack = "sweep";
  e.warning = 0.46;
  e.clock = 0.06;
  for (const direction of [
    new V(1, 0, 0),
    new V(0, 0, 1),
    new V(-1, 0, -1).normalize(),
  ]) {
    e.mark.copy(e.p).addScaledVector(direction, 3);
    cue.update(e);
    const arc = cue.root.children.find((o) => o.visible)!;
    const mid = new V(0, 1, 0).applyQuaternion(arc.quaternion);
    expect(mid.dot(direction)).toBeCloseTo(1);
  }
});
it("stops a charge and a blast at a solid wall", ({ onTestFinished }) => {
  const floor = deck(0, 0, 0),
    wall = new Box3(new V(-5, -0.1, -1.15), new V(5, 5, -1.1));
  const r = new Runner([floor], [wall]);
  onTestFinished(() => r.physics.dispose());
  r.reset(floor);
  r.immune = 0;
  const e = new Enemy("m0", "Ravager", floor, 0, 1.4, -2);
  const f = new Combat(r, { mobs: [e] }, blank(), () => {}),
    k = keys();
  e.phase = "charge";
  e.clock = 0.35;
  e.vel.set(0, 0, 34);
  f.zone(new V(0, 0, -2), 24, 4);
  for (let i = 0; i < 180; i++) f.tick(k);
  expect(r.hp).toBe(100);
  expect(e.p.z).toBeLessThan(-1.15);
  expect(f.zones.length).toBe(0);
});
