import {
  Box3,
  Raycaster,
  Mesh,
  Triangle,
  Vector3 as V,
  MathUtils,
  type Intersection,
} from "three";
import { REALISM_CONFIG } from "../realism";
import { guardian, RigMotion } from "../art/guardian";
import { enemy as machineRig } from "../art/utopia";
import { sculpture } from "../realm/beasts";
import { customs } from "../realm/customs";
import { attackPose } from "../art/attackPose";
import type { Enemy } from "./levels";

const C = REALISM_CONFIG.bosses.contact;
const rigs = new WeakMap<Enemy, ReturnType<typeof guardian>>();
const minionRigs = new WeakMap<Enemy, ReturnType<typeof buildMinion>>();
function buildMinion(m: Enemy) {
  const id = customs.findIndex((c) => c.beast === m.species);
  if (id >= 0) {
    const model = sculpture(id);
    return () => {
      const rig = m.rig!;
      model.root.position.copy(m.p);
      model.root.rotation.set(rig.pitch, rig.yaw, 0, "YXZ");
      model.animate(rig.reduced ? 0 : rig.time, attackPose(m), m, rig.walk);
      return model.root;
    };
  }
  const actor = machineRig(m);
  return (eye: V) => {
    actor.animate(m.rig!.time, eye, null, m.rig!.reduced);
    return actor.obj;
  };
}
const cast = new Raycaster(),
  hits: Intersection[] = [],
  box = new Box3();
const tri = new Triangle(),
  near = new V(),
  delta = new V();
export function advanceBoss(
  m: Enemy,
  time: number,
  target: V,
  reduced = false,
) {
  if (!m.contactProfile) return;
  const motion = (m.rig ??= new RigMotion());
  motion.reduced = reduced;
  motion.sample(m, time, target);
}

function minionPose(m: Enemy, eye: V) {
  if (!m.rig) advanceBoss(m, 0, eye);
  let pose = minionRigs.get(m);
  if (!pose) {
    pose = buildMinion(m);
    minionRigs.set(m, pose);
  }
  const obj = pose(eye);
  obj.updateMatrixWorld(true);
  return obj;
}
// Warning and projectile use the same animated socket and committed target.
export function muzzle(m: Enemy, angle: number) {
  if (!m.contactProfile || m.kind === "Guardian" || m.attack === "dive")
    return m.p;
  const obj = minionPose(m, m.mark);
  const side = Math.sign(angle) || attackPose(m).side;
  return (
    (
      obj.getObjectByName("Muzzle" + side) ?? obj.getObjectByName("Emitter")
    )?.getWorldPosition(new V()) ?? m.p
  );
}
// Sample the original joint functions in simulation space. This separate
// instance never goes to the GPU. Camera fading and hidden frames can't
// alter a hit, and the floor shadow, sprites and warning meshes are excluded.
function surfaces(
  m: Enemy,
  eye: V,
  weapon: boolean,
  visit: (mesh: Mesh) => void,
) {
  if (m.kind !== "Guardian") {
    const obj = minionPose(m, eye);
    obj.traverseVisible((o) => {
      if (
        o instanceof Mesh &&
        !o.userData.decorative &&
        (!weapon || o.userData.weapon)
      )
        visit(o);
    });
    return;
  }
  let rig = rigs.get(m);
  if (!rig) {
    rig = guardian(m);
    rigs.set(m, rig);
  }
  const root = rig.animate(m.rig?.time ?? 0, eye, null, m.rig?.reduced);
  rig.obj.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (
      o instanceof Mesh &&
      !o.userData.decorative &&
      (!weapon || o.userData.weapon)
    )
      visit(o);
  });
}

export function isBossTarget(m: Enemy) {
  return !!m.contactProfile || m.kind === "Core" || m.kind === "Siphon";
}

