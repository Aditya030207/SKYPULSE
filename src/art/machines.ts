import * as T from "three";
import { Kit, navy, ivory, iron, gold, cyan, red, TAU, glow } from "./mesh";
import { V } from "../game/movement";
import type { Kind } from "../game/levels";
// A ducted scout, a walking cleaver battery, a folding lance and a gravity spindle.
// Every moving part uses the same pivot in the render and contact rigs.
function chassis(type: Kind) {
  const group = new T.Group(),
    frame = new Kit(),
    light = new Kit();
  const heavy = type === "Sentinel";
  const tint = heavy ? cyan : 0xff5122;
  function limb(
    part: Kit,
    name: string,
    x: number,
    y: number,
    z: number,
    weapon = false,
  ) {
    const mesh = part.mesh();
    mesh.position.set(x, y, z);
    mesh.name = name;
    mesh.userData.weapon = weapon;
    group.add(mesh);
  }
  if (heavy) {
    frame.rock(navy, 0, 0.25, 0, 0.83, 0.81, 0.52, 1);
    frame.cyl(iron, 0, -0.27, 0, 0.45, 0.48, 1.23, 8);
    frame.cyl(gold, 0, -0.35, 0, 0.49, 0.085, 1, 8);
    frame.rock(ivory, 0, 1.03, -0.09, 0.45, 0.48, 0.47, 1);
    frame.box(navy, 0, 1.04, 0.29, 0.67, 0.23, 0.22);
    light.box(0xff4721, 0, 1.06, 0.41, 0.5, 0.064, 0.05);
    frame.ring(gold, 0, 0.32, 0.49, 0.32, 0.06);
    light.rock(tint, 0, 0.32, 0.48, 0.26, 0.26, 0.17, 1);
  } else {
    frame.rock(iron, 0, 0, 0, 0.56, 0.4, 0.98, 1);
    frame.ring(ivory, 0, 0, 0.69, 0.39, 0.095);
    frame.cyl(navy, 0, 0, 0.74, 0.34, 0.32, 0.87, 12, Math.PI / 2);
    light.ring(gold, 0, 0, 0.92, 0.214, 0.035);
    light.rock(tint, 0, 0, 0.91, 0.158, 0.158, 0.105, 1);
  }
  for (const s of [-1, 1]) {
    const side = s > 0 ? "R" : "L";
    if (heavy) {
      frame.box(ivory, s * 0.44, 0.48, 0.34, 0.42, 0.63, 0.33, -s * 0.51);
      frame.beam(
        gold,
        new V(0.33 * s, 0.73, 0),
        new V(s * 0.85, 1.64, -0.33),
        0.18,
        0.05,
      );
      const leg = new Kit(),
        arm = new Kit();
      leg.cyl(navy, 0, -0.29, 0, 0.22, 0.74);
      leg.rock(iron, 0, -0.61, 0.07, 0.28, 0.27, 0.28, 1);
      leg.box(ivory, 0, -0.86, 0.02, 0.47, 0.51, 0.5);
      leg.box(navy, 0, -1.05, 0.106, 0.54, 0.26, 0.846);
      leg.box(gold, 0, -0.78, 0.293, 0.38, 0.08, 0.04);
      limb(leg, "Greave" + side, s * 0.35, -0.47, 0);
      arm.rock(ivory, 0, 0, 0, 0.51, 0.38, 0.6, 1);
      arm.cyl(iron, 0, -0.47, 0, 0.197, 0.99);
      arm.cyl(gold, 0, -0.7, 0, 0.32, 0.11);
      arm.cyl(navy, 0, -1.1, 0, 0.34, 0.76, 1.12, 8);
      arm.box(ivory, s * 0.28, -1.11, 0, 0.17, 0.76, 0.59);
      arm.cyl(cyan, 0, -1.49, 0, 0.23, 0.05);
      for (const x of [-1, 1])
        arm.beam(
          gold,
          new V(x * 0.19, -1.26, 0.16),
          new V(x * 0.14, -2.03, 0.41),
          0.11,
          0.14,
        );
      arm.tri(
        new V(s * 0.25, -0.9, 0),
        new V(s * 0.7, -1.78, 0.51),
        new V(s * 0.22, -1.95, 0.4),
        ivory,
      );
      limb(arm, "Gauntlet" + side, s * 0.89, 0.54, 0, true);
    } else {
      const x = s * 1.17;
      frame.beam(iron, new V(0, 0, 0), new V(x, 0.25, -0.25), 0.2, 0.62);
      frame.ring(navy, x, 0.19, -0.18, 0.61, 0.125, 1.57);
      frame.ring(gold, x, 0.26, -0.18, 0.63, 0.038, 1.57);
      frame.beam(
        ivory,
        new V(s * 0.27, 0.13, 0.37),
        new V(s * 0.7, 0.61, -1.39),
        0.22,
        0.14,
      );
      const fan = new Kit();
      fan.cyl(gold, 0, 0, 0, 0.12, 0.21);
      for (let i = 0; i < 3; i++)
        fan.box(iron, 0, 0, 0, 0.99, 0.039, 0.09, 0, (i * Math.PI) / 3, 0.24);
      limb(fan, "Fan" + side, x, 0.19, -0.18);
      frame.cyl(navy, s * 0.54, -0.24, 0.53, 0.145, 1.17, 0.82, 8, 1.57);
      frame.cyl(gold, s * 0.54, -0.24, 0.86, 0.154, 0.13, 1, 8, 1.57);
      light.cyl(tint, s * 0.54, -0.24, 1.12, 0.084, 0.055, 1, 8, 1.57);
    }
  }
  const core = frame.mesh(),
    lamp = glow(tint, 1.5);
  lamp.position.set(0, heavy ? 0.32 : 0, heavy ? 0.68 : 1.06);
  group.add(core, light.mesh(false), lamp);
  return {
    root: group,
    material: core.material as T.MeshStandardMaterial,
    lamp,
  };
}

