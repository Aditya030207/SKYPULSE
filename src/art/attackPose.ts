import { MathUtils, type Vector3 } from "three";
import type { Enemy } from "../game/levels";

const ease = MathUtils.smoothstep;
// Sample the simulation clock. Pausing, hit stop and low frame rates must
// never change which side is attacking or move contact ahead of the warning.
export function attackPose(m: Enemy) {
  const alert = m.phase === "alert";
  const time = alert ? -m.clock : m.released;
  const lift = alert ? ease(1 - m.clock / (m.warning || 1), 0, 0.68) : 0;
  const drive = ease(time, -0.14, 0.035);
  const settle = 1 - ease(time, 0.07, m.attack === "slam" ? 0.66 : 0.32);
  const down = m.hp > 0 ? 0 : 1 - m.falling;
  const live = m.hp > 0 && !m.stagger;
  const dive =
    m.phase === "charge"
      ? ease(time, -0.04, 0.08)
      : m.phase === "recover" && m.attack === "dive" && !m.stagger
        ? ease(m.clock, 0.32, 0.57)
        : 0;
  return {
    side: (m.hits + (alert ? 0 : 1)) % 2 === 0 ? 1 : -1,
    wind: live ? lift * (1 - drive) : 0,
    reach: live ? drive * settle : 0,
    kick: live ? ease(time, -0.016, 0.055) * (1 - ease(time, 0.055, 0.26)) : 0,
    trail: live ? ease(time, -0.085, 0.01) * (1 - ease(time, 0.05, 0.23)) : 0,
    sweep: ease(time, -0.13, 0.16),
    charge: live && alert ? ease(lift, 0, 1) : 0,
    dive: live ? dive : 0,
    flinch: live ? 0.13 * ease(m.flash, 0, 0.12) : 0,
    stagger: ease(m.stagger, 0, 0.45),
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
