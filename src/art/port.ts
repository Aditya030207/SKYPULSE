import * as T from "three";
import { Kit, navy, iron, gold, ivory, cyan, TAU, glow } from "./mesh";
import { type Deck, V } from "../game/movement";
import type { Game } from "../game/game";
const rust = 0xb54c1b;
function cargo(k: Kit, x: number, y: number, z: number, c: number) {
  k.box(c, x, y + 1, z, 2.2, 2, 2);
  for (let s of [-1, 1]) {
    k.box(iron, x + s, y + 1, z, 0.18, 2.22, 2.2);
    k.box(iron, x, y + 1 + s, z, 2.18, 0.13, 2.1);
    k.box(navy, x, y + 1, z + 1, 0.16, 2.64, 0.11, s * 0.77);
  }
  k.box(gold, x, y + 1, z + 1.1, 0.39, 0.42, 0.09);
}
function crane(k: Kit, x: number, y: number, z: number, s: number) {
  k.cyl(navy, x, y + 1, z, 2.3, 2, 0.86);
  for (let a of [-1, 1]) {
    k.box(rust, x + a * 0.88, y + 6, z, 0.48, 10, 0.65);
    k.box(gold, x + s * 3.5, y + 11 + a * 0.65, z, 15, 0.38, 0.65);
    k.beam(navy, new V(x, y + 14, z), new V(x + 8 * s, y + 11.5, z), 0.095);
    k.beam(
      navy,
      new V(x + 9 * s + a * 0.8, y + 11, z),
      new V(x + 9 * s + a * 0.8, y + 6, z),
      0.055,
    );
  }
  k.box(navy, x, y + 12, z, 1, 5, 1);
  k.box(iron, x - 3 * s, y + 10.3, z, 2.2, 3, 2.4);
  for (let i = 0; i < 7; i++) {
    k.box(
      iron,
      x,
      y + i * 1.32 + 2,
      z,
      0.2,
      2.14,
      0.4,
      (i % 2 ? 1 : -1) * 0.85,
    );
    k.box(iron, x - 2.3 * s + i * 1.97 * s, y + 11, z, 0.24, 2.31, 0.51, 0.91);
  }
  cargo(k, x + 9 * s, y + 4, z, rust);
}
export function dock(k: Kit, b: Deck, i: number) {
  const { w, d } = b;
  k.box(navy, 0, -0.45, 0, w * 2, 0.92, d * 2);
  for (let x = -w + 1; x < w; x += 2)
    for (let z = -d + 1; z < d; z += 2)
      k.box(iron, x, -0.09, z, 1.94, 0.3, 1.94);
  for (let s of [-1, 1]) {
    k.box(gold, s * 3, 0.069, 0, 0.17, 0.03, d * 2);
    k.box(navy, s * (w - 0.7), -0.25, 0, 1.35, 0.9, d * 2);
    for (let j = 0; j < 10; j++) {
      k.box(rust, w * s, -1, -d + 1 + j * d * 0.2, 0.44, 1.24, 1.1);
      k.box(
        gold,
        3.8 * s,
        0.075,
        -d + 1 + j * d * 0.2,
        0.24,
        0.03,
        0.9,
        0,
        -0.6,
      );
    }
    if (i !== 1) {
      for (let j = 0; j < 3; j++)
        k.cyl(
          j === 1 ? gold : iron,
          s * (w + 1),
          j * 2 + 1,
          -d * 0.72,
          1.26,
          2,
          1,
          12,
        );
      k.cyl(navy, s * (w + 1), 7, -d * 0.72, 0.86, 3);
      k.cyl(gold, s * (w + 1), 8.5, -d * 0.72, 1, 0.33);
    } else {
      k.cyl(rust, s * (w - 0.2), 1, 0, 0.56, 19);
      k.cyl(iron, s * (w - 0.2), 0, 0, 1, 2);
    }
  }
  if (i !== 1) {
    crane(k, -w - 2, 0, 1, 1);
    cargo(k, w - 3, 0, d - 2, rust);
  }
}
export function patrol(g: Pick<Game, "map">) {
  const hull = new T.Group(),
    k = new Kit(),
    e = new Kit(),
    parts: T.Group[] = [];
  // Tapered ribs under the open flight deck.
  for (let i = -9; i <= 9; i++) {
    const z = i * 1.94,
      h = 1 - Math.pow(Math.abs(i) / 10, 3) * 0.72;
    k.box(navy, 0, -2.88, z, 20.3 * h, 5.2 * h, 2.1);
    k.box(iron, 0, -4.52, z, 14.1 * h, 3.2 * h, 2);
    k.box(i % 2 ? gold : navy, 0, -6.2 * h, z, 7.4 * h, 1.2, 1.84);
    for (const s of [-1, 1]) {
      k.box(
        i % 4 === 0 ? gold : iron,
        s * 9.72 * h,
        -2.94,
        z,
        0.85,
        4.7 * h,
        1.8,
        -s * 0.36,
      );
      e.box(cyan, s * 10.15 * h, -2.48, z, 0.24, 0.18, 1.42);
    }
  }
  k.box(navy, 0, -0.68, 0, 20.18, 1.28, 30.2);
  for (let i = -7; i <= 7; i++) {
    k.box(i % 2 ? 0x627080 : 0x505d6b, 0, -0.13, i * 2, 19.93, 0.31, 1.96);
    for (let s of [-1, 1]) {
      k.box(gold, s * 3, 0.045, i * 2, 0.22, 0.04, 1.8);
      if (Math.abs(i) < 6) {
        k.box(navy, s * 9.8, 0.53, i * 2, 0.18, 1.32, 0.18);
        k.box(gold, s * 9.8, 1.17, i * 2, 0.155, 0.155, 2.02);
      }
    }
  }
  for (let s of [-1, 1]) {
    k.box(iron, 7 * s, 3.15, 13, 0.56, 6.34, 0.83, s * 0.14);
    k.box(gold, 6 * s, 6, 13, 2.35, 0.55, 0.84);
    for (let i = 0; i < 3; i++)
      cargo(k, s * 8.5, 0, 3 + i * 2.46, i === 1 ? navy : rust);
    k.cyl(iron, s * 6, 0.22, -7, 1.56, 0.45, 0.8);
    k.box(navy, s * 10.1, 2.75, -11, 1.1, 8, 3.56, 0, 0, -0.38);
    k.box(gold, s * 10.1, 5.95, -12.27, 1.19, 1.2, 3.6, 0, 0, -0.38);
    for (let i = 0; i < 3; i++) {
      const x = s * 11.1,
        z = 9.8 - 9.8 * i;
      k.cyl(iron, x, -2, z, 2.1, 6.36, 0.92, 16, 1.57);
      for (let j = 0; j < 6; j++)
        k.ring(j % 2 ? navy : gold, x, -2, z - 2 + j * 0.86, 2.09, 0.16);
      k.cyl(navy, x, -2, z + 3.21, 2.02, 0.34, 0.86, 16, 1.57);
      e.ring(cyan, x, -2, z + 3.45, 1.36, 0.16);
      const fan = new Kit(),
        part = new T.Group();
      for (let a = 0; a < 6; a++)
        fan.box(
          ivory,
          Math.cos((a * TAU) / 6) * 0.78,
          Math.sin((a * TAU) / 6) * 0.78,
          0,
          1.27,
          0.29,
          0.21,
          (a * TAU) / 6 + 0.24,
        );
      const jet = glow(cyan, 5);
      part.add(fan.mesh(), jet);
      part.position.set(x, -2, z + 3.46);
      parts.push(part);
      hull.add(part);
    }
  }
  hull.add(k.mesh(), e.mesh(false));
  return {
    hull,
    update: (t: number) => {
      for (let j = 0; j < 6; j++) {
        const disabled = !g.map.mobs[3 + Math.floor(j / 3)].hp;
        parts[j].rotation.z = t * (disabled ? 1 : 10);
        parts[j].children[1].visible = !disabled;
      }
    },
  };
}