export { chassis };
export function machine(type: Kind) {
  const k = new Kit(),
    group = new T.Group(),
    e = new Kit();
  const orb = type === "Warden";
  const hue = orb ? 0xd35bff : red;
  k.rock(navy, 0, 0, 0, 0.74, 0.65, 0.61, 1);
  k.ring(gold, 0, 0, 0.49, 0.39, 0.069);
  k.ring(iron, 0, 0, 0.44, 0.48, 0.092);
  e.rock(hue, 0, 0, 0.53, 0.326, 0.32, 0.19, 1);
  e.ring(0xffd55c, 0, 0, 0.67, 0.214, 0.037);
  for (const s of [-1, 1]) {
    k.rock(ivory, s * 0.45, 0.32, 0.09, 0.44, 0.32, 0.51, 0, s * 0.38);
    if (type === "Ravager") {
      const wing = new Kit();
      const root = new V(0, 0, 0.47),
        tip = new V(s * 2.84, 0.41, -1.26);
      for (let j = 0; j < 6; j++) {
        const point = (i: number) =>
          new V(
            s * (2.84 - 0.36 * i),
            0.41 - 0.16 * i,
            -1.26 - 0.68 * Math.sin(i * 0.66),
          );
        wing.tri(root, point(j), point(j + 1), j % 2 ? iron : navy);
        wing.beam(j % 2 ? gold : ivory, root, point(j), 0.079, 0.11);
      }
      wing.beam(gold, root, tip, 0.18, 0.06);
      wing.beam(iron, tip, new V(s * 3.22, 0.88, -1.52), 0.095, 0.01);
      const part = wing.mesh();
      part.name = s === 1 ? "FoilR" : "FoilL";
      part.position.set(s * 0.47, 0.05, -0.13);
      group.add(part);
      k.beam(
        ivory,
        new V(s * 0.34, 0.2, 0.33),
        new V(s * 0.13, -0.18, 1.31),
        0.24,
        0.04,
      );
      k.beam(
        gold,
        new V(s * 0.38, 0, -0.27),
        new V(s * 0.81, -0.2, -2.81),
        0.14,
        0.01,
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
  if (type === "Ravager") {
    // Forward fork, separate from the harmless trailing foils.
    const lance = new Kit();
    for (const s of [-1, 1]) {
      lance.beam(
        ivory,
        new V(s * 0.46, 0, 0.24),
        new V(s * 0.13, 0, 1.84),
        0.17,
        0.06,
      );
      lance.beam(
        gold,
        new V(s * 0.53, 0.04, 0.39),
        new V(s * 0.12, 0.04, 1.75),
        0.073,
        0.15,
      );
    }
    const prongs = lance.mesh();
    prongs.userData.weapon = true;
    group.add(prongs);
  }
  if (orb) {
    for (const s of [-1, 1]) {
      k.beam(iron, new V(0, s * 0.49, 0), new V(0, s * 2.06, 0), 0.43, 0.04);
      e.beam(
        0xc695ff,
        new V(0, s * 0.63, 0.32),
        new V(0, s * 1.85, 0.085),
        0.089,
        0.07,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      k.ring(navy, 0, 0, 0, 1.33, 0.13, 0, 1.18, a + 0.19);
      e.ring(hue, 0, 0, 0.135, 1.33, 0.025, 0, 1.1, a + 0.22);
      k.beam(
        gold,
        new V(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0),
        new V(Math.cos(a) * 1.72, Math.sin(a) * 1.72, 0),
        0.28,
        0.01,
      );
    }
  }
  const light = glow(hue, 1.8);
  light.position.z = 0.78;
  const wings = [...group.children];
  group.clear();
  group.add(k.mesh(), e.mesh(false), light, ...wings);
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

/** Physical objectives above the activation plinth on the new routes. */
export function landmark(action: string) {
  const g = new T.Group(),
    k = new Kit(),
    e = new Kit();
  if (action.includes("bell")) {
    k.cyl(gold, 0, 0, 0, 1, 1.42, 0.56, 16);
    k.cyl(navy, 0, -0.64, 0, 1.1, 0.18, 1, 16);
    k.ring(gold, 0, -0.76, 0, 1.13, 0.086, 1.57);
    k.ring(gold, 0, 0.91, 0, 0.29, 0.07);
    e.rock(cyan, 0, -0.92, 0, 0.25, 0.27, 0.25, 1);
  } else if (/sluice|valve|furnace|crane|cargo|bridge|barrier/.test(action)) {
    k.ring(0xc14922, 0, 0, 0, 1.22, 0.14);
    k.cyl(iron, 0, 0, 0, 0.43, 0.61, 1, 12, 1.57);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      k.beam(
        gold,
        new V(),
        new V(1.45 * Math.cos(a), 1.45 * Math.sin(a), 0),
        0.088,
      );
    }
    e.ring(cyan, 0, 0, 0.33, 0.24, 0.038);
  } else if (/lens|mirror|prism|sun/.test(action)) {
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      k.beam(
        gold,
        new V(Math.cos(a), Math.sin(a), 0),
        new V(1.64 * Math.cos(a), 1.64 * Math.sin(a), 0),
        0.18,
        0.03,
      );
    }
    k.ring(ivory, 0, 0, 0, 1.03, 0.14);
    e.rock(0xffcf52, 0, 0, 0, 0.87, 0.87, 0.27, 1);
  } else {
    k.rock(navy, 0, 0, 0, 0.6, 1.34, 0.6);
    for (const s of [-1, 1]) k.ring(gold, 0, 0, 0, 1.21, 0.082, s * 1.12);
    e.rock(cyan, 0, 0, 0.22, 0.48, 1.08, 0.55);
  }
  g.add(k.mesh(), e.mesh(false));
  return g;
}
