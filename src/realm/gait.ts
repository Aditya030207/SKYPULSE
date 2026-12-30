import { MathUtils } from "three";
import type { Combat } from "../game/combat";
import { channel } from "../art/actorMotion";
import { REALISM_CONFIG } from "../realism";
import { walk as recording } from "./captures";
import type { Citizen } from "./kingdom";

const { crowd: C, travel: T } = REALISM_CONFIG.actors;
const { smoothstep: ease, lerp, clamp } = MathUtils;
const shortest = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Keep the route and interaction state independent of pose blending.
export class CitizenMotion {
  private last = -Infinity;
  private heat = 0;
  distance = 0;
  yaw = 0;
  look = 0;
  moving = 0;
  wave = 0;
  brace = 0;
  update(n: Citizen, time: number, fight: Combat) {
    const elapsed = time - this.last;
    if (elapsed === 0) return;
    const reset = elapsed < 0 || elapsed > T.reset;
    const dt = reset ? 0 : elapsed;
    this.last = time;
    const w = reset ? 1 : 1 - Math.exp(-C.settle * dt);
    if (reset) this.heat = this.brace = 0;
    this.heat = Math.max(0, this.heat - dt / C.startleTime);
    let threat = 0,
      target = n.rotation;
    const notice = (
      p: Citizen["p"],
      weight: number,
      radius = C.startleRadius,
    ) => {
      const d = n.p.distanceToSquared(p);
      const danger = weight * (1 - ease(d, 0, radius ** 2));
      if (danger > threat) {
        threat = danger;
        target = Math.atan2(n.p.x - p.x, n.p.z - p.z);
      }
    };
    for (const m of fight.map.mobs) {
      if (!m.active) continue;
      if (m.phase === "charge" && m.hp) notice(m.p, 1);
      else if (m.phase === "alert" && m.hp) notice(m.p, C.anticipation);
      else if (m.impactAge < C.warning || (m.hp && m.released < C.warning))
        notice(m.p, 1);
    }
    if (fight.slash) notice(fight.r.p, 1, C.bladeRadius);
    for (const blast of fight.impacts) notice(blast.p, 1);
    for (const z of fight.zones) if (z.wave || z.t < C.warning) notice(z.p, 1);
    for (const b of fight.bolts) notice(b.p, C.passBy);
    this.heat = Math.max(this.heat, threat);
    this.brace = lerp(this.brace, this.heat, w);
    if (n.stride !== null) this.distance = n.stride;
    this.moving = lerp(this.moving, n.stride === null ? 0 : 1, w);
    this.wave = lerp(
      this.wave,
      n.greeting ? 1 : 0,
      reset ? 1 : 1 - Math.exp(-C.greet * dt),
    );
    const limit = C.turnRate * dt;
    this.yaw = reset
      ? n.rotation
      : this.yaw + clamp(shortest(n.rotation - this.yaw), -limit, limit);
    this.look = lerp(
      this.look,
      clamp(shortest(target - this.yaw), -C.lookAhead, C.lookAhead),
      w,
    );
  }
}

// Keep the measured elbow and shoulder curves but constrain the supporting
// sole in metres. Solve again after a startle lowers the pelvis.
export const thighLength = 0.416,
  shinLength = 0.396;
export function footstep(
  distance: number | null,
  side: number,
  scale = 1,
  weight = distance === null ? 0 : 1,
  brace = 0,
) {
  const phase =
    distance === null
      ? 0.25
      : MathUtils.euclideanModulo(
          distance / (C.stepCycle * scale) + (side > 0 ? 0.5 : 0),
          1,
        );
  const sample = (column: number) => channel(recording, phase, column, true);
  const pass = Math.max(0, 2 * phase - 1);
  const flight = Math.sin(Math.PI * pass) ** 2 * weight;
  const lift = C.clearance * flight * clamp(sample(3) / 1.8, 0.6, 1.25);
  const z = C.stepCycle * (phase - 0.25 - ease(pass, 0, 1)) * weight;
  const hip =
    0.873 -
    0.044 * Math.cos(2 * Math.PI * phase) ** 2 * weight -
    C.startleDrop * brace;
  const drop = hip - 0.075 - lift;
  const a = thighLength,
    b = shinLength;
  const bend = -Math.acos(
    clamp((drop * drop + z * z - a * a - b * b) / (2 * a * b), -1, 1),
  );
  const thigh =
    Math.atan2(-z, drop) -
    Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
  return {
    hip,
    thigh,
    bend,
    z,
    lift,
    toe: -C.toeRoll * flight * Math.cos(Math.PI * pass),
    arm: lerp(-0.16, sample(0), weight),
    elbow: lerp(0.312, C.elbow * sample(1), weight),
    twist: C.twist * sample(2) * weight,
  };
}