// The Leviathan is vulnerable only at its forward-facing turbine disks
// and exposed iris. Their centers already follow the moving ship.
function port(m: Enemy) {
  return m.kind === "Core" ? C.core : C.siphon;
}
function portHit(m: Enemy, start: V, dir: V, max: number) {
  const [r, depth] = port(m);
  const { x, y, z } = delta.subVectors(start, m.p);
  let lo = 0,
    hi = max;
  if (Math.abs(dir.z) < 1e-8) {
    if (Math.abs(z) > depth) return Infinity;
  } else {
    const a = (-depth - z) / dir.z,
      b = (depth - z) / dir.z;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  const a = dir.x * dir.x + dir.y * dir.y,
    b = x * dir.x + y * dir.y,
    c = x * x + y * y - r * r;
  if (a < 1e-10) {
    if (c > 0) return Infinity;
  } else {
    const disc = b * b - a * c;
    if (disc < 0) return Infinity;
    const d = Math.sqrt(disc);
    lo = Math.max(lo, (-b - d) / a);
    hi = Math.min(hi, (-b + d) / a);
  }
  return lo <= hi ? lo : Infinity;
}

export function bossRay(m: Enemy, start: V, dir: V, max: number, eye: V) {
  if (start.distanceToSquared(m.p) > (C.broadPhase + max) ** 2) return Infinity;
  if (!m.contactProfile) return portHit(m, start, dir, max);
  let best = Infinity;
  cast.set(start, dir);
  cast.near = 0;
  cast.far = max;
  surfaces(m, eye, false, (mesh) => {
    hits.length = 0;
    mesh.raycast(cast, hits);
    for (const h of hits) if (h.distance < best) best = cast.far = h.distance;
  });
  hits.length = 0;
  return best;
}

// Closest point on a solid triangle, in metres even for non-uniformly
// scaled limbs. Broad phase rejects whole limbs before scanning triangles.
export function bossNear(
  m: Enemy,
  p: V,
  range: number,
  weapon = false,
  forward?: V,
) {
  if (m.p.distanceToSquared(p) > (C.broadPhase + range) ** 2) return;
  if (!m.contactProfile) {
    const [r, depth] = port(m);
    const q = p.clone().sub(m.p);
    const z = MathUtils.clamp(q.z, -depth, depth);
    q.setZ(0).clampLength(0, r).setZ(z).add(m.p);
    if (
      q.distanceTo(p) > range ||
      (forward && delta.subVectors(q, p).normalize().dot(forward) <= -0.3)
    )
      return;
    return q;
  }
  let best = range * range;
  let point: V | undefined;
  surfaces(m, p, weapon, (mesh) => {
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (
      box
        .copy(g.boundingBox!)
        .applyMatrix4(mesh.matrixWorld)
        .distanceToPoint(p) **
        2 >
      best
    )
      return;
    const v = g.attributes.position;
    // Kit emits expanded, non-indexed triangles.
    for (let i = 0; i < v.count; i += 3) {
      tri.a.fromBufferAttribute(v, i).applyMatrix4(mesh.matrixWorld);
      tri.b.fromBufferAttribute(v, i + 1).applyMatrix4(mesh.matrixWorld);
      tri.c.fromBufferAttribute(v, i + 2).applyMatrix4(mesh.matrixWorld);
      tri.closestPointToPoint(p, near);
      const d = near.distanceToSquared(p);
      if (
        d <= best &&
        (!forward || delta.subVectors(near, p).normalize().dot(forward) > -0.3)
      ) {
        best = d;
        (point ??= new V()).copy(near);
      }
    }
  });
  return point;
}

export function chargeContact(m: Enemy, feet: V) {
  if (m.phase !== "charge" || m.sweepSpent || m.stagger || !m.hp) return;
  const p = feet.clone();
  for (const h of C.samples) {
    p.y = feet.y + h;
    const hit = bossNear(m, p, C.runnerRadius, true);
    if (hit) return hit;
  }
}
// Match the angular and radial span of the rendered energy strip.
export function sweepContact(m: Enemy, feet: V) {
  const profile = m.contactProfile;
  if (
    !profile ||
    m.sweepSpent ||
    m.stagger ||
    !m.hp ||
    m.released > C.active ||
    m.phase !== "recover" ||
    m.attack !== "sweep"
  )
    return;
  const r = profile[1],
    dx = feet.x - m.p.x,
    dz = feet.z - m.p.z,
    d = Math.hypot(dx, dz);
  if (d > r) return;
  const yaw = Math.atan2(m.mark.x - m.p.x, m.mark.z - m.p.z);
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw),
    ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (ahead < 0) return;
  const pose = attackPose(m),
    strike = REALISM_CONFIG.actors.strike;
  const theta =
    (0.5 - MathUtils.clamp(pose.sweep, 0, 1)) *
    pose.side *
    (Math.PI - strike.edgeTravel);
  const y = m.base.p.y + strike.sweepHeight;
  const height = y - feet.y;
  if (
    height > 0 &&
    height < C.runnerHeight &&
    d >= C.edgeInner * r &&
    Math.abs(Math.atan2(across, ahead) - theta) <= strike.edgeTravel / 2
  )
    return new V(feet.x, y, feet.z);
  const probe = feet.clone();
  for (const h of C.samples) {
    probe.y = feet.y + h;
    const hit = bossNear(m, probe, C.runnerRadius, true);
    if (hit) return hit;
  }
}
