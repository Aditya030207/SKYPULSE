import { courts, keepers, stage, signature, tempest } from "../src/game/bosses";
import { volley } from "../src/game/combat";
import { it, expect, onTestFinished } from "vitest";
import { Combat, waveRadius, waveETA, intent } from "../src/game/combat";
import { keys, Runner, deck, dt, V } from "../src/game/movement";
import { Game } from "../src/game/game";
import { blank } from "../src/game/progress";
import { Enemy } from "../src/game/levels";
import { attackPose, lensScale } from "../src/art/attackPose";

function plaza() {
  const base = deck(0, 0, 0, 24);
  const r = new Runner([base], []);
  onTestFinished(() => r.physics.dispose());
  r.reset(base);
  r.immune = 0;
  const guard = new Enemy("m0", "Guardian", base, 0, 2, -3);
  const f = new Combat(r, { mobs: [guard] }, blank(), () => {});
  const k = keys();
  function tick(n = 1) {
    for (let i = 0; i < n; i++) {
      r.time += dt;
      r.immune = Math.max(0, r.immune - dt);
      f.tick(k);
    }
  }
  return { f, r, guard, tick };
}
function crown() {
  const g = new Game({
    ...blank(),
    reach: 3,
    region: 3,
    cp: 4,
    flags: ["m0", "m1", "pursuit"],
  });
  onTestFinished(() => g.r.physics.dispose());
  const k = keys();
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) g.tick(k);
  };
  step();
  const [, , left, right, core] = g.map.mobs;
  return { g, step, left, right, core };
}
it("holds melee spacing without cancelling a strafe or an aerial pass", () => {
  const { r, guard, tick } = plaza();
  r.p.z = -2.92;
  r.v.set(6, 0, -10);
  tick();
  expect(r.p.z - guard.p.z).toBeCloseTo(guard.radius + 0.85);
  expect(r.v.toArray()).toEqual([6, 0, 0]);
  r.p.set(0, 4, -3);
  tick();
  expect(r.p.z).toBe(-3);
});
it("keeps the same lead fist from wind-up through the damaging frame and settles after contact", () => {
  const { r, guard, tick } = plaza();
  guard.cool = 0;
  tick(36);
  const wind = attackPose(guard);
  expect(wind.wind).toBeGreaterThan(0.85);
  expect(wind.trail).toBe(0);
  expect(r.hp).toBe(100);
  for (let i = 0; i < 50 && !guard.hits; i++) tick();
  const hit = attackPose(guard);
  expect(r.hp).toBe(82);
  expect(hit.side).toBe(wind.side);
  expect(hit.trail).toBeGreaterThan(0.9);
  expect(hit.reach).toBeGreaterThan(0.8);
  tick(11);
  expect(attackPose(guard).reach).toBeGreaterThan(0.68);
  tick(30);
  expect(attackPose(guard).reach).toBe(0);
  tick(190);
  expect(attackPose(guard).side).toBe(-wind.side);
});
it("interrupts an attack on armor break, then allows a new ground slam", () => {
  const { guard, f, tick, r } = plaza();
  guard.hits = 1;
  guard.cool = 0;
  tick(20);
  expect(guard.attack).toBe("sweep");
  f.hit(guard, 220);
  expect(guard.enraged).toBe(true);
  expect(attackPose(guard).stagger).toBe(1);
  expect(intent(guard, 3)).toBe("slam");
  tick(96);
  expect(r.hp).toBe(100);
  expect(guard.attack).toBe("slam");
  tick(104);
  expect(f.zones[0].wave).toBe(true);
  tick(41);
  expect(r.hp).toBe(82);
});
it.each([0, 1.2])(
  "uses the expanding edge at a player height of %s metres exactly once",
  (height) => {
    const { guard, f, tick, r } = plaza();
    guard.active = false;
    const origin = new V(0, 0, -9);
    f.wave(origin, 18, 38, 0.4);
    const wave = f.zones[0];
    r.p.y = height;
    const eta = waveETA(wave, r.p);
    tick(Math.floor(eta / dt));
    expect(waveRadius(wave)).toBeCloseTo(8.39, 0);
    expect(r.hp).toBe(100);
    tick(1);
    expect(wave.struck).toBe(true);
    expect(r.hp).toBe(height ? 100 : 82);
    r.p.y = 0;
    tick(125);
    r.p.z = waveRadius(wave) - 9;
    tick();
    expect(r.hp).toBe(height ? 100 : 82);
  },
);
it("preserves lightning for the afterglow without keeping an active hitbox", () => {
  const { guard, f, tick, r } = plaza();
  guard.active = false;
  f.zone(r.p);
  tick(176);
  expect(f.zones).toHaveLength(0);
  expect(f.impacts).toHaveLength(1);
  r.immune = 0;
  tick(46);
  expect(f.impacts).toHaveLength(0);
  expect(r.hp).toBe(80);
});
it("lets a disabled machine collapse while immediately releasing target lock and loot", () => {
  const { guard, f, tick } = plaza();
  f.focus = guard;
  f.hit(guard, 500, true);
  f.followTarget(keys(), false);
  expect(f.enemies).toHaveLength(0);
  expect(f.focus).toBeUndefined();
  expect(attackPose(guard).scale).toBe(1);
  tick(71);
  expect(attackPose(guard).down).toBeGreaterThan(0.5);
  tick(75);
  expect(guard.falling).toBe(0);
  expect(attackPose(guard).scale).toBe(0);
});
it.each(["Drone", "Ravager", "Warden"] as const)(
  "gives the %s a distinct attack and recovery pose",
  (kind) => {
    const e = new Enemy("m1", kind, deck(0, 0, 0), 0, 3, -8);
    e.phase = "alert";
    e.attack = intent(e, 10);
    e.warning = 0.48;
    e.clock = 0.15;
    expect(attackPose(e).wind).toBe(1);
    e.phase = kind === "Ravager" ? "charge" : "recover";
    e.released = 0.08;
    const p = attackPose(e);
    expect(kind === "Ravager" ? p.dive : p.kick).toBeGreaterThan(0.9);
    expect(lensScale(e, e.p, new V())).toBe(0);
    expect(lensScale(e, new V(0, 1, 4), new V())).toBe(1);
    e.phase = "ready";
    e.released = 0.6;
    expect(attackPose(e).reach).toBe(0);
  },
);
it("stages the two turbines on separate beats and alternates the opening attacks", () => {
  const { left, right, step } = crown();
  step(85);
  expect(left.phase).toBe("alert");
  expect(left.attack).toBe("shot");
  expect(right.phase).not.toBe("alert");
  step(115);
  expect(right.phase).toBe("alert");
  expect(right.attack).toBe("blast");
  expect(left.phase).not.toBe("alert");
});
it("transfers lock, protects the core during the iris animation and clears the arena on defeat", () => {
  const { g, step, left, right, core } = crown();
  const f = g.fight;
  f.focus = left;
  f.hit(left, 1000, true);
  step();
  expect(f.focus).toBe(right);
  f.hit(right, 1000, true);
  step(50);
  expect(f.focus).toBe(core);
  expect(g.opening).toBeGreaterThan(0);
  f.hit(core, 1000, true);
  expect(core.hp).toBe(core.max);
  expect(core.hits).toBe(0);
  step(62);
  expect(g.opening).toBe(0);
  expect(f.zones.some((z) => z.wave)).toBe(true);
  f.hit(core, 1000, true);
  step();
  expect(g.phase).toBe(3);
  expect(g.defeatAge).toBeCloseTo(dt);
  expect(f.zones.length + f.bolts.length + f.impacts.length).toBe(0);
  expect(f.focus).toBeUndefined();
  step(360);
  expect(g.defeatAge).toBeGreaterThan(2.8);
});
it("keeps the heavy Guardian in counter range after a blade finisher", () => {
  const { guard, r, f, tick } = plaza();
  guard.p.z = -5.74;
  f.hit(guard, 46, true);
  tick(60);
  expect(guard.p.z).toBeLessThan(-5.74);
  const hp = guard.hp;
  const k = keys();
  k.hit.add("blade");
  f.tick(k);
  expect(guard.hp).toBeLessThan(hp);
  expect(r.hp).toBe(100);
});
it("brakes a locked sidestep on a narrow deck and preserves the full air dash", () => {
  const b = deck(0, 0, 0, 10),
    r = new Runner([b], []);
  onTestFinished(() => r.physics.dispose());
  for (const [tracking, air] of [
    [true, false],
    [true, true],
    [false, false],
  ]) {
    const k = keys();
    r.reset(b);
    if (air) {
      r.ground = undefined;
      r.p.y = 4;
    }
    k.down.add("right");
    k.hit.add("dodge");
    r.tick(k, [], false, tracking);
    k.hit.clear();
    expect(r.v.x).toBeCloseTo(tracking && !air ? 18 : 28, 0);
    if (!tracking || air) continue;
    for (let i = 0; i < 88; i++) {
      if (i === 30) k.down.clear();
      r.tick(k, [], false, tracking);
    }
    expect(r.ground).toBe(b);
    expect(r.p.x).toBeGreaterThan(4);
    expect(r.p.x).toBeLessThan(6.9);
  }
});

