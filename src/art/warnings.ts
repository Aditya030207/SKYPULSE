import { REALISM_CONFIG } from "../realism";
import * as T from "three";
import { muzzle } from "../game/bossContact";
import { blastRadius, volley } from "../game/combat";
import type { Enemy } from "../game/levels";
import { V } from "../game/movement";

// One shared projector for both campaigns and street encounters. Use the
// committed simulation mark so the preview cannot swivel after a dodge.
export function warning() {
  const root = new T.Group(),
    axis = new V(0, 1, 0),
    dir = new V(),
    ray = new V();
  const mat = new T.MeshBasicMaterial({
    color: 0xff9f43,
    transparent: true,
    opacity: 0.68,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const beam = new T.CylinderGeometry(0.029, 0.021, 1, 5);
  const paths = REALISM_CONFIG.bosses.barrage.map(() => new T.Mesh(beam, mat));
  const ring = new T.Mesh(new T.RingGeometry(0.96, 1, 64), mat);
  const arc = new T.Mesh(new T.RingGeometry(0.92, 1, 48, 1, 0, Math.PI), mat);
  root.add(...paths, ring, arc);
  return {
    root,
    update(m?: Enemy) {
      root.visible = !!m && m.active && m.hp > 0 && m.phase === "alert";
      if (!root.visible || !m) return;
      const committed = m.clock <= REALISM_CONFIG.minions.muzzleLead;
      mat.color.set(committed ? 0xff4a27 : 0xffb349);
      mat.opacity = 0.45 + 0.44 * (1 - m.clock / m.warning);
      const sweep = m.attack === "sweep",
        blast = m.attack === "blast" || m.attack === "slam";
      ring.visible = blast;
      arc.visible = sweep;
      dir.subVectors(m.mark, m.p);
      if (sweep) {
        arc.rotation.set(-Math.PI / 2, 0, Math.atan2(-dir.x, -dir.z), "YXZ");
        arc.scale.setScalar(
          m.contactProfile?.[1] ?? REALISM_CONFIG.actors.strike.sweepRadius,
        );
        arc.position.copy(m.p).setY(m.base.p.y + 0.09);
      } else if (blast) {
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(m.mark);
        ring.position.y += 0.11;
        ring.scale.setScalar(m.attack === "slam" ? 2.1 : blastRadius(m));
      }
      const angles = m.attack === "volley" ? volley(m) : [0];
      for (const [i, line] of paths.entries()) {
        line.visible = !sweep && !blast && i < angles.length;
        if (!line.visible) continue;
        const from = muzzle(m, angles[i]);
        ray.subVectors(m.mark, from).applyAxisAngle(axis, angles[i]);
        line.position.copy(from).addScaledVector(ray, 0.5);
        const width = m.attack === "dive" ? 2.24 : 1;
        line.scale.set(width, ray.length(), width);
        line.quaternion.setFromUnitVectors(axis, ray.normalize());
      }
    },
  };
}
