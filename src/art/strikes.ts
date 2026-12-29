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
  const rim = circle(0.962, 0xfff4bd, 1.95);
  const flare = circle(0.895, 0xff682a, 1.8);
  flare.position.y = -0.048;
  pivot.add(rim, flare);
  return {
    pivot,
    update(phase: number, power: number, sign: number, scale: number) {
      pivot.visible = power > 0;
      if (!power) return;
      pivot.scale.setScalar(4.45 / scale);
      pivot.rotation.y = (phase - 0.5) * -1.45 * sign + 3.74;
      pivot.position.y = -0.68;
      rim.material.opacity = power;
      flare.material.opacity = 0.8 * power;
    },
  };
}

// Fixed pool for the two game modes. A blast has a stationary outer limit
// and a contracting fuse. A shockwave's leading edge is the actual hit test.
export function strikes(fight: Combat) {
  const root = new T.Group();
  const pool = Array.from({ length: 8 }, () => {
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
  function update() {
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
          : radius * (blast ? 1 - decay : Math.max(0.08, z.t / 1.45)),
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
