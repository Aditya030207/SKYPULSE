import { REALISM_CONFIG } from "../realism";
import * as T from "three";
import { type Combat, waveRadius } from "../game/combat";
import { glow, Kit, TAU } from "./mesh";
import { V, clamp } from "../game/movement";

function circle(inner: number, color: number, arc = TAU) {
  const ring = new T.Mesh(
    new T.RingGeometry(inner, 1, 80, 1, 0, arc),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export function slashTrail() {
  const pivot = new T.Group();
  const S = REALISM_CONFIG.actors.strike;
  // The rim marks reach. The bright moving segment deals damage. Local +Z
  // is forward, and the attack warning uses this same half-disc.
  const rim = circle(0.97, 0xfff4bd, Math.PI);
  const flare = circle(0.88, 0xff682a, Math.PI);
  const blade = circle(
    REALISM_CONFIG.bosses.contact.edgeInner,
    0xffd270,
    S.edgeTravel,
  );
  const tip = glow(0xffac48, 1);
  for (const mesh of [rim, flare, blade]) mesh.userData.decorative = true;
  pivot.add(rim, flare, blade, tip);
  pivot.rotation.y = Math.PI;
  return {
    pivot,
    update(
      phase: number,
      power: number,
      sign: number,
      scale: number,
      height: number,
      radius?: number,
    ) {
      pivot.visible = power > 0;
      if (!power) return;
      pivot.scale.setScalar((radius ?? S.sweepRadius) / scale);
      pivot.position.y = (S.sweepHeight - height) / scale;
      const p = clamp(phase, 0, 1);
      const angle = (sign > 0 ? 1 - p : p) * (Math.PI - S.edgeTravel);
      blade.rotation.z = angle;
      blade.material.opacity = power * (radius ? 0.74 : 0.46);
      const head = angle + S.edgeTravel / 2;
      tip.position.set(Math.cos(head), 0, -Math.sin(head));
      tip.scale.setScalar(power * S.armDrive);
      rim.material.opacity = power * (radius ? 0.22 : 1);
      flare.material.opacity = (radius ? 0.12 : 0.8) * power;
    },
  };
}

// Fixed pool for the two game modes. A blast has a stationary outer limit
// and a contracting fuse. A shockwave's leading edge is the actual hit test.
export function strikes(fight: Combat) {
  const root = new T.Group();
  const pool = Array.from({ length: REALISM_CONFIG.bosses.zonePool }, () => {
    const group = new T.Group(),
      rim = circle(0.956, 0xff4923),
      fuse = circle(0.966, 0xffce72),
      core = glow(0xff9624, 1);
    const k = new Kit();
    let prev = new V();
    for (let j = 1; j <= 14; j++) {
      const point = new V(
        Math.sin(j * 5.11) * 0.48,
        j * 1.3,
        Math.cos(3.2 * j) * 0.25,
      );
      k.beam(0xffefb7, prev, point, 0.113, 0.78);
      prev = point;
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18;
      k.beam(
        0xff993d,
        new V(0, 0.24, 0),
        new V(2.8 * Math.cos(a), 0.58 + (i % 4) * 0.37, 2.8 * Math.sin(a)),
        0.09,
        0.02,
      );
    }
    const bolt = k.mesh(false);
    group.add(rim, fuse, bolt, core);
    root.add(group);
    return { group, rim, fuse, bolt, core };
  });
  // Trigger on accepted damage only. Freeze the point in world space so
  // sparks stay at the collision even if the runner dashes away.
  const impact = new T.Group();
  const flash = glow(0xffedbd, 1);
  const spokes = new Kit();
  for (let i = 0; i < 10; i++) {
    const angle = (i * TAU) / 10;
    const v = new V(Math.cos(angle), Math.sin(angle), Math.sin(angle * 3));
    spokes.beam(
      i % 2 ? 0xffad37 : 0xfff8df,
      v.clone().multiplyScalar(0.34),
      v,
      0.038,
      0.004,
    );
  }
  const shards = spokes.mesh(false);
  impact.add(flash, shards);
  root.add(impact);
  function update() {
    const I = REALISM_CONFIG.actors.impact;
    const u = (I.hurtTime - fight.hurt) / I.burstTime;
    impact.visible = fight.hurt > 0 && u >= 0 && u < 1;
    if (impact.visible) {
      impact.position.copy(fight.contactPoint);
      impact.rotation.y = -fight.direction;
      flash.scale.setScalar(I.burstRadius * 2 * (1 - u) ** 2);
      shards.scale.setScalar(I.burstRadius * (1 - u * u));
      shards.position.y = I.burstRadius * u * (1 - u);
    }

    pool.forEach(({ group, rim, fuse, bolt, core }, i) => {
      const z = fight.zones[i] ?? fight.impacts[i - fight.zones.length];
      group.visible = !!z;
      if (!z) return;
      group.position.copy(z.p).y += 0.12;
      const pulse = 0.74 + 0.25 * Math.cos(25 * z.t);
      const blast = !z.wave && z.t <= 0;
      const decay = blast ? clamp(1 + z.t / 0.32, 0, 1) : 1;
      const radius = z.wave ? Math.max(0.5, waveRadius(z)) : z.r;
      rim.scale.setScalar(radius);
      rim.material.opacity = (blast || z.wave ? 1 : pulse) * decay;
      fuse.scale.setScalar(
        z.wave
          ? radius * 0.98
          : radius *
              (blast ? 1 - decay : Math.max(0.08, z.t / (z.duration ?? 1.45))),
      );
      fuse.material.opacity = 0.98 * decay;
      fuse.position.y = z.wave ? 0.32 : 0.04;
      bolt.visible = blast;
      if (blast) bolt.scale.set(decay, decay * decay, decay);
      core.visible = !z.wave || z.t > 0;
      core.scale.setScalar(blast ? 7 * decay : 1.3 * pulse);
      core.position.y = blast ? 1 : 0.27;
    });
  }
  return { root, update };
}
