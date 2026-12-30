import { MathUtils, Vector3 as V } from "three";
import { REALISM_CONFIG } from "../realism";
import type { Enemy } from "../game/levels";
import { cut } from "../realm/captures";

const { travel: T, impact: I, strike: S } = REALISM_CONFIG.actors;
const { clamp, smoothstep: ease, lerp } = MathUtils;

export function channel(
  clip: number[][],
  phase: number,
  column: number,
  loop = false,
) {
  const p = clamp(phase, 0, 1) * (loop ? clip.length : clip.length - 1);
  const i = Math.floor(p);
  return lerp(
    clip[i % clip.length][column],
    clip[(i + 1) % clip.length][column],
    p - i,
  );
}

// Align the accelerating downstroke with contact. Keep the capture's
// separate pivots and the small overshoot past the end of the stroke.
export function swingChannels(time: number) {
  const p = clamp((time + S.start) / (S.start + S.finish), 0, 1);
  return {
    hips: channel(cut, p, 0),
    shoulders: channel(cut, p, 1),
    hand: channel(cut, p, 2),
  };
}
export function impulse(age: number) {
  if (age < 0 || age >= I.settle) return 0;
  return (
    (0.5 + 0.5 * ease(age, 0, I.rise)) * (1 - ease(age, I.rise, I.recoil)) -
    I.rebound *
      ease(age, I.rise, I.recoil) *
      (1 - ease(age, I.recoil, I.settle))
  );
}
export function recoil(m: Enemy, yaw: number) {
  const { x, y, z } = m.impact,
    q = impulse(m.impactAge);
  return {
    side: (x * Math.cos(yaw) - z * Math.sin(yaw)) * q,
    forward: (x * Math.sin(yaw) + z * Math.cos(yaw)) * q,
    vertical: y * q,
    echo: impulse(m.impactAge - I.follow) * m.impact.length(),
  };
}

// One tracker per visible model. Sample actual translation in the deck's
// frame so collisions, a moving lift and a frozen clock don't fake steps.
export class ActorTravel {
  private last = -Infinity;
  private id = "";
  private position = new V();
  private current = new V();
  private delta = new V();
  private velocity = new V();
  distance = 0;
  speed = 0;
  bank = 0;
  x = 0;
  z = 0;
  sample(m: Enemy, t: number, yaw: number) {
    const elapsed = t - this.last;
    const reset = elapsed < 0 || elapsed > T.reset || m.id !== this.id;
    this.current.subVectors(m.p, m.base.p);
    if (reset) {
      this.velocity.setScalar(0);
      this.distance = this.speed = this.bank = this.x = this.z = 0;
    } else if (elapsed > 0) {
      const d = this.delta.subVectors(this.current, this.position).setY(0);
      this.distance += d.length();
      this.velocity.lerp(
        d.divideScalar(elapsed),
        1 - Math.exp(-elapsed * T.response),
      );
    }
    this.last = t;
    this.id = m.id;
    this.position.copy(this.current);
    const { x, z } = this.velocity;
    this.speed = Math.hypot(x, z);
    const lateral = x * Math.cos(yaw) - z * Math.sin(yaw);
    const norm = Math.max(0.001, this.speed);
    this.x = lateral / norm;
    this.z = (x * Math.sin(yaw) + z * Math.cos(yaw)) / norm;
    this.bank = -T.bank * clamp(lateral / T.bankSpeed, -1, 1);
    return reset;
  }
}
// Linear support phase, eased swing phase. At each handoff both soles
// are level and moving opposite the root's direction of travel.
export function contact(distance: number, cycle: number, offset: number) {
  const phase = (distance / cycle + offset) % 1;
  const flight = Math.max(0, 2 * phase - 1);
  return {
    offset: cycle * (0.25 - phase + ease(flight, 0, 1)),
    lift: Math.sin(Math.PI * flight) ** 2,
  };
}
