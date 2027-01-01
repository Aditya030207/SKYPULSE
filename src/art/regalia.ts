import * as T from "three";
import { Kit, navy, gold, ivory, TAU } from "./mesh";
import { stage } from "../game/bosses";
import type { Enemy } from "../game/levels";
import { REALISM_CONFIG } from "../realism";

const B = REALISM_CONFIG.bosses;
// The city renderer reuses its Guardian proxy. Build articulated sets once,
// then select by the current opponent, including after fast travel.
export function regalia(parent: T.Object3D) {
  // Cheek plates peel away from the weak point as the armor breaks.
  const cheeks = [-1, 1].map((sign) => {
    const armor = new Kit();
    armor.beam(
      navy,
      new T.Vector3(0, 0.54, 0),
      new T.Vector3(sign * 0.23, -0.1, 0),
      0.24,
      0.17,
    );
    armor.beam(
      gold,
      new T.Vector3(sign * 0.23, -0.1, 0),
      new T.Vector3(0, -0.57, 0),
      0.16,
      0.02,
    );
    armor.box(ivory, sign * 0.14, 0.18, 0.13, 0.22, 0.64, 0.14, sign * 0.34);
    const panel = armor.mesh();
    parent.add(panel);
    return { panel, sign };
  });
  const sets = Array.from({ length: 4 }, (_, kind) => {
    const pair = [-1, 1].map((side) => {
      const k = new Kit(),
        light = new Kit();
      const point = (x: number, y: number, z = 0) =>
        new T.Vector3(side * x, y, z);
      const blade = (x: number, y: number, u: number, v: number, w: number) => {
        k.beam(navy, point(x, y), point(u, v), w, 0.03);
        k.beam(gold, point(x, y, 0.05), point(u, v, 0.05), w * 0.75, 0.02);
        light.beam(0xffffff, point(x, y, w), point(u, v, 0.08), w * 0.3, 0.01);
      };
      if (kind === 0) {
        for (let j = 0; j < 4; j++)
          blade(0, -j * 0.2, 1.64 - j * 0.22, 1.21 - j * 0.56, 0.19);
      } else if (kind === 1) {
        k.ring(gold, side * 0.46, 0.61, 0, 0.73, 0.08);
        light.ring(0xffffff, side * 0.46, 0.61, 0.09, 0.59, 0.038);
        for (let j = 0; j < 5; j++) {
          const a = (j * Math.PI) / 4;
          blade(
            0.46 + 0.68 * Math.sin(a),
            0.61 + 0.68 * Math.cos(a),
            0.46 + 1.08 * Math.sin(a),
            0.61 + 1.08 * Math.cos(a),
            0.1,
          );
        }
      } else if (kind === 2) {
        for (const x of [0.24, 0.85]) {
          k.box(navy, side * x, 0.26, 0, 0.58, 1.52, 0.78);
          k.box(ivory, side * x, 1, 0, 0.66, 0.25, 0.86);
          for (let j = 0; j < 4; j++)
            light.box(0xffffff, side * x, j * 0.26, 0.41, 0.42, 0.1, 0.03);
          k.ring(gold, side * x, 1, 0.48, 0.21, 0.055);
        }
      } else {
        blade(0, 0, 0.56, 1.15, 0.25);
        blade(0.56, 1.1, 0.36, 2.12, 0.17);
        blade(0.43, 0.83, 1.22, 1.56, 0.16);
        blade(0.12, 0.29, 1.24, 0.62, 0.16);
      }
      const pivot = new T.Group(),
        trim = light.mesh(false);
      pivot.position.set(side * 0.8, 0.69, -0.57);
      pivot.add(k.mesh(), trim);
      parent.add(pivot);
      return { side, pivot, trim };
    });
    return pair;
  });
  return (
    m: Enemy,
    t: number,
    wind: number,
    down: number,
    reduced: boolean,
  ) => {
    const phase = stage(m);
    for (const { panel, sign } of cheeks) {
      panel.visible = !!m.style;
      if (!m.style) continue;
      const open = (phase - 1) * 0.12 + wind * 0.1;
      panel.position.set(sign * (0.49 + open), 0.05, 0.68);
      panel.rotation.z = sign * (open + m.style.spread * 0.28);
      panel.material.color.set(m.style.color);
    }
    sets.forEach((pair, index) =>
      pair.forEach(({ pivot, side, trim }) => {
        pivot.visible = m.style?.crest === index;
        if (!pivot.visible || !m.style) return;
        const charge =
          m.specialTime > 0
            ? Math.sin((Math.PI * m.specialTime) / B.displayTime)
            : 0;
        pivot.scale.set(1, 0.86 + m.style.spread * 0.25, 1);
        pivot.rotation.z =
          side *
          (m.style.spread * 0.38 -
            down -
            B.flare * (phase - 1 + wind + charge) * 0.52);
        pivot.rotation.x = reduced
          ? 0
          : 0.08 * Math.sin(t * phase + side) + wind * B.flare;
        trim.material.color
          .set(phase === 3 ? 0xff562b : m.style.color)
          .multiplyScalar(1 + wind + charge);
      }),
    );
  };
}

export function stormCrown(face: T.Group) {
  const kit = new Kit();
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const p = (r: number, z: number) =>
      new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
    kit.beam(gold, p(3.8, 0), p(i % 2 ? 4.6 : 5.8, -0.48), 0.32, 0.025);
    kit.beam(0xff6324, p(3.6, 0.14), p(i % 2 ? 4.55 : 5.6, -0.3), 0.16, 0.012);
  }
  kit.ring(0xff8538, 0, 0, 0, 3.78, 0.064);
  const corona = kit.mesh(false);
  face.add(corona);
  corona.position.z = 4.3;
  return (t: number, open: number, core: Enemy) => {
    corona.visible = open > 0 && core.hp > 0;
    const final = stage(core) === 3;
    corona.rotation.z = t * B.spin;
    corona.scale.setScalar(open * (final ? 1.75 : 1.25));
    corona.material.color.set(final ? 0xff7540 : ivory);
  };
}
