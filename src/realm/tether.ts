import { REALISM_CONFIG } from "../realism";
import { V, dt, clamp } from "../game/movement";
import type { Physics } from "../game/physics";

const C = REALISM_CONFIG.rope;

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
  const takeUp = Math.min(drive, Math.max(0, inward) + dt * C.reelAcceleration);
  const limit = Math.max(C.minLength, paidOut - dt * takeUp);
  const energy = v.lengthSq();
  const required =
    (len - Math.sqrt(Math.max(0, limit * limit - dt * dt * tangent2))) / dt;
  if (inward < required) {
    // Flex on an abrupt catch. Transfer part of the lost radial energy
    // to tangential motion without generating speed on a passive line.
    if (inward < 0 && tangent2 > 1) {
      const gain = Math.sqrt(
        1 + (C.catchEfficiency * inward * inward) / tangent2,
      );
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
  if (!drive) return limit; // A free pendulum keeps its paid-out length.
  // The reel takes up slack as the runner approaches. The next tick can
  // only pull inwards. A wall blocking the sweep releases the tether.
  return Math.max(
    C.minLength,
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

// The capsule has one unilateral constraint, solved by reel before Jolt.
// These fixed-step Verlet particles model the cable between harness and tip.
// Rendering can offset the harness to the animated hand without changing physics.
export class Cable {
  readonly points = Array.from(
    { length: Math.max(12, Math.min(16, Math.round(C.nodes))) },
    () => new V(),
  );
  private history = this.points.map(() => new V());
  private visible = this.points.map(() => new V());
  private diff = new V();
  private tip = new V();
  private lateral = new V();
  private line = new V();
  tension = 0;
  // The rendered hand and the slack curve can cross a corner even though
  // the straight, load-bearing line from the harness has room. Take up the
  // visible slack first, then draw in the grip only as far as necessary.
  renderPath(physics: Physics, grip: V, straight: boolean) {
    const nodes = this.points,
      path = this.visible,
      last = nodes.length - 1;
    const from = nodes[0],
      tip = nodes[last];
    const clear = (a: V, b: V, margin = 0.0001) =>
      physics.clearance(a, b) >= a.distanceTo(b) - margin;
    const offset = this.diff.subVectors(grip, from);
    if (!straight && clear(from, grip)) {
      let free = true;
      for (let i = 0; i <= last; i++) {
        path[i].copy(nodes[i]).addScaledVector(offset, 1 - i / last);
        if (
          i &&
          !clear(
            path[i - 1],
            path[i],
            i === last ? C.obstructionMargin : undefined,
          )
        ) {
          free = false;
          break;
        }
      }
      if (free) return path;
    }
    const start = path[0].copy(grip);
    if (!clear(from, start) || !clear(start, tip, C.obstructionMargin)) {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < C.gripSearchSteps; i++) {
        const u = (lo + hi) / 2;
        start.lerpVectors(from, grip, u);
        if (clear(from, start) && clear(start, tip, C.obstructionMargin))
          lo = u;
        else hi = u;
      }
      start.lerpVectors(from, grip, lo);
    }
    for (let i = 1; i <= last; i++) path[i].lerpVectors(start, tip, i / last);
    return path;
  }
  reset(from: V) {
    this.tension = 0;
    this.points.forEach((p, i) => {
      p.copy(from);
      this.history[i].copy(from);
    });
  }
  step(
    from: V,
    anchor: V,
    paid: number,
    shot: number,
    side: number,
    load: number,
  ) {
    const nodes = this.points,
      last = nodes.length - 1;
    const tip = this.tip.lerpVectors(from, anchor, shot),
      len = tip.distanceTo(from);
    this.tension +=
      (load - this.tension) * (1 - Math.exp(-C.loadResponse * dt));
    const extra = shot < 1 ? (1 - shot) * C.slack : Math.max(0, paid - len);
    const segment = (len + extra) / last;
    const across = this.lateral
      .set(anchor.z - from.z, 0, from.x - anchor.x)
      .normalize();
    nodes[0].copy(from);
    nodes[last].copy(tip);
    for (let i = 1; i < last; i++) {
      const p = nodes[i],
        old = this.history[i],
        u = i / last;
      this.diff.subVectors(p, old).multiplyScalar(C.damping);
      old.copy(p);
      p.add(this.diff);
      p.y -= dt * dt * C.gravity;
      const line = this.line.lerpVectors(from, tip, u);
      if (shot < 1) {
        line.addScaledVector(
          across,
          side *
            C.launchWhip *
            (1 - shot) *
            Math.sin(Math.PI * u) *
            Math.sin(C.whipFrequency * u - C.whipSweep * shot),
        );
        p.lerp(line, C.stiffness);
      } else {
        // Give slack cable weight. A loaded cable follows the straight chord.
        p.lerp(line, C.tautBlend * this.tension);
      }
    }
    for (let pass = 0; pass < C.iterations; pass++) {
      for (let j = 0; j < last; j++) {
        const i = pass % 2 ? last - 1 - j : j;
        const a = nodes[i],
          b = nodes[i + 1],
          d = this.diff.subVectors(b, a);
        const gap = d.length();
        if (gap < Number.EPSILON) continue;
        d.multiplyScalar(
          ((1 - segment / gap) * C.stiffness) /
            (i === 0 || i + 1 === last ? 1 : 2),
        );
        if (i > 0) a.add(d);
        if (i + 1 < last) b.sub(d);
      }
    }
  }
}

// A free release can redirect existing speed up the arc but cannot add energy.
export function sling(v: V, tension: number) {
  const speed = v.length(),
    flat = Math.hypot(v.x, v.z);
  if (flat < C.releaseMinSpeed || v.y < 0 || !tension) return;
  const angle = Math.atan2(v.y, flat);
  if (angle >= C.maxReleasePitch) return;
  const next = Math.min(C.maxReleasePitch, angle + C.passivePullUp * tension);
  const ratio = (speed * Math.cos(next)) / flat;
  v.x *= ratio;
  v.z *= ratio;
  v.y = speed * Math.sin(next);
}
