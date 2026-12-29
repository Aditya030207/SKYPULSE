import { V, dt, clamp } from "../game/movement";

// A unilateral rope constraint. Predict the next sweep *before* sending it
// to Jolt. Never correct the capsule's position after resolving a collision.
// axis points from the harness toward the anchor.
export function reel(
  v: V,
  axis: V,
  len: number,
  paidOut: number,
  drive: number,
) {
  const inward = v.dot(axis);
  const tangent2 = Math.max(0, v.lengthSq() - inward * inward);
  const takeUp = Math.min(drive, Math.max(0, inward) + dt * 42);
  const limit = Math.max(3.5, paidOut - dt * takeUp);
  const energy = v.lengthSq();
  const required =
    (len - Math.sqrt(Math.max(0, limit * limit - dt * dt * tangent2))) / dt;
  if (inward < required) {
    // Flex on an abrupt catch. Transfer part of the lost radial energy
    // to tangential motion without generating speed on a passive line.
    if (inward < 0 && tangent2 > 1) {
      const gain = Math.sqrt(1 + (0.77 * inward * inward) / tangent2);
      v.addScaledVector(axis, -inward).multiplyScalar(gain);
      v.addScaledVector(
        axis,
        Math.max(
          0,
          (len -
            Math.sqrt(
              Math.max(0, limit * limit - dt * dt * tangent2 * gain * gain),
            )) /
            dt,
        ),
      );
    } else v.addScaledVector(axis, required - inward);
  }
  if (!drive && v.lengthSq() > energy) v.setLength(Math.sqrt(energy));
  // The reel takes up slack as the runner approaches. The next tick can
  // only pull inwards. A wall blocking the sweep releases the tether.
  return Math.max(
    3.5,
    Math.min(
      limit,
      Math.sqrt(
        Math.max(
          0,
          len * len - 2 * len * dt * v.dot(axis) + dt * dt * v.lengthSq(),
        ),
      ),
    ),
  );
}

export function steerDive(v: V, down: number, floor: number) {
  const speed = Math.hypot(v.x, v.z);
  if (speed < 0.01) return;
  const turn = Math.min(
    Math.atan2(down, speed),
    dt * (1.96 + clamp(down / Math.max(1, floor) - 1, 0, 5)),
  );
  const factor = (speed * Math.cos(turn) + down * Math.sin(turn)) / speed;
  v.y = speed * Math.sin(turn) - down * Math.cos(turn);
  v.x *= factor;
  v.z *= factor;
}

// Turn the horizontal velocity by a bounded angle. Linear interpolation of
// the two velocities used to brake hard on every 90-degree corner.
export function carve(v: V, wish: V, minimum: number, response: number) {
  const speed = Math.hypot(v.x, v.z);
  const gain = 1 - Math.exp(-response * dt);
  const target = Math.atan2(wish.x, -wish.z);
  const heading = speed > 0.05 ? Math.atan2(v.x, -v.z) : target;
  const error = Math.atan2(
    Math.sin(target - heading),
    Math.cos(target - heading),
  );
  const change = clamp(error * gain, -dt * 2.95, dt * 2.95);
  // Braking is deliberate if the input is directly backwards.
  const move = speed + gain * Math.max(0, minimum - speed);
  const magnitude =
    move * Math.exp(-dt * 2.5 * clamp((-Math.cos(error) - 0.7) / 0.3, 0, 1));
  v.x = Math.sin(heading + change) * magnitude;
  v.z = -Math.cos(heading + change) * magnitude;
  return change / dt;
}
