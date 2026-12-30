import { Matrix3, Quaternion, Vector3 as V, MathUtils } from "three";
import { REALISM_CONFIG } from "../realism";
import { collapse } from "./captures";

const A = REALISM_CONFIG.animation;
const up = new V(0, 1, 0),
  side = new V(1, 0, 0);
const centre = (v: V[], out: V) => {
  out.setScalar(0);
  for (const n of v) out.add(n);
  return out.divideScalar(v.length);
};
const spin = new V(),
  sum = new V(),
  r = new V(),
  cross = new V(),
  inertia = new Matrix3();
// Remove translation and the rigid angular acceleration from equal-mass
// spring forces. Constraint impulses are equal and opposite along each bone.
export function internalForces(points: V[], forces: V[]) {
  const com = centre(points, new V());
  centre(forces, sum);
  spin.setScalar(0);
  let xx = 0,
    yy = 0,
    zz = 0,
    xy = 0,
    xz = 0,
    yz = 0;
  for (let i = 0; i < points.length; i++) {
    const { x, y, z } = r.subVectors(points[i], com);
    xx += y * y + z * z;
    yy += x * x + z * z;
    zz += x * x + y * y;
    xy -= x * y;
    xz -= x * z;
    yz -= y * z;
    spin.add(cross.crossVectors(r, forces[i].sub(sum)));
  }
  spin.applyMatrix3(inertia.set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert());
  let peak = A.maxPull;
  for (let i = 0; i < points.length; i++) {
    forces[i].sub(cross.crossVectors(spin, r.subVectors(points[i], com)));
    peak = Math.max(peak, forces[i].length());
  }
  for (const f of forces) f.multiplyScalar(A.maxPull / peak);
}
const parent = [
  0, 0, 1, 2, 3, 2, 5, 6, 7, 8, 0, 10, 11, 12, 2, 14, 15, 16, 17, 0, 19, 20, 21,
];
const impulse = [
  1.55,
  1.75,
  1.05,
  0.6,
  0.5,
  ...[0, 1].flatMap(() => [0.8, 0.8, 0.4, 0.05, 0.02, 0.95, 0.95, 0.4, 0.02]),
];
const radius = [
  0.38,
  0.45,
  0.53,
  0.35,
  0.35,
  ...[0, 1].flatMap(() => [0.25, 0.22, 0.2, 0.17, 0.14, 0.15, 0.2, 0.19, 0.12]),
];
function skeleton() {
  const v = [
    new V(0, 1.64, 0),
    new V(0, 2, 0),
    new V(0, 2.36, 0),
    new V(0, 2.58, 0),
    new V(0, 2.81, 0),
  ];
  for (const s of [-1, 1])
    v.push(
      new V(0.85 * s, 1.98, 0),
      new V(s, 1.4, 0.1),
      new V(s, 1, 0.2),
      new V(s, 0.76, 0.34),
      new V(s, 0.64, 0.49),
      new V(0.35 * s, 1.17, 0),
      new V(0.35 * s, 0.7, 0.08),
      new V(0.35 * s, 0.21, 0),
      new V(0.35 * s, 0.13, 0.27),
    );
  return v;
}
// A visual body for defeated heavy machines. Its local floor is the deck.
// It never feeds back into enemy AI, loot, collision or the live hero.
export class Fall {
  readonly p = skeleton();
  private rest = skeleton();
  private goal = skeleton();
  private len = this.p.map((p, i) => p.distanceTo(this.p[parent[i]]));
  private forces = this.p.map(() => new V());
  private old = this.p.map(() => new V());
  private turn = new Quaternion();
  private adjust = new Quaternion();
  private center = new V();
  private delta = new V();
  private targetCenter = new V();
  private elapsed = 0;
  private v: V[];
  constructor(localImpact?: V) {
    // Keep the authored blade throw. Ranged attacks use a shorter impulse
    // in the actual bolt direction, transformed into the rig's frame.
    const angle = MathUtils.degToRad(A.throwAngle);
    const dir = new V(-Math.sin(angle), 0, -Math.cos(angle));
    const strength = localImpact ? REALISM_CONFIG.actors.impact.rangedThrow : 1;
    if (localImpact && Math.hypot(localImpact.x, localImpact.z) > 1e-6)
      dir.set(localImpact.x, 0, localImpact.z).normalize();
    this.v = impulse.map((scale) =>
      dir
        .clone()
        .multiplyScalar(A.staggerThrow * scale * strength)
        .setY(A.staggerLift * strength),
    );
  }
  private muscles() {
    const u = Math.min(1, this.elapsed / A.firmTime);
    const f = Math.min(collapse.length - 1, this.elapsed * 40),
      k = Math.floor(f);
    const channel = (i: number) =>
      MathUtils.lerp(
        collapse[k][i],
        collapse[Math.min(k + 1, collapse.length - 1)][i],
        f - k,
      );
    const goal = this.goal;
    goal[0].setScalar(0);
    for (let i = 1; i < goal.length; i++) {
      const j = parent[i],
        limb = (i - 5) % 9,
        offset = i >= 14 ? 5 : 1;
      const angle =
        i < 5
          ? channel(0)
          : limb === 0 || limb === 5
            ? 0
            : limb < 5
              ? channel(offset + 2) + (limb > 1 ? channel(offset + 3) : 0)
              : channel(offset) + (limb > 6 ? channel(offset + 1) : 0);
      goal[i]
        .subVectors(this.rest[i], this.rest[j])
        .applyAxisAngle(side, -angle)
        .add(goal[j]);
    }
    centre(goal, this.targetCenter);
    centre(this.p, this.center);
    // Fit one rotation to the whole posture, warm-starting from the last step.
    for (const g of goal) g.sub(this.targetCenter).applyQuaternion(this.turn);
    sum.setScalar(0);
    let denom = 0;
    for (let i = 0; i < goal.length; i++) {
      r.subVectors(this.p[i], this.center);
      sum.add(cross.crossVectors(goal[i], r));
      denom += goal[i].lengthSq();
    }
    const n = sum.length();
    if (n > 1e-8) {
      this.adjust.setFromAxisAngle(sum.divideScalar(n), n / denom);
      this.turn.premultiply(this.adjust).normalize();
      for (const g of goal) g.applyQuaternion(this.adjust);
    }
    const stiffness = MathUtils.lerp(A.fallSoft, A.fallFirm, u);
    for (let i = 0; i < goal.length; i++) {
      const arm = i >= 5 && (i - 5) % 9 < 5;
      const w = arm ? (stiffness * 2) / 3 : stiffness;
      this.forces[i]
        .copy(goal[i])
        .add(this.center)
        .sub(this.p[i])
        .multiplyScalar(w * w)
        .addScaledVector(this.v[i], -2 * w);
    }
    internalForces(this.p, this.forces);
  }
  advance(age: number) {
    const h = 1 / A.fallHz;
    while (this.elapsed + h <= Math.min(age, A.releaseTime + 1) + 1e-9) {
      const active = this.elapsed < A.releaseTime;
      if (active) this.muscles();
      for (let i = 0; i < this.p.length; i++) {
        this.old[i].copy(this.p[i]);
        if (active) this.v[i].addScaledVector(this.forces[i], h);
        this.v[i].y -= h * A.fallGravity;
        this.p[i].addScaledVector(this.v[i], h);
      }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < this.p.length; i++) {
          const p = this.p[i],
            q = this.p[parent[i]],
            d = this.delta.subVectors(p, q);
          d.multiplyScalar(
            0.5 * (1 - this.len[i] / Math.max(d.length(), 1e-7)),
          );
          p.sub(d);
          q.add(d);
        }
        for (let i = 0; i < this.p.length; i++)
          this.p[i].y = Math.max(radius[i], this.p[i].y);
      }
      for (let i = 0; i < this.p.length; i++) {
        const v = this.v[i].subVectors(this.p[i], this.old[i]).divideScalar(h);
        if (this.p[i].y <= radius[i])
          v.multiplyScalar(Math.exp(-A.floorFriction * h));
      }
      this.elapsed += h;
    }
  }
  pose() {
    return new Quaternion().setFromUnitVectors(
      up,
      this.delta.subVectors(this.p[3], this.p[0]).normalize(),
    );
  }
}

