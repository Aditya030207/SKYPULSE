import { it, expect, onTestFinished } from "vitest";
import { Combat } from "../src/game/combat";
import { Enemy } from "../src/game/levels";
import { deck, dt, keys, Runner, V } from "../src/game/movement";
import { blank } from "../src/game/progress";
import { crowd } from "../src/realm/kingdom";
import { footstep, thighLength, shinLength } from "../src/realm/gait";
import {
  ActorTravel,
  contact,
  impulse,
  recoil,
  swingChannels,
} from "../src/art/actorMotion";
import { attackPose, passVisibility } from "../src/art/attackPose";
import { REALISM_CONFIG } from "../src/realism";
const { crowd: C, impact: I, travel: T } = REALISM_CONFIG.actors;
function setup() {
  const base = deck(0, 0, 0, 28);
  const r = new Runner([base], []);
  onTestFinished(() => r.physics.dispose());
  r.reset(base);
  const m = new Enemy("m1", "Guardian", base, 0, 2, -4);
  const f = new Combat(r, { mobs: [m] }, blank(), () => {});
  return { r, m, f };
}
it("retains a planted sole and connected knee when a walker ducks or stops", () => {
  for (let i = 0; i < 110; i++) {
    const a = footstep(i / 100, -1, 1, 0.7, 0.97),
      b = footstep(i / 100, 1, 1, 0.7, 0.97);
    expect(a.hip).toBeCloseTo(b.hip);
    expect(Math.min(a.lift, b.lift)).toBeCloseTo(0);
    for (const f of [a, b])
      expect(
        f.hip -
          thighLength * Math.cos(f.thigh) -
          shinLength * Math.cos(f.thigh + f.bend),
      ).toBeCloseTo(0.075 + f.lift, 6);
  }
  expect(footstep(0.02, -1).elbow).not.toBeCloseTo(footstep(0.45, -1).elbow);
});
it("residents turn on the short arc, brace at nearby blows, then relax after a kill", () => {
  const { m, f } = setup(),
    n = crowd()[0],
    pose = n.motion;
  n.rotation = Math.PI - 0.1;
  n.p.copy(m.p);
  pose.update(n, 0, f);
  n.rotation = -Math.PI + 0.1;
  m.phase = "charge";
  pose.update(n, dt, f);
  expect(pose.yaw).toBeGreaterThan(Math.PI - 0.1);
  expect(pose.yaw).toBeLessThanOrEqual(Math.PI - 0.1 + C.turnRate * dt);
  for (let i = 2; i < 30; i++) pose.update(n, i * dt, f);
  expect(pose.brace).toBeGreaterThan(0.8);
  m.hp = 0;
  m.released = 0;
  const location = n.p.clone();
  for (let i = 30; i < 240; i++) pose.update(n, i * dt, f);
  expect(pose.brace).toBeLessThan(0.001);
  expect(n.p.equals(location)).toBe(true);
  f.slash = 0.2;
  n.p.copy(f.r.p);
  pose.update(n, 240 * dt, f);
  expect(pose.brace).toBeGreaterThan(0.05);
});
it("keeps remote pedestrians calm and freezes their pose under a paused clock", () => {
  const { m, f } = setup(),
    n = crowd()[0];
  n.p.z = 32;
  m.phase = "charge";
  n.motion.update(n, 2, f);
  expect(n.motion.brace).toBe(0);
  n.p.copy(m.p);
  n.rotation = Math.PI;
  n.motion.update(n, 2, f);
  expect(n.motion.brace).toBe(0);
  expect(n.motion.yaw).toBe(0);
});
it("measures the same local stride at 30, 60 and 120 Hz and ignores a moving support", () => {
  const samples = [30, 60, 120].map((hz) => {
    const a = new ActorTravel(),
      m = new Enemy("m2", "Sentinel", deck(0, 0, 0), 0, 1.7, 0);
    for (let i = 0; i <= hz; i++) {
      m.p.set((i / hz) * 5, 1.7, 0);
      m.base.p.x = (i / hz) * 2;
      a.sample(m, i / hz, 0);
    }
    const result = [a.distance, a.speed, a.bank];
    m.base.p.x += 1;
    m.p.x += 1;
    a.sample(m, 1 + dt, 0);
    expect(a.distance).toBeCloseTo(3);
    m.id = "m14";
    m.p.x = 600;
    a.sample(m, 1 + 2 * dt, 0);
    expect(a.distance).toBe(0);
    expect(a.speed).toBe(0);
    return result;
  });
  for (const row of samples)
    for (const [i, v] of row.entries()) expect(v).toBeCloseTo(samples[0][i], 6);
});
it("alternates support between diagonals or tripods without slipping", () => {
  for (const duration of [T.heavyCycle, T.beastCycle]) {
    for (let i = 0; i < 100; i++) {
      const d = (i * duration) / 100;
      const a = contact(d, duration, 0),
        b = contact(d, duration, 0.5);
      expect(Math.min(a.lift, b.lift)).toBeCloseTo(0);
      if (i < 50) expect(a.offset + d).toBeCloseTo(duration / 4);
      else expect(b.offset + d).toBeCloseTo(duration * 0.75);
    }
  }
});
it("leads a sweep with the shoulders and follows with the gauntlet", () => {
  const cut = swingChannels(-0.039);
  expect(cut.shoulders).toBeGreaterThan(cut.hand);
  expect(swingChannels(0).hand).toBeGreaterThan(0.5);
  expect(swingChannels(Infinity)).toEqual({ hips: 1, shoulders: 1, hand: 1 });
});
it("stagger carries the interrupted pose into recoil but cancels the damage trail immediately", () => {
  const { f, m, r } = setup();
  m.phase = "alert";
  m.attack = "sweep";
  m.warning = 0.46;
  m.clock = 0.043;
  const before = attackPose(m);
  expect(before.trail).toBeGreaterThan(0);
  f.hit(m, 21, true);
  const hit = attackPose(m);
  expect(hit.side).toBe(before.side);
  expect(hit.wind).toBeCloseTo(before.wind);
  expect(hit.trail).toBe(0);
  expect(hit.charge).toBe(0);
  expect(hit.flinch).toBeGreaterThan(0);
  for (let i = 0; i < 21; i++) {
    r.time += dt;
    f.tick(keys());
  }
  expect(attackPose(m).slump).toBe(1);
  expect(attackPose(m).wind).toBe(0);
  expect(r.hp).toBe(100);
});
it("uses actual bolt travel even when the shooter has crossed to the other side", () => {
  const { m, f, r } = setup();
  r.p.x = 5;
  const incoming = new V(4, 0, 0);
  f.fire(m.p.clone().add(new V(-1, 0, 0)), incoming, 12, false);
  f.tick(keys());
  expect(recoil(m, 0).side).toBeGreaterThan(0);
  expect(recoil(m, Math.PI).side).toBeLessThan(0);
  expect(impulse(I.recoil)).toBeLessThan(0);
  expect(impulse(I.settle)).toBe(0);
});
it("leaves shielded targets still and lets heavier hits displace the rig further", () => {
  const { f, m } = setup();
  m.shield = 0.9;
  f.hit(m, 98, true);
  expect(attackPose(m).flinch).toBe(0);
  m.shield = 0;
  f.hit(m, 15);
  const light = attackPose(m).flinch;
  f.hit(m, 15, true);
  expect(attackPose(m).flinch).toBeGreaterThan(light);
});
it("preserves the approach but clears the camera when the head of a pouncing beast passes", () => {
  const m = new Enemy("m4", "Ravager", deck(0, 0, 0), 0, 1.2, -3);
  const eye = new V(0, 1.2, 5),
    chest = new V(0, 1.2, 0);
  m.phase = "charge";
  m.vel.z = 34;
  expect(passVisibility(m, eye, chest)).toBe(1);
  m.p.z = -0.1;
  expect(passVisibility(m, eye, chest)).toBeLessThan(0.25);
  m.p.z = 1.8;
  expect(passVisibility(m, eye, chest)).toBe(0);
  m.p.x = 6;
  expect(passVisibility(m, eye, chest)).toBe(1);
});
it("directs the shorter ranged collapse toward the incoming bolt's travel", async () => {
  const { Fall } = await import("../src/realm/fall");
  const a = new Fall(new V(1, 0, 0)),
    b = new Fall(new V(-1, 0, 0)),
    c = new Fall();
  for (const f of [a, b, c]) f.advance(0.3);
  expect(a.p[0].x).toBeGreaterThan(0);
  expect(b.p[0].x).toBeLessThan(0);
  expect(Math.abs(a.p[0].x)).toBeLessThan(Math.abs(c.p[0].z));
});

