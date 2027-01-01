import { Box3, Ray, Vector3 as V, MathUtils } from "three";
import type { Physics } from "../game/physics";
import { REALISM_CONFIG } from "../realism";

const C = REALISM_CONFIG.camera;
const axes = ["x", "y", "z"] as const;

/** Reuse the same local geometry for the lens, aim point and limb contacts. */
export class LocalGeometry {
  private boxes: Box3[] = [];
  private count = 0;
  private expanded = new Box3();
  private ray = new Ray();
  private hit = new V();
  gather(physics: Physics, centre: V, reach: number) {
    this.count = physics.boxesNear(centre, reach, this.boxes);
    return this.count;
  }

  // Sweep from the interpolated chest directly to the lens. A cast starting
  // at the offset focus can miss the corner between the runner and the eye.
  constrain(from: V, to: V, radius = C.lensRadius, floor = -Infinity) {
    this.ray.origin.copy(from);
    for (let pass = 0; pass < this.count; pass++) {
      let changed = false;
      for (let i = 0; i < this.count; i++) {
        const b = this.boxes[i];
        if (b.max.y <= floor) continue;
        // At a rounded corner the shoulder can already be inside the padding.
        // Keep it on the open side of at least one separating plane.
        const gap = Math.max(
          b.min.x - from.x,
          from.x - b.max.x,
          b.min.y - from.y,
          from.y - b.max.y,
          b.min.z - from.z,
          from.z - b.max.z,
        );
        if (gap <= 0) continue;
        const padded = this.expanded
          .copy(b)
          .expandByScalar(Math.min(radius, gap - 1e-4));
        const dir = this.ray.direction.subVectors(to, from);
        const length = dir.length();
        if (length < 1e-6) return to;
        dir.divideScalar(length);
        if (
          !this.ray.intersectBox(padded, this.hit) ||
          this.hit.distanceToSquared(from) >= length * length
        )
          continue;
        // Pick the smallest slide that keeps the entire segment on the
        // shoulder side of a face. Each slide only moves toward the shoulder.
        let best = Infinity,
          axis: (typeof axes)[number] | undefined;
        for (const a of axes) {
          const edge =
            from[a] < padded.min[a]
              ? padded.min[a]
              : from[a] > padded.max[a]
                ? padded.max[a]
                : undefined;
          if (edge === undefined) continue;
          const shift = edge - to[a];
          if (Math.abs(shift) < Math.abs(best)) {
            best = shift;
            axis = a;
          }
        }
        if (axis !== undefined) {
          to[axis] += best - Math.sign(dir[axis]) * 1e-5;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return to;
  }
}

/** Shorten only the obstructed components of the chase arm. This lets the
 * lens travel parallel to a wall, or along the underside of a skyway. */
export class CameraArm {
  readonly local = new LocalGeometry();
  private previous = new V();
  private ideal = new V();
  private ahead = new V();
  private sample = new V();
  private side = 0;
  private alternate = new V();

  // When the player turns out from under an overhang with their back
  // against a wall, the chase arm has nowhere to retract. Slide sideways
  // along the wall, trying the other shoulder only if the first is blocked.
  frameTurn(shoulder: V, eye: V, forward: V, offset: number, snap: boolean) {
    const clear = this.sample.subVectors(shoulder, eye).dot(forward);
    const mix =
      1 - MathUtils.smoothstep(clear, C.revealDistance, C.shoulderBlend);
    if (snap || !mix) this.side = 0;
    if (!mix) return 0;
    const right = this.ahead.set(-forward.z, 0, forward.x).normalize();
    const side = this.side || Math.sign(offset) || 1;
    const shift = (sign: number) => {
      const target = this.alternate.copy(eye);
      const dist = this.sample.subVectors(target, shoulder).dot(right);
      target.addScaledVector(right, (C.shoulderRoom * sign - dist) * mix);
      target.y += C.shoulderLift * mix;
      this.local.constrain(shoulder, target);
      return target.distanceToSquared(shoulder);
    };
    const first = shift(side);
    this.side = side;
    if (first < C.revealDistance ** 2) {
      if (shift(-side) > first) this.side = -side;
      else shift(side);
    }
    eye.copy(this.alternate);
    return mix;
  }

  place(
    physics: Physics,
    shoulder: V,
    velocity: V,
    eye: V,
    delta: number,
    snap: boolean,
  ) {
    const reach =
      shoulder.distanceTo(eye) + C.lensRadius + velocity.length() * C.lookAhead;
    const count = this.local.gather(
      physics,
      shoulder,
      Math.max(
        reach,
        REALISM_CONFIG.parkour.headroom,
        C.shoulderRoom + C.lensRadius,
      ),
    );
    this.ideal.copy(eye);
    if (snap) this.previous.setScalar(0);
    // Only damp the return from cover. Never interpolate through a new wall
    // and never apply an old correction past the runner during a fast turn.
    this.previous.multiplyScalar(Math.exp(-delta * C.obstructionRecovery));
    for (const a of axes) {
      const d = shoulder[a] - eye[a];
      eye[a] += MathUtils.clamp(
        this.previous[a],
        Math.min(0, d),
        Math.max(0, d),
      );
    }
    if (count && velocity.lengthSq() > 0) {
      // Ease into low clearances before the runner crosses the leading edge.
      // A prediction cannot move the real camera through a nearer obstacle.
      for (let i = C.lookAheadSamples; i > 0; i--) {
        const u = i / (C.lookAheadSamples + 1);
        const ahead = this.ahead
          .copy(shoulder)
          .addScaledVector(velocity, u * C.lookAhead);
        const sample = this.sample.subVectors(eye, shoulder).add(ahead);
        this.local.constrain(ahead, sample);
        sample.sub(ahead).add(shoulder);
        // Ignore the trailing face of a predicted crossing. The camera
        // still has room behind the runner until the actual sweep says otherwise.
        for (const a of axes) {
          const correction = sample[a] - eye[a];
          if (correction * velocity[a] > 0)
            sample[a] -= (correction * velocity[a] ** 2) / velocity.lengthSq();
        }
        eye.lerp(sample, 1 - MathUtils.smoothstep(u, 0, 1));
      }
    }
    this.local.constrain(shoulder, eye);
    this.previous.subVectors(eye, this.ideal);
    return eye;
  }
}