it("gives all fourteen Guardians distinct lanes and committed phases", () => {
  const { guard, r } = plaza();
  const patterns = new Set();
  for (const style of [...courts, ...keepers]) {
    guard.style = style;
    guard.hp = guard.max;
    expect(stage(guard)).toBe(1);
    guard.hp = guard.max / 2;
    expect(stage(guard)).toBe(2);
    const marks = signature(guard, r.p);
    patterns.add(JSON.stringify(marks.map((z) => [z.p.toArray(), z.t])));
    guard.hp = guard.max / 5;
    expect(stage(guard)).toBe(3);
    expect(signature(guard, r.p)[0].damage).toBeGreaterThan(marks[0].damage);
  }
  expect(patterns.size).toBe(14);
});

it("commits the lane before a dodge and clears pending hazards when a Guardian falls", () => {
  const { f, r, guard, tick } = plaza();
  guard.style = courts[4];
  f.hit(guard, 225);
  expect(f.zones.length).toBe(5);
  const mark = f.zones[0].p.clone();
  r.p.x += 8;
  tick(3);
  expect(f.zones[0].p.equals(mark)).toBe(true);
  f.hit(guard, 999);
  tick();
  expect(f.zones.length).toBe(0);
});
it("drains Pulse only if an eclipse actually connects", () => {
  for (const immune of [true, false]) {
    const { f, r, guard, tick } = plaza();
    guard.style = courts[1];
    guard.hp = 100;
    guard.cool = 10;
    r.immune = immune ? 5 : 0;
    const energy = r.energy;
    f.special(guard);
    tick(284);
    expect(r.energy < energy).toBe(!immune);
    expect(r.hp < 100).toBe(!immune);
  }
});
it("fires the predicted five lanes and no more in the final storm", () => {
  const { guard, f } = plaza();
  guard.kind = "Core";
  guard.style = tempest;
  expect(volley(guard)).toHaveLength(3);
  guard.hp = guard.max * 0.32;
  guard.phase = "alert";
  guard.attack = "volley";
  guard.clock = dt / 2;
  guard.mark.copy(f.r.chest);
  f.ai(guard);
  expect(f.bolts).toHaveLength(5);
  expect(f.bolts.map((b) => Math.atan2(b.v.x, b.v.z))).toEqual(
    volley(guard).map((v) => expect.closeTo(v, 5)),
  );
});
it("gives winged armor lateral recoil and antlered armor a delayed second slam", () => {
  for (const i of [0, 3]) {
    const { guard, f, r } = plaza();
    guard.style = courts[i];
    guard.hp = 100;
    guard.phase = "alert";
    guard.clock = dt / 2;
    guard.attack = i ? "slam" : "shot";
    guard.mark.copy(r.chest);
    f.ai(guard);
    if (!i) expect(Math.abs(guard.vel.x)).toBeGreaterThan(0);
    else {
      expect(f.zones).toHaveLength(2);
      expect(f.zones[1].t).toBeGreaterThan(0.85);
    }
  }
});

it("reserves Storm Eye for the final core and allows escape from its center", () => {
  const { guard, r, f, tick } = plaza();
  guard.kind = "Core";
  guard.style = tempest;
  guard.phase = "alert";
  guard.attack = "blast";
  guard.mark.copy(r.p);
  f.ai(guard);
  expect(f.zones).toHaveLength(1);
  expect(f.zones[0].owner).toBeUndefined();
  f.clearAttacks();
  guard.cool = 10;
  f.hit(guard, guard.max * 0.7, true);
  expect(f.zones).toHaveLength(5);
  const center = f.zones.find((z) => z.p.equals(r.p));
  expect(center?.t).toBe(Math.min(...f.zones.map((z) => z.t)));
  r.p.add(new V(6, 0, 6));
  tick(270);
  expect(r.hp).toBe(100);
});