it("keeps the pose on a lethal windup hit without leaving a live sweep", () => {
  const { m, f } = setup();
  m.phase = "alert";
  m.attack = "sweep";
  m.clock = 0.06;
  m.warning = 0.46;
  const before = attackPose(m);
  f.hit(m, 999);
  const last = attackPose(m);
  expect(last.swing).toBeGreaterThan(0);
  expect(last.wind).toBeCloseTo(before.wind);
  expect(last.side).toBe(before.side);
  expect(last.trail).toBe(0);
  for (let i = 0; i < 30; i++) f.tick(keys());
  expect(attackPose(m).swing).toBe(0);
  expect(attackPose(m).down).toBeGreaterThan(0);
});

it("catches mid-step grazes but leaves near misses and invulnerable dodges clean", () => {
  const { r, f } = setup();
  const shoot = (x: number) => {
    f.fire(r.chest.add(new V(x, 0, -0.1)), new V(0, 0, 1), 10, true);
    f.tick(keys());
  };
  shoot(0);
  expect(f.hurt).toBe(0);
  r.immune = 0;
  shoot(I.shotRadius + 0.001);
  expect(r.hp).toBe(100);
  shoot(I.shotRadius - 0.001);
  expect(r.hp).toBe(90);
  expect(f.contactPoint.distanceTo(r.chest)).toBeCloseTo(I.contactOffset);
  expect(f.hurt).toBe(I.hurtTime);
});

it("respects the committed sweep edge even a few degrees behind the Guardian", () => {
  for (const z of [-0.08, 0.08]) {
    const { m, r, f } = setup();
    r.immune = 0;
    r.p
      .copy(m.p)
      .setY(0)
      .add(new V(3, 0, z));
    m.attack = "sweep";
    m.phase = "alert";
    m.clock = dt / 2;
    m.mark.copy(m.p).add(new V(0, 0, 4));
    f.tick(keys());
    expect(m.hits).toBe(1);
    expect(r.hp < 100).toBe(z > 0);
  }
});
