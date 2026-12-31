import { favor } from "./favors";
import * as T from "three";
import type { Journey } from "./journey";
import { halo } from "../art/mesh";

// The beacon sits on the actual street or deck. The small hanging diamond
// stays above the speaker's head so it never conceals a face or a hit cue.
export function wayfinder(scene: T.Scene) {
  const root = new T.Group();
  const glow = new T.MeshBasicMaterial({ color: 0xffcd6a, toneMapped: false });
  const marker = new T.Mesh(new T.OctahedronGeometry(0.23), glow);
  const arch = new T.Mesh(new T.TorusGeometry(1.75, 0.045, 6, 44), glow);
  const base = new T.Mesh(
    new T.RingGeometry(1.72, 1.88, 48),
    new T.MeshBasicMaterial({ color: 0xffd57c, side: T.DoubleSide }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.084;
  const disc = new T.Mesh(
    new T.CircleGeometry(1.72, 32),
    new T.MeshBasicMaterial({
      map: halo,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      color: 0x5ee6ff,
      opacity: 0.79,
      depthWrite: false,
      transparent: true,
    }),
  );
  disc.position.y = arch.position.y = 1.79;
  root.add(arch, base, disc, marker);
  scene.add(root);
  return (g: Journey, t: number, eye: T.Vector3) => {
    const job = favor(g);
    const o =
      g.mission ??
      (job?.ready
        ? { here: job.here, kind: "local", point: job.point }
        : undefined);
    root.visible =
      !g.route && !!o && o.here && o.kind !== "hunt" && o.kind !== "seal";
    if (!root.visible || !o) return;
    root.position.copy(o.point);
    const door = o.kind === "depart";
    glow.color.setHex(o.kind === "local" ? 0x73faff : 0xffcd6a);
    arch.visible = base.visible = disc.visible = door;
    root.rotation.y = Math.atan2(eye.x - o.point.x, eye.z - o.point.z);
    marker.position.y = (door ? 3.95 : 2.32) + 0.075 * Math.sin(2.7 * t);
    marker.scale.set(1, 1.53, 1);
    marker.rotation.y = 1.2 * t;
  };
}
