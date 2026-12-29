import { hasWall } from "../game/levels";
import { dock } from "./port";
import * as T from "three";
import { Kit, ivory, iron, navy, gold, cyan, rand, TAU } from "./mesh";
import { type Deck, V } from "../game/movement";
const stone = 0xccbd94,
  grass = 0x89bd41;
function tree(
  k: Kit,
  x: number,
  y: number,
  z: number,
  h: number,
  r: () => number,
  autumn = false,
  far = false,
) {
  const trunk = 0x674330,
    a = new V(x, y - 0.2, z),
    b = new V(x + h * 0.08, y + 0.45 * h, z);
  k.beam(trunk, a, b, h * 0.079, 0.58);
  for (let j = 0; j < (far ? 4 : 8); j++) {
    const rad = r() * TAU,
      l = 0.12 + r() * 0.3,
      c = b
        .clone()
        .add(
          new V(
            Math.cos(rad) * l,
            0.49 - l * 0.67 + r() * 0.14,
            Math.sin(rad) * l,
          ).multiplyScalar(h),
        );
    k.beam(trunk, b, c, 0.042 * h, 0.24);
    const f = h * (0.16 + r() * 0.14);
    k.rock(
      autumn ? 0xd66021 : 0x317338,
      c.x,
      c.y,
      c.z,
      f,
      0.64 * f,
      f,
      far ? 0 : 1,
      rad,
    );
    if (!far) {
      k.rock(
        autumn ? 0xffa02c : 0x77a930,
        c.x,
        c.y + 0.24 * f,
        c.z,
        f * 0.92,
        0.61 * f,
        f * 0.9,
        1,
        rad,
      );
      for (let i = 0; i < 19; i++) {
        const u = r() * TAU,
          d = f * r(),
          v = c
            .clone()
            .add(new V(Math.cos(u) * d, f * 0.67 - d * 0.42, Math.sin(u) * d));
        k.rock(
          autumn ? 0xf7972b : [0x509b36, 0x93c83c, 0x72b334][i % 3],
          v.x,
          v.y,
          v.z,
          f * 0.35,
          f * 0.24,
          f * 0.31,
          0,
          u,
        );
      }
    }
  }
}
function pillar(
  k: Kit,
  x: number,
  y: number,
  z: number,
  h: number,
  r: number,
  c: number,
) {
  k.box(c, x, y + h * 0.5, z, r * 1.5, h, r * 1.5);
  k.box(stone, x, y + h * 0.55, z + r * 0.78, r * 0.74, h * 0.67, r * 0.13);
  k.box(gold, x, y + h * 0.52, z + r * 0.88, r * 0.16, h * 0.52, r * 0.11);
  for (const [a, w, b] of [
    [0, 2.5, c],
    [0.08, 2.1, stone],
    [0.15, 1.88, gold],
    [0.82, 1.72, gold],
    [0.9, 2, c],
    [1, 2.26, c],
  ])
    k.box(b, x, y + h * a, z, r * w, r * 0.35, r * w);
}
function flag(
  k: Kit,
  x: number,
  y: number,
  z: number,
  h: number,
  color: number,
) {
  k.box(gold, x, y, z, h * 0.52, 0.09, 0.15);
  const w = h * 0.19;
  k.box(color, x, y - h * 0.44, z, w * 2, h * 0.87, 0.06);
  for (const s of [-1, 1]) {
    k.tri(
      new V(x + s * w, y - h * 0.43, z),
      new V(x, y - h * 0.84, z),
      new V(x + s * w, y - h, z),
      color,
    );
    k.box(
      gold,
      x + s * w * 0.87,
      y - h * 0.45,
      z + 0.039,
      0.035,
      h * 0.87,
      0.025,
    );
    k.box(ivory, x, y - h * 0.41, z + 0.05, 0.05, h * 0.26, 0.02, s * 0.6);
  }
  k.ring(ivory, x, y - h * 0.4, z + 0.07, h * 0.083, h * 0.009);
}
export function arch(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  c = ivory,
) {
  for (const s of [-1, 1]) pillar(k, x + s * w, y, z, w * 1.16, w * 0.24, c);
  for (let j = 0; j < 17; j++) {
    const a = (Math.PI * (j + 0.5)) / 17;
    k.box(
      j === 8 ? gold : c,
      x + Math.cos(a) * w,
      y + 1.16 * w + Math.sin(a) * w,
      z,
      w * 0.36,
      w * 0.18,
      w * 0.38,
      a,
    );
  }
  k.ring(gold, x, y + 1.16 * w, z, w * 0.84, w * 0.036, 0, Math.PI);
  k.ring(cyan, x, y + 2.14 * w, z + w * 0.21, w * 0.14, w * 0.03);
  k.ring(gold, x, y + 2.14 * w, z + w * 0.19, w * 0.21, w * 0.045);
  flag(k, x - w, y + w, z + w * 0.32, w * 0.84, 0xc84a1f);
}
function ground(
  k: Kit,
  w: number,
  d: number,
  r: () => number,
  region: number,
  far: boolean,
) {
  const c =
    region === 2
      ? 0x413557
      : region === 3
        ? ivory
        : region === 1
          ? iron
          : grass;
  const rock = region === 2 ? 0x322942 : 0x777678;
  const xs = [-1, -0.87, 0.86, 1, 1, 0.88, -0.89, -1],
    zs = [-0.85, -1, -1, -0.88, 0.86, 1, 1, 0.89];
  for (let i = 0; i < 8; i++) {
    const a = new V(xs[i] * w, 0, zs[i] * d),
      b = new V(xs[(i + 1) % 8] * w, 0, zs[(i + 1) % 8] * d);
    k.tri(new V(), b, a, c, 0.87);
    if (!far) {
      // Jolt uses a rectangular deck. Fill its clipped corners and make
      // the boundary visible even when a waterfall is in front of it.
      if (a.x !== b.x && a.z !== b.z) {
        const corner = new V(Math.sign(a.x) * w, 0, Math.sign(a.z) * d);
        k.tri(a, b, corner, c);
      }
    }
    k.tri(a, b, new V(0, -1.65 * w, 0), rock, 0.34);
    const n = far ? 2 : 6;
    for (let j = 0; j < n; j++) {
      const p = a.clone().lerp(b, j / n),
        size = w * (0.09 + r() * 0.12);
      k.rock(
        rock,
        p.x * 0.94,
        -size * (far ? 1.6 : 2.06),
        p.z * 0.94,
        size * 1.38,
        size * 1.87,
        size * 1.38,
        0,
        r(),
      );
      if (!far) {
        const l = size * 1.42;
        k.rock(
          region === 0 ? 0x717674 : rock,
          p.x * 0.955,
          -l * 1.19,
          p.z * 0.955,
          size * 0.88,
          l * 1.06,
          size,
          0,
          r(),
        );
      }
      if (far)
        k.rock(c, p.x, -0.45, p.z, size, 0.49 + r() * 0.28, size, 0, r());
      else
        k.rock(
          c,
          p.x * 0.91,
          -0.56,
          p.z * 0.91,
          size * 0.67,
          0.43 + r() * 0.09,
          size * 0.67,
          0,
          r() * 0.35,
        );
      if (!far) {
        for (let j = 0; j < 3; j++) {
          const f = 0.43 + r() * 0.54,
            y = -2.15 - size * f - r() * w * 0.65;
          const x = p.x * (1 + y / (w * 3.8)) + 0.55 * Math.cos(j * 2),
            z = p.z * (1 + y / (w * 3.8)) + 0.59 * Math.sin(j * 2);
          k.rock(
            region === 2 ? 0x382546 : [0x485365, 0x707677, 0x92918a][j],
            x,
            y,
            z,
            size * f,
            1.45 + f * size,
            size * f,
            0,
            r(),
          );
          if (region === 0 && j === 1)
            k.rock(
              0x588237,
              x,
              y + 0.98 + f * size,
              z,
              size * f,
              0.26,
              size * f,
            );
        }
      }
      if (!far && region === 0)
        for (let z = 0; z < 3; z++) {
          const q = p.clone().multiplyScalar(1.03 + r() * 0.075);
          const length = 1 + r() * 4;
          k.beam(0x43792e, q, q.clone().setY(-length), 0.18, 0.07);
          for (let j = 0; j < 5; j++)
            k.rock(
              0x699531,
              q.x + r() * 0.31,
              (-length * j) / 5,
              q.z,
              0.19,
              0.28,
              0.23,
              0,
              j,
            );
        }
    }
  }
  for (let i = 0; i < (far ? 12 : 26); i++) {
    const a = TAU * r(),
      s = w * (0.1 + r() * 0.25),
      h = w * (0.4 + r() * 0.51);
    k.rock(
      i % 3 ? rock : 0x565666,
      Math.cos(a) * w * 0.55,
      -h,
      Math.sin(a) * d * 0.55,
      s,
      h * 0.91,
      s,
      0,
      r() * 2,
    );
  }
}
export function isle(
  b: Deck,
  id: number,
  region: number,
  last: number,
  q: number,
  seed = 0,
) {
  const group = new T.Group(),
    k = new Kit(),
    r = rand(14 + id * 872 + seed * 379),
    { w, d } = b;
  if (region !== 1) {
    k.box(region === 2 ? 0x433549 : 0x747776, 0, -0.48, 0, 2 * w, 0.92, 2 * d);
    for (const sign of [-1, 1]) {
      k.box(
        region === 0 ? 0x639037 : region === 2 ? 0x695080 : stone,
        0,
        -0.11,
        sign * (d - 0.08),
        2 * w,
        0.22,
        0.16,
      );
      k.box(
        region === 0 ? 0x639037 : region === 2 ? 0x695080 : stone,
        sign * (w - 0.08),
        -0.11,
        0,
        0.16,
        0.22,
        2 * d,
      );
      for (let j = -2; j <= 2; j++) {
        k.box(gold, j * 0.96, 0.065, sign * (d - 0.34), 0.7, 0.042, 0.11);
        k.box(iron, j * 0.96, -0.25, sign * d, 0.72, 0.43, 0.13);
      }
    }
  }
  if (region === 1) dock(k, b, id);
  else ground(k, w, d, r, region, false);
  if (region === 0) {
    if (id === 0 || id === 3) {
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
          const p = new V(sign * (3 + r() * 3.4), 0, r() * 13 - 4);
          for (let j = 0; j < 9; j++) {
            const d = (j * TAU) / 9,
              tip = p
                .clone()
                .add(
                  new V(
                    Math.cos(d) * 0.41,
                    0.21 + r() * 0.73,
                    Math.sin(d) * 0.49,
                  ),
                );
            const side = new V(
              Math.cos(d + 1.57) * 0.16,
              0,
              Math.sin(d + 1.57) * 0.13,
            );
            k.tri(p.clone().add(side), p.clone().sub(side), tip, 0x417733, 2.4);
          }
        }
        if (id === 0) {
          tree(k, sign * 5.9, 0, 1.56, 7.72, r);
          for (let j = 0; j < 27; j++) {
            const x = sign * (3.3 + r() * 1.8),
              z = -7 + r() * 1.3,
              y = r() * 5;
            k.rock(0x477e24, x, y, z, 0.23, 0.38, 0.2, 0, r());
            k.beam(
              0x417b26,
              new V(x, y, z),
              new V(x - 0.19, y - 1, z + 0.09),
              0.06,
              0.24,
            );
          }
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = r() * TAU,
        rad = r() * w * 0.73;
      k.rock(
        i % 2 ? 0x9cc94c : 0x71ac45,
        Math.cos(a) * rad,
        -0.033,
        Math.sin(a) * rad,
        0.3 + r() * 2,
        0.052,
        0.8 + r() * 1.5,
      );
    }
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      const wall = id <= last && hasWall(region, id, s);
      if (wall && i >= 1 && i <= 3) continue;
      tree(
        k,
        s * (w - 0.4 - r() * 1.6),
        0,
        (i * 0.34 - 0.8) * d,
        3.4 + r() * 3.4,
        r,
      );
    }
    for (let i = 0; i < (q + 1) * 630; i++) {
      const x = (r() - 0.5) * w * 2,
        z = (r() - 0.5) * d * 2;
      if (
        Math.abs(x) < 2 + r() * 0.8 ||
        Math.abs(x / w) + Math.abs(z / d) > 1.86
      )
        continue;
      const h = 0.13 + r() * 0.36,
        c = [0x8cc739, 0x558e27, 0xabc839, 0x498638][i % 4];
      for (let j = 0; j < 4; j++) {
        const u = x + r() * 0.24,
          v = z + r() * 0.24;
        k.tri(
          new V(u - 0.046, 0, v),
          new V(u + 0.057, 0, v + 0.04),
          new V(u + (r() - 0.42) * 0.37, h * r() + 0.16, v + r() * 0.2),
          c,
          1.9,
        );
      }
      if (i % 8 === 0)
        for (let j = 0; j < 3; j++)
          k.rock(
            [0xffcc36, 0xfffcdd, 0xb081ff][i % 3],
            x + r() * 0.27,
            h + 0.14,
            z + r() * 0.26,
            0.09,
            0.067,
            0.07,
          );
    }
    if (id === 3) {
      for (let j = 0; j < 3; j++)
        k.ring(j === 1 ? gold : stone, 0, 0.048, 0, 5 + j * 0.38, 0.08, 1.57);
      for (let j = 0; j < 16; j++)
        k.box(
          ivory,
          6.3 * Math.cos((j * TAU) / 16),
          0.043,
          6.3 * Math.sin((j * TAU) / 16),
          0.66,
          0.087,
          1.76,
          j * 0,
          (-j * TAU) / 16,
        );
    }
    if (id === 0 || id === 2 || id === last) arch(k, 0, 0, -d * 0.58, 4.1);
    for (let i = 0; i < 4; i++)
      pillar(
        k,
        (i % 2 ? -1 : 1) * (w - 2.2),
        0,
        i < 2 ? d * 0.64 : -d * 0.67,
        1 + r() * 3,
        0.69,
        ivory,
      );
  }
  if (region === 3) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const z = d * (i * 0.42 - 0.84);
        pillar(k, s * (w - 1), 0, z, 9 + 3 * Math.sin(i * 2), 1.2, ivory);
        k.beam(
          gold,
          new V(s * (w - 1), 8, z),
          new V(s * (w - 1), 17, z),
          0.86,
          0.03,
        );
      }
      k.box(gold, s * 2.21, 0.085, 0, 0.27, 0.08, 2 * d);
      k.box(cyan, s * 2.54, 0.093, 0, 0.14, 0.074, 2 * d);
    }
    for (let i = 0; i < 4; i++)
      k.ring(gold, 0, 0.075, 0, w * (0.3 + i * 0.17), 0.072, Math.PI / 2);
    if (id !== last) arch(k, 0, 0, -d * 0.66, 5.5);
  }
  // Decorative spires have no physics bodies. Keep each bank separate
  // from solid cover so only foreground crystals dissolve near the boom.
  const banks: Array<{ side: number; material: T.Material }> = [];
  if (region === 2) {
    for (const s of [-1, 1]) {
      const crystals = new Kit();
      for (let j = 0; j < 17; j++) {
        const x = s * (w - 1 + r() * 3),
          z = (r() - 0.5) * d * 1.8,
          h = 2 + r() * 7;
        crystals.rock(0x372747, x, h * 0.23, z, 1.3, h, 0.98, 0, s * r() * 2);
        crystals.beam(
          0xe455e3,
          new V(x, 0, z),
          new V(x - s * 1.1, h * 0.7, z),
          0.087,
          0.46,
        );
      }
      const bank = crystals.mesh();
      bank.material.transparent = true;
      group.add(bank);
      banks.push({ side: s, material: bank.material });
      for (let j = 0; j < 7; j++) {
        k.box(0xd272fe, s * 2.26, 0.09, -d + j * d * 0.3, 0.13, 0.05, 2);
        k.box(0x2f273d, s * 4, 0.01, -d + j * d * 0.3, 2.8, 0.17, 2.65);
      }
    }
    if (id % 2 === 0) {
      for (let i = 0; i < 23; i++) {
        const a = (i * Math.PI) / 22;
        if (i === 5 || i === 7 || i === 17) continue;
        k.box(
          iron,
          7 * Math.cos(a),
          7 * Math.sin(a),
          -d * 0.54,
          1.7,
          0.9,
          1.8,
          a,
        );
      }
      k.ring(0xdd82ff, 0, 0, -d * 0.54, 6.2, 0.074, 0, Math.PI);
    }
  }
  if (region === 0 || region === 3) {
    for (const side of [-1, 1]) {
      // Broken edging along the paving, flower beds, and strands of ivy.
      for (let i = 0; i < Math.floor(d * 1.45); i++) {
        const z = -d + 0.8 + i * 1.34;
        k.box(
          i % 4 ? stone : ivory,
          side * 2.2,
          0.036,
          z,
          0.29,
          0.115,
          1.21 + r() * 0.1,
          0,
          r() * 0.078,
        );
        if (i % 3 !== 0)
          for (let j = 0; j < 5; j++) {
            const x = side * (2.46 + r() * 0.68),
              height = 0.17 + r() * 0.28,
              depth = z + r() * 0.67;
            k.beam(
              0x426d27,
              new V(x, 0, depth),
              new V(x, height, depth),
              0.02,
              0.5,
              3,
            );
            k.rock(
              [0xffe486, 0xfffcf0, 0xc9a2ff][i % 3],
              x,
              height,
              depth,
              0.11,
              0.072,
              0.1,
            );
          }
      }
      if (region === 0 && [0, 2, last].includes(id)) {
        for (let j = 0; j < 20; j++) {
          const a = r() * 1.4;
          const x = side * 4.1 * Math.cos(a),
            y = 4.76 + 4.1 * Math.sin(a),
            z = -d * 0.58 + 0.62;
          const length = 0.34 + r() * 1.64;
          k.beam(
            0x456329,
            new V(x, y, z),
            new V(x, y - length, z),
            0.054,
            0.32,
          );
          for (let i = 0; i < 5; i++)
            k.rock(
              i % 2 ? 0x446d27 : 0x86a837,
              x + 0.1 * Math.sin(i * 4),
              y - (i * length) / 5,
              z,
              0.16,
              0.21,
              0.14,
            );
        }
      }
    }
  }
  const c =
    region === 3
      ? ivory
      : region === 2
        ? 0x514361
        : region === 1
          ? iron
          : 0xd4c79f;
  for (let z = -d + 1; z < d - 0.62; z += 1.45) {
    for (let s of [-1, 1])
      k.box(
        r() > 0.5 ? c : region ? c : 0xbaac8c,
        s * 1.04,
        0.014,
        z,
        2 - r() * 0.12,
        0.08,
        1.39,
        r() * 0.017,
        r() * 0.045,
      );
  }
  if (id <= last)
    for (const s of [-1, 1]) {
      if (!hasWall(region, id, s)) continue;
      const x = (w - 2) * s,
        h = 5 + (id % 3) * 2;
      k.box(region ? navy : stone, x, h / 2, -2, 2, h, 7.6);
      for (let j = 0; j < 5; j++)
        k.box(c, x, h * 0.5, j * 1.5 - 5, 2.09, h - 0.24, 1.44);
      k.box(gold, x - s * 1.06, 1.45, -2, 0.04, 0.15, 7.6);
      k.box(c, x, h, -2, 2.38, 0.28, 8);
      for (let j = 0; j < 4; j++) {
        const z = 1.42 - j * 2.23;
        k.box(
          region === 2 ? iron : stone,
          x - s * 1.06,
          h * 0.5,
          z,
          0.34,
          h,
          0.4,
        );
        k.box(gold, x - s * 1.26, h * 0.5, z, 0.065, h * 0.72, 0.078);
        k.box(ivory, x - s * 1.12, h - 0.41, z, 0.6, 0.4, 0.8);
        for (const f of [0.16, 0.84])
          k.box(gold, x - s * 1.1, h * f, z, 0.48, 0.125, 0.58);
      }
      if (region === 0) {
        for (let j = 0; j < 32; j++) {
          const z = 1.95 - r() * 7.82,
            l = 0.2 + r() * 2.9;
          k.beam(
            0x315722,
            new V(x - s * 1.24, h, z),
            new V(x - s * 1.33, h - l, z),
            0.065,
            0.14,
          );
          for (let a = 0; a < 6; a++)
            k.rock(
              a % 2 ? 0x49762a : 0x779732,
              x - s * 1.31,
              h - (l * a) / 6,
              z + 0.1 * Math.sin(a * 3.6),
              0.18,
              0.25,
              0.2,
            );
        }
      }
      flag(k, x, h - 0.28, 1.98, 3.1, region === 2 ? 0x882d72 : 0xe65b21);
    }
  if (id === last && (region !== 3 || seed !== 3)) {
    k.ring(gold, 0, 3.1, -2, 3.24, 0.2);
    k.ring(cyan, 0, 3.1, -2, 2.98, 0.09);
    for (let i = 0; i < 16; i++)
      k.box(
        ivory,
        3.3 * Math.cos((i * TAU) / 16),
        3.1 + 3.3 * Math.sin((i * TAU) / 16),
        -2,
        0.7,
        0.52,
        0.6,
        (i * TAU) / 16,
      );
  }
  group.add(k.mesh());
  group.position.copy(b.p);
  return { group, banks };
}
export function horizon(region: number, seed = 0) {
  const k = new Kit(),
    r = rand(800 + region + seed * 102);
  for (let i = 0; i < 62; i++) {
    const sign = i % 2 ? -1 : 1,
      x = sign * (53 + r() * 118),
      z = 65 - r() * 423,
      y = r() * 60 - 34,
      w = 5 + r() * 17;
    if (
      (region === 0 || region === 3) &&
      Math.abs(z + 101) < 51 &&
      Math.abs(x - 46 * (seed % 3 === 1 ? -1 : 1)) < 48
    )
      continue;
    const sub = new Kit();
    ground(sub, w, w * 0.88, r, region, true);
    if (region === 0 || region === 3)
      for (let j = 0; j < 3; j++)
        tree(
          sub,
          w * (r() - 0.5),
          0,
          w * (r() - 0.5),
          w * 0.52,
          r,
          region === 3,
          true,
        );
    for (let j = 0; j < 4; j++)
      pillar(
        sub,
        (r() - 0.5) * w,
        0,
        (r() - 0.5) * w,
        w * (0.4 + r()),
        w * 0.075,
        region === 0 || region === 3 ? ivory : iron,
      );
    if (region === 1) {
      for (let j = 0; j < 3; j++) {
        sub.cyl(iron, w * (j - 1) * 0.42, w * 0.54, 0, w * 0.16, w);
        sub.cyl(0xb65924, w * (j - 1) * 0.42, w * 0.91, 0, w * 0.17, w * 0.12);
      }
    } else if (i % 3 === 0) {
      sub.ring(gold, 0, w, 0, w * 0.72, 0.42, 1.31);
      sub.cyl(cyan, 0, w * 2, 0, 0.16, w * 4);
    }
    for (let j = 0; j < sub.xyz.length; j += 3) {
      k.xyz.push(sub.xyz[j] + x, sub.xyz[j + 1] + y, sub.xyz[j + 2] + z);
      k.rgb.push(sub.rgb[j], sub.rgb[j + 1], sub.rgb[j + 2]);
      k.uv.push(0, 0);
    }
  }
  return k.mesh(true, false);
}
