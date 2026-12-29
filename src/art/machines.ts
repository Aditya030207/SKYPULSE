import * as T from "three";
import { Kit, navy, ivory, iron, gold, cyan, red, TAU, glow } from "./mesh";
import { V } from "../game/movement";
import type { Kind } from "../game/levels";
export function machine(type: Kind) {
  const k = new Kit(),
    group = new T.Group(),
    e = new Kit();
  const heavy = type === "Guardian" || type === "Sentinel",
    orb = type === "Warden";
  const hue = orb ? 0xd35bff : red;
  k.rock(navy, 0, 0, 0, 0.74, 0.65, 0.61, 1);
  k.ring(gold, 0, 0, 0.49, 0.39, 0.069);
  k.ring(iron, 0, 0, 0.44, 0.48, 0.092);
  e.rock(hue, 0, 0, 0.53, 0.326, 0.32, 0.19, 1);
  e.ring(0xffd55c, 0, 0, 0.67, 0.214, 0.037);
  for (const s of [-1, 1]) {
    k.rock(ivory, s * 0.45, 0.32, 0.09, 0.44, 0.32, 0.51, 0, s * 0.38);
    if (heavy) {
      k.rock(iron, s * 0.36, -0.64, -0.09, 0.36, 0.38, 0.35, 1);
      k.box(navy, s * 0.41, -1, 0, 0.39, 0.91, 0.43);
      k.rock(ivory, s * 0.39, -1.23, 0.15, 0.39, 0.49, 0.4);
      k.box(iron, s * 0.43, -1.51, 0.15, 0.59, 0.23, 0.78);
      k.rock(gold, s * 0.88, 0.25, 0, 0.55, 0.48, 0.57, 1);
      k.rock(ivory, s * 0.94, 0.46, 0.07, 0.62, 0.42, 0.63);
      k.beam(
        iron,
        new V(s * 0.86, 0.14, 0),
        new V(s * 1.16, -0.61, 0.38),
        0.25,
      );
      k.cyl(navy, s * 1.12, -0.7, 0.36, 0.39, 0.69, 0.76);
      k.cyl(gold, s * 1.12, -0.79, 0.36, 0.4, 0.13);
      e.cyl(red, s * 1.12, -0.97, 0.36, 0.41, 0.064);
    } else if (type === "Drone" || type === "Ravager") {
      const span = type === "Drone" ? 1.27 : 2.8;
      k.beam(
        navy,
        new V(s * 0.39, 0.05, 0),
        new V(s * span, 0.46, -0.48),
        0.39,
        0.07,
      );
      k.rock(iron, s * 0.94, 0.12, -0.13, 0.79, 0.25, 0.68, 0, s * 0.5);
      k.ring(gold, s * 1.17, 0.38, 0, 0.43, 0.073, 1.32);
      e.ring(hue, s * 1.17, 0.38, 0, 0.32, 0.038, 1.32);
      k.beam(
        gold,
        new V(s * 0.44, -0.29, 0),
        new V(s * 0.34, -0.59, 0.64),
        0.11,
        0.64,
      );
    } else
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 10 + (s > 0 ? 0 : Math.PI);
        k.box(iron, Math.cos(a), Math.sin(a), 0, 0.19, 0.51, 0.34, a);
        e.box(
          hue,
          0.86 * Math.cos(a),
          0.86 * Math.sin(a),
          0.05,
          0.04,
          0.44,
          0.26,
          a,
        );
        k.rock(
          gold,
          Math.cos(a) * 1.08,
          Math.sin(a) * 1.08,
          0,
          0.15,
          0.17,
          0.18,
        );
      }
  }
  if (heavy) {
    k.rock(navy, 0, 0.71, 0, 0.39, 0.37, 0.4, 1);
    k.box(ivory, 0, 0.85, 0, 0.68, 0.22, 0.61);
    e.box(red, 0, 0.73, 0.39, 0.43, 0.08, 0.03);
  }
  const light = glow(hue, 1.8);
  light.position.z = 0.78;
  group.add(k.mesh(), e.mesh(false), light);
  return group;
}
export function bracket() {
  const k = new Kit(),
    e = new Kit(),
    g = new T.Group();
  k.ring(navy, 0, 0, 0, 1, 0.14);
  k.ring(gold, 0, 0, 0, 1.16, 0.066);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    k.box(ivory, 1.1 * Math.cos(a), 1.1 * Math.sin(a), 0, 0.6, 0.25, 0.39, a);
  }
  e.ring(cyan, 0, 0, 0, 0.84, 0.084);
  e.rock(cyan, 0, 0, 0, 0.27, 0.39, 0.26);
  g.add(k.mesh(), e.mesh(false), glow(cyan, 3));
  return g;
}
export function terminal() {
  const k = new Kit(),
    e = new Kit(),
    g = new T.Group();
  for (let i = 0; i < 4; i++)
    k.cyl(
      i % 2 ? gold : navy,
      0,
      0.13 + i * 0.21,
      0,
      1 - 0.16 * i,
      0.21,
      0.92,
      8,
    );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.box(
      ivory,
      Math.cos(a) * 0.7,
      0.97,
      Math.sin(a) * 0.7,
      0.31,
      1.13,
      0.31,
      -0.26,
      a,
    );
  }
  e.rock(cyan, 0, 1.46, 0, 0.33, 0.72, 0.33);
  e.ring(cyan, 0, 1, 0, 0.85, 0.03, Math.PI / 2);
  const s = glow(cyan, 2.4);
  s.position.y = 1.45;
  g.add(k.mesh(), e.mesh(false), s);
  return g;
}