// The Bulwark has a rigid reactor and four single-pivot limbs. Fit these
// pivots to the simulated shoulder/hand and thigh/foot directions.
export function machineFall(root: import("three").Object3D) {
  const left = root.getObjectByName("GauntletL");
  if (!left) return;
  const torso = left.parent!;
  const parts = [
    left,
    root.getObjectByName("GreaveL")!,
    root.getObjectByName("GauntletR")!,
    root.getObjectByName("GreaveR")!,
  ];
  const down = new V(0, -1, 0),
    dir = new V(),
    base = new Quaternion(),
    inverse = new Quaternion(),
    point = new V();
  let body: Fall | undefined,
    last = -1;
  return (age: number, deck: number, scale: number, incoming?: V) => {
    if (age < 0) {
      body = undefined;
      last = -1;
      return;
    }
    if (!body || age < last) {
      base.copy(root.quaternion);
      body = new Fall(
        incoming?.clone().applyQuaternion(inverse.copy(base).invert()),
      );
    }
    body.advance(age);
    last = age;
    const p = body.p,
      rot = body.pose();
    const currentScale = root.scale.x;
    const phase = MathUtils.smoothstep(age, 0, A.firmTime);
    point.copy(p[0]).multiplyScalar(scale).applyQuaternion(base);
    root.position.x += point.x;
    root.position.z += point.z;
    root.position.y = deck + Math.max(0.68 * currentScale, point.y);
    root.quaternion.copy(base).multiply(rot);
    inverse.copy(rot).invert();
    torso.rotation.set(0, 0, 0);
    torso.position.setScalar(0);
    for (let k = 0; k < parts.length; k++) {
      const arm = k % 2 === 0,
        index = [5, 10, 14, 19][k];
      dir
        .subVectors(p[index + (arm ? 3 : 2)], p[index])
        .applyQuaternion(inverse)
        .normalize();
      parts[k].quaternion.slerp(
        new Quaternion().setFromUnitVectors(down, dir),
        phase,
      );
    }
  };
}
