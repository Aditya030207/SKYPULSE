import { skins } from "./loadout";
import * as T from "three";
import { V, clamp } from "../game/movement";
import { Kit, gold, cyan, navy, ivory, TAU, glow, halo } from "../art/mesh";
import { rng } from "./kingdom";
import type { Journey } from "./journey";

// Air ferries orbit the palace with the gondola and sails in one mesh.
function airship() {
  const kit = new Kit();
  kit.rock(ivory, 0, 0, 0, 4.5, 4.5, 12, 1);
  kit.rock(0x20475a, 0, -0.73, 0, 4.42, 3.94, 12.03, 1);
  for (let i = -3; i <= 3; i++)
    kit.ring(
      gold,
      0,
      0,
      i * 2.7,
      4.45 * Math.sqrt(1 - ((i * 2.7) / 12) ** 2),
      0.119,
    );
  for (const side of [-1, 1]) {
    for (const z of [-4, 4])
      kit.beam(
        gold,
        new V(3.86 * side, -1.62, z),
        new V(1.58 * side, -6.4, z),
        0.092,
      );
    kit.box(navy, 3 * side, 0.6, 10, 4.5, 0.37, 4, 0.51 * side);
    kit.box(gold, 3 * side, 0.6, 11.3, 4.5, 0.48, 0.44, 0.51 * side);
    kit.cyl(navy, side * 1.89, -6.22, 3.5, 0.88, 3, 1, 10, 1.57);
    kit.ring(cyan, side * 1.89, -6.22, 5.04, 0.8, 0.14);
  }
  kit.box(navy, 0, -6.3, 0, 3, 1.91, 10);
  kit.box(gold, 0, -5.46, 0, 3.53, 0.29, 10.42);
  for (let j = -4; j <= 4; j++) kit.box(0xffbd65, 0, -6.17, j, 3.1, 0.64, 0.63);
  kit.box(0x90412b, 0, 1.6, 10, 0.41, 8, 4);
  return kit.mesh();
}
export function skies(scene: T.Scene) {
  const ship = airship(),
    fleet = Array.from({ length: 13 }, (_, i) => {
      const m = i ? ship.clone() : ship;
      m.scale.setScalar(i % 2 ? 0.86 : 1.29);
      scene.add(m);
      return m;
    });
  const stars = new T.BufferGeometry(),
    r = rng(181);
  const coords = new Float32Array(420 * 3);
  for (let i = 0; i < coords.length; i++) coords[i] = (r() - 0.5) * 82;
  stars.setAttribute("position", new T.BufferAttribute(coords, 3));
  const dust = new T.Points(
    stars,
    new T.PointsMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      color: 0xffe587,
      size: 0.24,
      opacity: 0.94,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(dust);
  const plumes = [-1, 1].map(() => {
    const plume = glow(0x48eaff, 0.68),
      jet = new T.Mesh(
        new T.CylinderGeometry(0.043, 0.006, 1, 7),
        new T.MeshBasicMaterial({
          color: 0x65faff,
          transparent: true,
          opacity: 0.74,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
    scene.add(plume, jet);
    return { plume, jet };
  });
  const up = new V(0, 1, 0);
  return (
    g: Journey,
    t: number,
    joints: Record<string, T.Object3D>,
    reduced: boolean,
  ) => {
    const { p, v, ground, glide } = g.r;
    fleet.forEach((m, i) => {
      const a = (i * TAU) / 13 + t * (i % 2 ? 0.043 : -0.025),
        rad = 117 + 55 * i;
      m.position.set(
        Math.cos(a) * rad,
        113 + (i % 4) * 21 + Math.sin(a * 3) * 3,
        Math.sin(a) * rad,
      );
      m.rotation.set(0, -a + (i % 2 ? Math.PI : 0), Math.sin(a * 3) * 0.086);
    });
    dust.visible = !reduced;
    dust.position.set(
      Math.round(p.x / 40) * 40,
      Math.round(p.y / 40) * 40,
      Math.round(p.z / 40) * 40,
    );
    dust.rotation.y = 0.028 * t;
    plumes.forEach(({ plume, jet }, i) => {
      plume.visible = jet.visible =
        !reduced && !ground && (g.r.speed > 18 || glide) && !g.r.wall;
      if (!jet.visible) return;
      jet.material.color.set(skins[g.data.profile.skin].light);
      plume.material.color.copy(jet.material.color);
      const a = joints[i ? "shinR" : "shinL"].localToWorld(
        new V(0, -0.29, 0.09),
      );
      plume.position.copy(a);
      const dir = v.clone().normalize();
      const len = clamp(v.length() * 0.038, 0.3, 2.16);
      jet.position.copy(a).addScaledVector(dir, -len * 0.5);
      jet.scale.y = len;
      jet.quaternion.setFromUnitVectors(up, dir);
    });
  };
}
