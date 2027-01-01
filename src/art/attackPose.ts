import { MathUtils, type Vector3 } from "three";
import type { Enemy } from "../game/levels";

import { REALISM_CONFIG } from "../realism";
import { impulse, swingChannels } from "./actorMotion";
const { impact: I, strike: S } = REALISM_CONFIG.actors;
const ease = MathUtils.smoothstep;
// Sample the simulation clock. Pausing, hit stop and low frame rates must
// never change which side is attacking or move contact ahead of the warning.
export function attackPose(m: Enemy) {
  const alert = m.phase === "alert";
  // Cancel the dangerous effects immediately, but bring the limbs back
  // from their pose at interruption rather than teleporting to neutral.
  const time = m.interrupted?.time ?? (alert ? -m.clock : m.released);
  const winding = time < 0;
  const lift = winding ? ease(1 + time / (m.warning || 1), 0, S.chamber) : 0;
  const echo = impulse(m.impactAge - I.recoilDelay) * m.impact.length();
  const drive = ease(time, -S.contactLead, S.contactDelay);
  // Keep the charged hand back until the warning expires. The full
  // bright arc then travels during the actual fixed-step damage window.
  const swept = m.contactProfile && m.attack === "sweep";
  const cut = swingChannels(
    swept
      ? (time * (S.start + S.finish)) / REALISM_CONFIG.bosses.contact.active -
          S.start
      : time,
  );
  const settle =
    1 - ease(time, S.follow, m.attack === "slam" ? S.slamRecover : S.recover);
  const down = m.hp > 0 ? 0 : 1 - m.falling;
  const live = m.hp > 0 && !m.stagger;
  const release = m.interrupted
    ? 1 - ease(m.interrupted.age, 0, I.interrupt)
    : 0;
  const weight = live ? 1 : release;
  const dive =
    m.phase === "charge"
      ? ease(time, -0.04, 0.08)
      : m.phase === "recover" && m.attack === "dive" && !m.stagger
        ? ease(m.clock, 0.32, 0.57)
        : 0;
  return {
    side: (m.hits + (winding ? 0 : 1)) % 2 === 0 ? 1 : -1,
    cut,
    echo,
    // Let the recoil run down the chain after the primary joint stops.
    snap: live
      ? ease(time, -S.contactDelay, 0) * (1 - ease(time, 0, S.follow))
      : 0,
    swing: weight * (winding ? lift : 1) * settle,
    wind: weight * lift * (1 - drive),
    reach: weight * drive * settle,
    kick: live ? ease(time, -0.016, 0.055) * (1 - ease(time, 0.055, 0.26)) : 0,
    trail: live ? ease(time, -0.085, 0.01) * (1 - ease(time, 0.05, 0.23)) : 0,
    sweep: cut.hand,
    charge: live && alert ? ease(lift, 0, 1) : 0,
    dive: live ? dive : 0,
    flinch: I.pitch * impulse(m.impactAge) * m.impact.length(),
    stagger: ease(m.stagger, 0, I.decay),
    slump: ease(m.stagger, 0, I.decay) * (1 - release),
    down: ease(down, 0, 0.86),
    scale: 1 - ease(down, 0.65, 1),
  };
}
export type AttackPose = ReturnType<typeof attackPose>;

// A diving machine can pass through the boom on the way out. Clear the lens
// only on the near side of the runner, never shrink an approaching target.
export function lensScale(m: Enemy, lens: Vector3, runner: Vector3) {
  const distance = lens.distanceTo(m.p);
  if (distance >= lens.distanceTo(runner)) return 1;
  return ease(distance, m.radius * 0.84, m.radius * 1.84);
}

// A long creature can cover the pilot well before its centre reaches the
// near clip plane. Only fade once it has passed the pilot on the way out.
export function passVisibility(m: Enemy, lens: Vector3, runner: Vector3) {
  const { passDepth, passWidth, passLead } = REALISM_CONFIG.actors.travel;
  const axis = lens.clone().sub(runner).normalize();
  const relative = m.p.clone().sub(runner);
  const depth = relative.dot(axis);
  const across = relative.addScaledVector(axis, -depth).length();
  const head =
    m.phase === "charge"
      ? Math.max(0, m.vel.dot(axis) / Math.max(1, m.vel.length())) * passLead
      : 0;
  const obscured =
    ease(depth, -head, passDepth * m.radius) *
    (1 - ease(across, passWidth * m.radius, m.radius));
  return (1 - obscured) ** 2;
}
