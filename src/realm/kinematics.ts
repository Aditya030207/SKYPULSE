import { MathUtils, Quaternion, Object3D, Vector3 as V } from "three";
import { REALISM_CONFIG as cfg } from "../realism";
import type { LocalGeometry } from "./camera-arm";
import { clamp } from "../game/movement";
export type Rig = Record<string, Object3D>;
const a = cfg.animation;
export const ease = MathUtils.smoothstep,
  mix = MathUtils.lerp,
  rad = MathUtils.degToRad;
const root = new V(),
  axis = new V(),
  middle = new V(),
  local = new V(),
  q = new Quaternion(),
  down = new V(0, -1, 0);
// Solve in world space. Twist and banking above the hip cannot move the
// effector off the contact. Only the original local joint rotations change.
export function reach(
  first: Object3D,
  second: Object3D,
  end: V,
  pole: V,
  distal: number,
) {
  first.getWorldPosition(root);
  const upper = second.position.length();
  axis.subVectors(end, root);
  const d = clamp(
    axis.length(),
    Math.abs(upper - distal) + 1e-5,
    upper + distal - 1e-5,
  );
  axis.normalize();
  const along = (d * d + upper * upper - distal * distal) / (2 * d);
  middle
    .copy(pole)
    .addScaledVector(axis, -pole.dot(axis))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, upper * upper - along * along)))
    .addScaledVector(axis, along);
  const orient = (joint: Object3D, dir: V) => {
    joint.parent!.getWorldQuaternion(q).invert();
    local.copy(dir).applyQuaternion(q).normalize();
    joint.quaternion.setFromUnitVectors(down, local);
  };
  orient(first, middle);
  orient(second, axis.multiplyScalar(d).sub(middle));
}
const half = new V(),
  end = new V(),
  yAxis = new V(0, 1, 0),
  xAxis = new V(1, 0, 0);
export function foot(
  j: Rig,
  side: string,
  ball: V,
  rotation: Quaternion,
  pole: V,
) {
  const ankle = j["foot" + side],
    shin = j["shin" + side];
  half.set(0, -a.sole, -a.ball).applyQuaternion(rotation);
  end.subVectors(ball, half);
  reach(j["thigh" + side], shin, end, pole, ankle.position.length());
  shin.getWorldQuaternion(q);
  ankle.quaternion.copy(q.invert()).multiply(rotation);
}
export function soleRotation(angle: number, pitch: number) {
  return new Quaternion()
    .setFromAxisAngle(yAxis, angle)
    .multiply(q.setFromAxisAngle(xAxis, pitch));
}
const target = new V(),
  bend = new V(),
  desired = new V(),
  pole = new V(),
  prior = new Quaternion(),
  solved = new Quaternion();
