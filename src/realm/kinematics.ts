import { MathUtils, Quaternion, Object3D, Vector3 as V } from "three";
import { REALISM_CONFIG as cfg } from "../realism";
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
