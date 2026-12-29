import * as T from "three";
import { Kit, navy, gold, ivory, iron, red, TAU, glow, cyan } from "./mesh";
import { V } from "../game/movement";
import type { Game } from "../game/game";
function segment(index: number) {
  const g = new T.Group(),
    k = new Kit(),
    e = new Kit();
  k.cyl(navy, 0, 0, 0, 2, 3, 1.03, 12, 1.57);
  k.ring(gold, 0, 0, 1.45, 1.91, 0.17);
  k.ring(iron, 0, 0, -1.38, 2, 0.31);
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10,
      x = Math.cos(a),
      y = Math.sin(a);
    k.box(j % 2 ? ivory : iron, x * 2, y * 2, 0, 0.42, 1.08, 2.4, a, 0, 0.1);
    e.box(cyan, x * 2.24, y * 2.24, 0.32, 0.085, 0.29, 1.01, a);
  }
  k.beam(ivory, new V(0, 2, -0.15), new V(0, 4, -2.4), 0.76, 0.025);
  if (index % 3 === 1)
    for (const s of [-1, 1]) {
      k.beam(gold, new V(s * 1.3, 0, 0), new V(s * 5, 1.4, -4), 0.44, 0.05);
      k.tri(
        new V(s * 1.5, 0, 1),
        new V(s * 5, 1.4, -4),
        new V(s * 1.9, 0, -2),
        0x21879c,
      );
    }
  g.add(k.mesh(), e.mesh(false));
  return g;
}
export function leviathan(game: Game) {
  const root = new T.Group(),
    face = new T.Group(),
    k = new Kit(),
    e = new Kit(),
    fins: T.Group[] = [];
  k.rock(navy, 0, 0, 0, 5.2, 3.4, 4.4, 1);
  k.rock(iron, 0, 0.9, 1, 4.6, 3.1, 3.9, 1);
  k.ring(gold, 0, -0.62, 3.72, 2.38, 0.33);
  k.ring(navy, 0, -0.62, 3.94, 2.1, 0.43);
  e.ring(red, 0, -0.62, 4.32, 1.95, 0.09);
  k.rock(ivory, 0, 2.94, 1, 2.7, 1.67, 4.42);
  k.beam(gold, new V(0, 2.1, 4.1), new V(0, 1.6, 6.9), 0.91, 0.04);
  for (const s of [-1, 1]) {
    k.rock(ivory, s * 2.86, 1.64, 2.3, 2.6, 1.52, 3.4, 1, s * 0.47);
    k.beam(
      navy,
      new V(1.4 * s, 1.52, 5),
      new V(4.1 * s, 2.27, 4.22),
      0.43,
      0.48,
    );
    e.beam(
      0xff4621,
      new V(1.65 * s, 1.5, 5.39),
      new V(4 * s, 2.21, 4.48),
      0.18,
      0.52,
    );
    k.beam(
      gold,
      new V(s * 3.3, 1.84, 1),
      new V(s * 6.94, 5.52, -4.6),
      1.09,
      0.06,
    );
    for (let j = 0; j < 5; j++) {
      k.beam(
        j % 2 ? iron : ivory,
        new V(s * (3.3 + j * 0.39), -0.2, 3 - j * 0.6),
        new V(s * (3.1 + j * 0.86), -3.8, 5 - j * 1.58),
        0.93,
        0.04,
      );
    }
    k.beam(navy, new V(s * 4, 0, 0), new V(s * 7, 0, 2.5), 1.32, 1.42);
    k.ring(gold, 7 * s, 0, 2.62, 2.1, 0.29);
    // Turbine vanes around the siphons and layered whiskers under the jaw.
    for (let j = 0; j < 14; j++) {
      const a = (TAU * j) / 14;
      k.box(
        j % 2 ? iron : ivory,
        7 * s + 1.93 * Math.cos(a),
        1.93 * Math.sin(a),
        2.92,
        0.39,
        0.55,
        0.78,
        a + 0.31,
      );
      e.box(
        cyan,
        7 * s + 1.68 * Math.cos(a),
        1.68 * Math.sin(a),
        3.05,
        0.11,
        0.29,
        0.34,
        a,
      );
    }
    for (let j = 0; j < 3; j++) {
      const a = new V(s * (2.4 + j * 0.53), -0.96, 3.9 - j * 0.62),
        b = new V(s * (7.6 + j * 1.23), -3.5 - j, -0.45);
      k.beam(j === 0 ? gold : ivory, a, b, 0.27, 0.32);
      k.beam(gold, b, new V(b.x + s * 3, b.y + 0.86, -5.1), 0.1, 0.018);
    }
    const flap = new T.Group(),
      w = new Kit(),
      trim = new Kit();
    for (let j = 0; j < 6; j++) {
      const a = new V(0, 0, -j),
        b = new V(s * (16 - j * 1.45), 5.8 - j * 1.65, -7 - j * 1.8),
        c = new V(
          s * (16 - (j + 1) * 1.45),
          5.8 - (j + 1) * 1.65,
          -7 - (j + 1) * 1.8,
        );
      w.beam(j === 0 ? gold : iron, a, b, j === 0 ? 0.82 : 0.4, 0.055);
      w.tri(a, b, c, j % 2 ? 0x228596 : 0x21b8c1);
      w.tri(a, c, new V(0, 0, -j - 1), 0x196c82);
      trim.beam(cyan, a.clone().setY(0.4), b, 0.083, 0.2);
    }
    flap.add(w.mesh(), trim.mesh(false));
    flap.position.set(4 * s, 1, -1);
    fins.push(flap);
    face.add(flap);
  }
  face.add(k.mesh(), e.mesh(false));
  root.add(face);
  const seal = new Kit();
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10;
    seal.box(
      j % 2 ? gold : iron,
      Math.cos(a) * 0.93,
      Math.sin(a) * 0.93,
      0,
      2.1,
      0.67,
      0.53,
      a,
    );
  }
  const shield = seal.mesh();
  face.add(shield);
  shield.position.set(0, -0.62, 4.38);
  const light = glow(red, 8);
  light.position.set(0, -0.6, 4.6);
  face.add(light);
  const tail = Array.from({ length: 19 }, (_, i) => segment(i));
  root.add(...tail);
  return {
    root,
    update: (t: number) => {
      const { boss, phase } = game;
      face.position.copy(boss);
      const attack = game.map.mobs.some(
        (m) =>
          m.active &&
          m.hp &&
          m.phase === "alert" &&
          (m.kind === "Siphon" || m.kind === "Core"),
      );
      light.scale.setScalar(attack ? 10 + 1.5 * Math.sin(t * 24) : 7);
      shield.rotation.z = t;
      shield.visible = phase < 2;
      light.visible = phase === 2;
      for (let i = 0; i < 2; i++)
        fins[i].rotation.z =
          (i ? 1 : -1) *
          (0.24 * Math.sin(t * (phase === 2 ? 3.9 : 2.4)) +
            0.08 +
            (attack ? 0.24 : 0));
      let last = boss;
      tail.forEach((o, i) => {
        const d = i + 1,
          a = d * 0.245 + t * 0.84;
        const target = boss
          .clone()
          .add(
            new V(
              (Math.sin(a) - Math.sin(t * 0.84)) * 12,
              Math.sin(d * 0.39 + t * 2) * d * 0.41 + 2,
              d * (-3.7 + d * 0.093),
            ),
          );
        o.position.copy(target);
        o.lookAt(last);
        o.scale.setScalar(1.48 - i * 0.062);
        last = target;
      });
    },
  };
}