// Retain the authored bends until a wrist, elbow, ankle or knee is about to
// enter the scenery. Move the contact along the surface and solve the chain
// in place, without changing bone lengths, controller position or grip input.
export function fitLimbs(
  j: Rig,
  centre: V,
  solids: LocalGeometry,
  dt: number,
  floor?: number,
) {
  // The ground solver already plants the sole on the supporting deck.
  function fit(
    upper: Object3D,
    lower: Object3D,
    length: number,
    hand: boolean,
  ) {
    const radius = hand ? cfg.motion.handRadius : cfg.motion.bootHeight;
    upper.getWorldPosition(root);
    lower.getWorldPosition(bend);
    lower.localToWorld(target.set(0, -length, 0));
    desired.copy(target);
    solids.constrain(centre, target, radius, floor);
    // At an outside corner the chest and shoulder can see different
    // faces. Reserve the length of the limb from its own pivot too.
    solids.constrain(root, target, radius, floor);
    pole.copy(bend);
    solids.constrain(centre, pole, cfg.motion.elbowRadius, floor);
    if (pole.equals(bend) && target.equals(desired)) return;
    prior.copy(lower.quaternion);
    pole.sub(root);
    reach(upper, lower, target, pole, length);
    // A shortened reach can bend the elbow outward. Rotate the bend plane
    // toward the open side while keeping the same wrist or ankle target.
    lower.getWorldPosition(bend);
    solids.constrain(centre, desired.copy(bend), cfg.motion.elbowRadius, floor);
    if (!desired.equals(bend)) {
      // Remove the component of the bend pointing into the surface,
      // measured perpendicular to the fixed shoulder-to-hand axis.
      axis.subVectors(target, root).normalize();
      desired.sub(bend);
      desired.addScaledVector(axis, -desired.dot(axis));
      pole.subVectors(bend, root);
      const sq = desired.lengthSq();
      if (sq > 1e-12) {
        pole.addScaledVector(desired, Math.max(1, -pole.dot(desired) / sq));
        reach(upper, lower, target, pole, length);
      }
    }
    // A grazing contact can fold a nearly straight arm very quickly. Keep
    // the slower wrist rotation whenever the palm still clears the surface.
    if (hand && prior.angleTo(lower.quaternion) > a.reachSpeed * dt) {
      solved.copy(lower.quaternion);
      lower.quaternion.copy(prior.rotateTowards(solved, a.reachSpeed * dt));
      lower.localToWorld(target.set(0, -length, 0));
      // Keep the soft hand padding on the IK goal. Only a real crossing
      // overrides the angular rate limit. Check the bent forearm too, as it
      // can cross a counter corner even when the shoulder ray is clear.
      solids.constrain(centre, desired.copy(target), 0, floor);
      solids.constrain(root, desired, 0, floor);
      lower.getWorldPosition(bend);
      solids.constrain(bend, desired, 0, floor);
      if (!desired.equals(target)) lower.quaternion.copy(solved);
    }
  }
  for (const side of ["L", "R"]) {
    fit(j["arm" + side], j["fore" + side], a.palmReach, true);
    fit(
      j["thigh" + side],
      j["shin" + side],
      j["foot" + side].position.length(),
      false,
    );
  }
}

// A transition carries the previous angle and its velocity until the offset
// decays. Store independent histories for each pilot, never in save data.
export class Transitions {
  private prev = new Map<
    string,
    { value: V; velocity: V; offset: V; slope: V }
  >();
  private state = "";
  private elapsed = 0;
  reset() {
    this.state = "";
    this.prev.clear();
  }
  apply(j: Rig, state: string, dt: number) {
    const changed = state !== this.state;
    this.state = state;
    this.elapsed = changed ? 0 : this.elapsed + dt;
    const t = this.elapsed;
    for (const key of [
      "position",
      "hips",
      "chest",
      "head",
      "armL",
      "armR",
      "foreL",
      "foreR",
      "blade",
      "thighL",
      "thighR",
      "shinL",
      "shinR",
    ]) {
      const position = key === "position";
      const node = position ? j.hips.position : j[key].rotation;
      const duration = position
        ? a.rootBlend
        : key === "blade"
          ? a.bladeBlend
          : /thigh|shin/.test(key)
            ? a.legBlend
            : a.torsoBlend;
      let path = this.prev.get(key);
      if (!path) {
        path = {
          value: new V(node.x, node.y, node.z),
          velocity: new V(),
          offset: new V(),
          slope: new V(),
        };
        this.prev.set(key, path);
      }
      const decay = 1 - ease(t, 0, duration),
        carry = t * (1 - ease(t, 0, a.velocityBlend));
      for (const k of ["x", "y", "z"] as const) {
        const delta = node[k] - path.value[k];
        const target = position
          ? node[k]
          : path.value[k] + Math.atan2(Math.sin(delta), Math.cos(delta));
        if (changed) {
          path.offset[k] = path.value[k] - target;
          path.slope[k] = position && state === "land" ? 0 : path.velocity[k];
        }
        const value = target + path.offset[k] * decay + path.slope[k] * carry;
        path.velocity[k] = dt
          ? clamp((value - path.value[k]) / dt, -a.maxVelocity, a.maxVelocity)
          : 0;
        path.value[k] = value;
        node[k] = position
          ? value
          : Math.atan2(Math.sin(value), Math.cos(value));
      }
    }
  }
}
