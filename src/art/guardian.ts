import * as T from "three";
import { Kit, gold, ivory, iron, navy, glow, halo, TAU } from "./mesh";
import { type AttackPose, attackPose, lensScale } from "./attackPose";
import { ActorTravel, contact, recoil } from "./actorMotion";
import { slashTrail } from "./strikes";
import { stage, keepers, type BossStyle } from "../game/bosses";
import type { Enemy } from "../game/levels";
import { REALISM_CONFIG } from "../realism";
const { bodies: B } = REALISM_CONFIG.bosses;
const { travel, impact } = REALISM_CONFIG.actors;
const V = T.Vector3,
  half = Math.PI / 2,
  sin = Math.sin,
  cos = Math.cos;
const dark = 0x101727,
  copper = 0xb75926,
  white = 0xfff4dc;
type Motion = AttackPose & {
  t: number;
  phase: number;
  cutAcross: number;
  pound: number;

  bank: number;
  chargeUp: number;
  walk: ActorTravel;
};
type Joint = (s: Motion) => void;

// Local Y=0 is the arena floor. Each entry builds a joint hierarchy in metres.
function build(style: BossStyle) {
  const root = new T.Group(),
    body = new T.Group(),
    c = style.color;
  root.name = style.name;
  root.add(body);
  const joints: Joint[] = [];
  const panels: T.MeshStandardMaterial[] = [];
  function part(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    make: (k: Kit) => void,
    lit = true,
  ) {
    const k = new Kit();
    make(k);
    const node = k.mesh(lit);
    if (node.material instanceof T.MeshStandardMaterial) {
      node.material.metalness = B.metal;
      node.material.roughness = B.rough;
      panels.push(node.material);
    }
    parent.add(node);
    node.position.set(x, y, z);
    return node;
  }
  function hinge(parent: T.Object3D, x: number, y: number, z: number) {
    const j = new T.Group();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  }
  function blade(k: Kit, p: T.Vector3, q: T.Vector3, width: number, col = c) {
    const mid = p.clone().lerp(q, 0.32);
    const side = new V().subVectors(q, p).normalize();
    side
      .cross(Math.abs(side.z) > 0.88 ? new V(1, 0, 0) : new V(0, 0, 1))
      .normalize()
      .multiplyScalar(width);
    const l = mid.clone().add(side),
      r = mid.clone().sub(side);
    const spine = mid.clone().add(new V(0, width * 0.21, width * 0.37));
    k.tri(p, l, spine, iron);
    k.tri(p, spine, r, gold);
    k.tri(l, q, spine, col);
    k.tri(spine, q, r, ivory);
    k.beam(gold, p, l, width * 0.16);
    k.beam(gold, l, q, width * 0.12, 0.12);
    k.beam(dark, p, q, width * 0.26, 0.01);
  }
  function barrel(
    k: Kit,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
  ) {
    k.cyl(navy, x, y, z + length / 2, r, length, 0.82, 12, half);
    for (const f of [0.15, 0.66, 0.94])
      k.cyl(
        f === 0.66 ? ivory : gold,
        x,
        y,
        z + f * length,
        r * 1.09,
        r * 0.52,
        1,
        12,
        half,
      );
    k.cyl(dark, x, y, z + length, r * 0.89, 0.08, 1, 12, half);
    k.ring(c, x, y, z + length + 0.05, r * 0.62, r * 0.13);
  }
  function muzzle(parent: T.Object3D, x: number, y: number, z: number) {
    const light = glow(c, 1);
    parent.add(light);
    light.position.set(x, y, z);
    joints.push((a) => {
      light.scale.setScalar(
        B.flash * (a.snap + a.trail + a.charge * 0.42) * (1 - a.down),
      );
      light.material.color.set(a.charge ? 0xff762e : c);
    });
  }
  function visor(k: Kit, y: number, z: number, width: number) {
    for (const s of [-1, 1]) {
      k.box(dark, width * s * 0.23, y, z, width * 0.55, 0.21, 0.19, s * 0.22);
      k.box(
        c,
        width * s * 0.23,
        y,
        z + 0.105,
        width * 0.36,
        0.064,
        0.035,
        s * 0.22,
      );
      k.box(
        gold,
        width * s * 0.23,
        y + 0.14,
        z,
        width * 0.58,
        0.05,
        0.19,
        s * 0.22,
      );
    }
  }
  function heart(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
  ) {
    const core = part(parent, x, y, z, (k) => {
      k.cyl(navy, 0, 0, 0, r * 1.24, r * 0.73, 0.91, 12, half);
      k.ring(gold, 0, 0, r * 0.34, r, r * 0.12);
      k.rock(c, 0, 0, r * 0.32, r * 0.79, r * 0.79, r * 0.45, 1);
      for (let i = 0; i < 6; i++) {
        const u = (i * TAU) / 6;
        k.box(
          ivory,
          r * cos(u),
          r * sin(u),
          r * 0.45,
          r * 0.38,
          r * 0.14,
          r * 0.17,
          u,
        );
      }
    });
    const lens = glow(c, 1);
    core.add(lens);
    lens.position.z = r * 0.79;
    joints.push((a) => {
      lens.material.color.set(a.charge || a.phase === 3 ? 0xff481e : c);
      lens.scale.setScalar(
        r * (2.7 + 3 * a.charge + 2 * a.trail + sin(a.t) * 0.2) * (1 - a.down),
      );
      core.rotation.z = a.t * B.spin + a.chargeUp;
    });
  }
  // Two rigid links, with a solved knee and a planted ankle in the deck frame.
  function legs(
    count: number,
    height: number,
    width: number,
    length: number,
    thick: number,
    splay = 0,
  ) {
    for (let i = 0; i < count; i++) {
      const sign = i % 2 ? 1 : -1,
        row = Math.floor(i / 2),
        z = count === 2 ? 0 : length * (row / (count / 2 - 1) - 0.5);
      const hip = new V(sign * width, height, z),
        ankle = new V(),
        knee = new V(),
        up = new V(0, 1, 0),
        delta = new V();
      const links = [0, 1].map((j) =>
        part(root, 0, 0, 0, (k) => {
          k.cyl(dark, 0, 0, 0, thick * 0.63, 1);
          k.cyl(j ? iron : ivory, 0, 0.07, 0, thick, 0.69, 1.18, 7);
          k.cyl(gold, 0, -0.24, 0, thick * 1.1, 0.105);
          k.box(c, 0, 0, thick, thick * 0.45, 0.45, thick * 0.11);
        }),
      );
      const cap = part(root, 0, 0, 0, (k) =>
        k.rock(navy, 0, 0, 0, thick * 1.35, thick * 1.35, thick * 1.35, 1),
      );
      const foot = part(root, 0, 0, 0, (k) => {
        k.box(navy, 0, 0, 0.08, 2.5 * thick, thick, 3.6 * thick);
        k.box(
          gold,
          0,
          -thick * 0.32,
          0.08,
          2.57 * thick,
          thick * 0.28,
          3.7 * thick,
        );
        k.rock(iron, 0, thick * 0.6, 0, thick, thick, thick * 1.42, 1);
      });
      joints.push((a) => {
        const step = contact(
          a.walk.distance,
          travel.heavyCycle,
          ((i + row) % 2) * 0.5,
        );
        const w = Math.min(1, a.walk.speed / travel.heavySpeed) * (1 - a.down);
        hip.y = height * (1 - 0.65 * a.down) - 0.22 * a.pound - 0.14 * a.slump;
        ankle.set(
          sign * (width + splay) + step.offset * w * a.walk.x,
          thick / 2 + step.lift * w * travel.heavyLift,
          z + step.offset * w * a.walk.z,
        );
        foot.position.copy(ankle);
        knee.lerpVectors(hip, ankle, 0.5);
        const bend = Math.sqrt(
          Math.max(
            0.01,
            (height * 0.57) ** 2 - hip.distanceToSquared(ankle) / 4,
          ),
        );
        if (splay) knee.x += sign * bend;
        else knee.z += (row === 0 && count > 2 ? -1 : 1) * bend;
        cap.position.copy(knee);
        links.forEach((link, j) => {
          const from = j ? knee : hip,
            to = j ? ankle : knee;
          link.position.lerpVectors(from, to, 0.5);
          link.scale.y = delta.subVectors(to, from).length();
          link.quaternion.setFromUnitVectors(up, delta.normalize());
        });
      });
    }
  }
  const sides = [-1, 1];
  const chassis = new Kit();
  const K = chassis;
  let float = false;
  switch (style.name) {
    case "Tidewatch": {
      // Manta with folding hydrofoils and independently sliding harpoons.
      float = true;
      K.rock(navy, 0, 0, 0, 1.38, 0.67, 1.76, 1);
      K.rock(ivory, 0, 0.22, 0, 1.22, 0.53, 1.5, 1);
      heart(body, 0, 0, 1.38, 0.45);
      for (const s of sides) {
        const wing = part(body, s * 0.83, 0, 0, (k) => {
          for (let i = 0; i < 5; i++)
            blade(
              k,
              new V(0, 0, 0.91 - i * 0.43),
              new V(s * (2.8 - i * 0.34), 0.35, -i * 0.66),
              0.29,
              i % 2 ? iron : c,
            );
        });
        const spear = part(body, s * 0.93, -0.28, 0, (k) => {
          barrel(k, 0, 0, -0.86, 0.24, 1.8);
          blade(k, new V(0, 0, 0.85), new V(0, 0, 2.21), 0.24);
        });
        spear.userData.weapon = true;
        muzzle(spear, 0, 0, 2.21);
        joints.push((a) => {
          wing.rotation.z =
            s * (0.34 * sin(a.t * 2) + a.wind - 0.73 * a.reach - a.down);
          spear.position.z = a.reach * 1.22 - a.wind * 0.49 - a.kick * 0.35;
          spear.rotation.y = a.cutAcross + s * a.echo * B.twist;
        });
      }
      let tail: T.Object3D = body;
      for (let i = 0; i < 6; i++) {
        const node = part(tail, 0, 0, i ? -0.5 : -1.23, (k) =>
          k.beam(
            i % 2 ? gold : navy,
            new V(),
            new V(0, 0, -0.56),
            0.19 - i * 0.024,
            0.77,
          ),
        );
        joints.push((a) => {
          node.rotation.y = sin(a.t * 2 - i * 0.55) * 0.2;
          node.rotation.x = 0.26 * a.wind;
        });
        tail = node;
      }
      break;
    }
    case "Orrery": {
      float = true;
      K.rock(dark, 0, 0, 0, 0.94, 0.94, 0.94, 1);
      heart(body, 0, 0, 0.78, 0.53);
      for (let i = 0; i < 3; i++) {
        const r = 1.16 + i * 0.34;
        const orbit = part(body, 0, 0, 0, (k) => {
          k.ring(i === 1 ? ivory : gold, 0, 0, 0, r, 0.09);
          k.ring(c, 0, 0, 0, r - 0.13, 0.026);
          for (const s of sides) {
            k.rock(navy, s * r, 0, 0, 0.34, 0.34, 0.34, 1);
            k.ring(gold, s * r, 0, 0, 0.32, 0.055, half);
            blade(k, new V(s * r, 0, 0), new V(s * (r + 0.64), 0, 0), 0.17);
          }
        });
        orbit.userData.weapon = true;
        joints.push((a) => {
          orbit.rotation.set(
            i * 0.94 + a.t * 0.31,
            a.t * (i % 2 ? 0.6 : -0.4) + a.cutAcross,
            a.t + i + a.swing * 2.4 + a.echo,
          );
          orbit.scale.setScalar(1 - a.wind * 0.25 + a.snap * 0.18);
        });
      }
      break;
    }
    case "Gearlord": {
      legs(6, 1.47, 0.8, 1.64, 0.21, 0.76);
      K.cyl(iron, 0, -0.25, 0, 1.36, 0.92, 0.78, 10);
      K.cyl(gold, 0, -0.56, 0, 1.4, 0.14);
      heart(body, 0, 0, 1.13, 0.42);
      for (const s of sides) {
        const mortar = part(body, s * 0.74, 0.44, -0.38, (k) => {
          barrel(k, 0, 0, -0.37, 0.45, 1.96);
        });
        mortar.userData.weapon = true;
        muzzle(mortar, 0, 0, 1.61);
        const gear = part(body, 1.37 * s, -0.14, 0.81, (k) => {
          k.ring(copper, 0, 0, 0, 0.61, 0.18);
          for (let i = 0; i < 12; i++) {
            const u = (TAU * i) / 12;
            k.box(gold, 0.8 * cos(u), 0.8 * sin(u), 0, 0.28, 0.17, 0.24, u);
          }
        });
        gear.userData.weapon = true;
        joints.push((a) => {
          gear.rotation.z = s * (a.t + a.swing * 2);
          gear.position.z = 0.81 + a.reach * 1.3;
          mortar.rotation.x = -0.55 - a.wind * 0.53 + a.reach * 0.51;
          mortar.position.z = -0.38 - a.kick * 0.53 - a.echo * 0.32;
        });
      }
      break;
    }
    case "Briar King": {
      legs(4, 1.97, 0.62, 2.12, 0.18);
      K.rock(0x324c38, 0, 0, 0, 1, 0.82, 1.59, 1);
      for (let i = -2; i < 3; i++) K.ring(gold, 0, 0, i * 0.42, 0.79, 0.07);
      const neck = part(body, 0, 0, 0.81, (k) => {
        k.beam(navy, new V(), new V(0, 0.97, 0.57), 0.54, 0.66);
        k.rock(ivory, 0, 0.95, 0.8, 0.54, 0.51, 0.91, 1);
        k.rock(dark, 0, 0.84, 1.59, 0.29, 0.17, 0.2, 1);
        k.rock(gold, 0, 1.31, 1.05, 0.14, 0.26, 0.38);
        for (const s of sides) {
          k.rock(navy, s * 0.42, 1.04, 1.22, 0.13, 0.15, 0.25, 1);
          k.rock(c, s * 0.46, 1.05, 1.31, 0.1, 0.072, 0.21, 1);
          blade(
            k,
            new V(0.27 * s, 1.08, 0.72),
            new V(s * 1.02, 1.47, 0.18),
            0.19,
            0x458645,
          );
          k.beam(
            copper,
            new V(s * 0.23, 1.2, 0.57),
            new V(s * 1.92, 2.27, 0),
            0.17,
            0.2,
          );
          for (let i = 0; i < 4; i++)
            blade(
              k,
              new V(s * (0.46 + i * 0.39), 1.34 + i * 0.25, 0.5 - i * 0.14),
              new V(s * (0.36 + i * 0.49), 2.28 + i * 0.3, 0.1),
              0.14,
            );
        }
      });
      neck.userData.weapon = true;
      heart(body, 0, -0.18, 1.36, 0.37);
      joints.push((a) => {
        neck.rotation.x =
          0.12 * sin(a.t) + 1.06 * a.reach - 0.34 * a.wind + a.down;
        neck.rotation.y = a.cutAcross * 1.22;
      });
      break;
    }
    case "Sun Regent": {
      float = true;
      K.cyl(navy, 0, -0.12, 0, 0.22, 1.9, 3.5, 6);
      K.rock(gold, 0, 1, 0, 0.38, 0.64, 0.37);
      heart(body, 0, 0.31, 0.53, 0.4);
      const sun = part(body, 0, 0.61, -0.78, (k) => {
        k.ring(gold, 0, 0, 0, 1.31, 0.13);
        for (let i = 0; i < 16; i++) {
          const u = (TAU * i) / 16;
          blade(
            k,
            new V(cos(u) * 1.3, sin(u) * 1.3, 0),
            new V(cos(u) * 2.16, sin(u) * 2.16, 0),
            0.15,
          );
        }
      });
      joints.push((a) => {
        sun.rotation.z = a.t * 0.31 - a.swing;
      });
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const disc = part(body, s * 0.53, 0.48 - i * 0.38, 0, (k) => {
            k.beam(ivory, new V(), new V(1.18 * s, 0, 0), 0.19, 0.44);
            k.ring(c, 1.36 * s, 0, 0, 0.47, 0.08);
            k.ring(gold, 1.36 * s, 0, 0, 0.56, 0.05);
          });
          disc.userData.weapon = true;
          joints.push((a) => {
            disc.rotation.z =
              s * ((1 - i) * 0.68 + sin(a.t + i) * 0.1 + a.wind * 0.32);
            disc.rotation.y = -s * (0.28 + 1.1 * a.reach) + a.cutAcross;
            disc.position.z = a.reach * (1.66 - i * 0.4) - a.echo * 0.3;
            disc.position.y = 0.58 - i * 0.3 + a.pound * i * 0.25;
          });
        }
      break;
    }
    case "Silkblade": {
      legs(4, 1.66, 0.46, 1.3, 0.14, 0.87);
      K.beam(0x6c1630, new V(0, -0.53, -0.92), new V(0, 0.67, 0.42), 0.36, 1.5);
      K.rock(navy, 0, 0.92, 0.53, 0.82, 0.37, 0.52);
      visor(K, 0.98, 0.97, 1.1);
      heart(body, 0, 0.4, 0.9, 0.32);
      for (const s of sides) {
        blade(
          K,
          new V(s * 0.13, 0.95, 0.55),
          new V(s * 0.74, 1.98, 0.31),
          0.085,
        );
        const elbow = part(body, s * 0.45, 0.53, 0.11, (k) =>
          k.beam(gold, new V(), new V(s * 1.14, 0.76, 0), 0.18, 0.59),
        );
        const scythe = part(elbow, s * 1.14, 0.76, 0, (k) => {
          k.rock(copper, 0, 0, 0, 0.22, 0.25, 0.26);
          blade(k, new V(), new V(-s * 0.82, -2.34, 0.57), 0.43);
          for (let i = 0; i < 4; i++)
            blade(
              k,
              new V(-s * i * 0.14, -0.41 - i * 0.33, 0.12),
              new V(-s * (0.66 + i * 0.15), -0.62 - i * 0.33, 0.23),
              0.1,
            );
        });
        scythe.userData.weapon = true;
        joints.push((a) => {
          elbow.rotation.y = -s * a.reach;
          elbow.rotation.z =
            s * (0.28 * a.wind + 0.1 * sin(a.t * 2) + a.echo * 0.33);
          scythe.rotation.x = -0.46 - 1.5 * a.wind - 0.72 * a.reach;
          scythe.rotation.z = s * (0.4 - a.reach) + a.cutAcross;
        });
      }
      break;
    }
    case "Onyx Spire": {
      float = true;
      K.cyl(dark, 0, 0.72, 0, 1.01, 2.5, 0.025, 5);
      K.cyl(0x39294c, 0, -1, 0, 0.06, 1.05, 16, 5);
      for (let j = 0; j < 3; j++)
        K.ring(
          j === 1 ? c : gold,
          0,
          0.44 + j * 0.25,
          0,
          0.7 - j * 0.08,
          0.042,
          half,
        );
      heart(body, 0, -0.07, 0.91, 0.47);
      for (let i = 0; i < 7; i++) {
        const orbit = hinge(body, 0, 0, 0);
        const shard = part(orbit, 1.57, 0, 0, (k) => {
          k.cyl(0x31134d, 0, 0.6, 0, 0.31, 1.43, 0.01, 4);
          k.cyl(c, 0, -0.48, 0, 0.02, 0.78, 15, 4);
          k.ring(gold, 0, 0, 0, 0.34, 0.05, half);
        });
        shard.userData.weapon = true;
        joints.push((a) => {
          orbit.rotation.y = (i * TAU) / 7 + a.t * 0.54 + a.cutAcross;
          const near = T.MathUtils.smoothstep(
            -sin(orbit.rotation.y),
            0.45,
            0.87,
          );
          shard.position.y =
            2.04 * near +
            sin(a.t * 2 + i) * 0.35 +
            a.wind * 0.76 -
            a.reach * 0.36;
          shard.position.x = 1.57 + a.reach * 0.68;
          shard.rotation.z = -a.reach * 1.32;
        });
      }
      break;
    }
    case "Furnace": {
      legs(2, 1.44, 0.72, 0, 0.35);
      K.cyl(navy, 0, 0, 0, 0.83, 1.96, 1.34, 10);
      for (let j = 0; j < 4; j++)
        K.cyl(
          j === 3 ? gold : copper,
          0,
          j * 0.44 - 0.58,
          0,
          1 + j * 0.07,
          0.12,
        );
      for (let i = 0; i < 7; i++)
        K.box(c, (i - 3) * 0.14, 0.63, 1.065, 0.06, 0.28, 0.09);
      heart(body, 0, 0, 1.15, 0.52);
      for (const s of sides) {
        K.cyl(iron, s * 0.63, 1.28, -0.48, 0.29, 1.21, 1.32);
        K.cyl(c, s * 0.63, 1.91, -0.48, 0.33, 0.07);
        const piston = part(body, s * 1.39, 0, 0, (k) => {
          barrel(k, 0, 0, -0.72, 0.48, 1.51);
          k.box(iron, 0, 0, 0.93, 1.07, 1.21, 0.9);
          for (let i = 0; i < 3; i++)
            k.box(c, 0, i * 0.31 - 0.32, 1.41, 0.86, 0.11, 0.1);
        });
        piston.userData.weapon = true;
        muzzle(piston, 0, 0, 1.43);
        joints.push((a) => {
          const f = s === a.side ? 1 : 0.35;
          piston.position.z = (a.reach * 1.65 - a.kick * 0.53) * f;
          piston.rotation.x = -a.wind + a.pound * 0.63;
          piston.rotation.y = a.cutAcross * f;
          piston.position.y = a.wind * 0.7 + a.pound * 0.21;
        });
      }
      break;
    }
    case "Pearl Empress": {
      float = true;
      const bell = part(body, 0, 0.36, 0, (k) => {
        k.rock(0x743755, 0, 0.25, 0, 1.49, 0.94, 1.49, 1);
        k.rock(white, 0, 1.33, 0, 0.28, 0.28, 0.28, 1);
        for (let j = 0; j < 12; j++) {
          const u = (TAU * j) / 12,
            p = (y: number, r: number) => new V(cos(u) * r, y, sin(u) * r);
          k.beam(gold, p(1.25, 0), p(0.94, 1.14), 0.05);
          k.beam(gold, p(0.94, 1.14), p(0, 1.55), 0.05);
          k.rock(c, cos(u) * 1.54, 0.04, sin(u) * 1.54, 0.094, 0.13, 0.094, 1);
        }
        k.ring(gold, 0, 0, 0, 1.49, 0.09, half);
        for (let i = 0; i < 12; i++) {
          const u = (TAU * i) / 12;
          blade(
            k,
            new V(0, 1.16, 0),
            new V(1.76 * cos(u), -0.22, 1.76 * sin(u)),
            0.33,
            i % 2 ? ivory : c,
          );
        }
      });
      joints.push((a) => {
        const pulse = 1 + 0.08 * sin(a.t * 2) + a.wind * 0.18 - a.snap * 0.2;
        bell.scale.set(pulse, 1 / pulse, pulse);
      });
      heart(body, 0, -0.06, 0.91, 0.41);
      for (let i = 0; i < 8; i++) {
        const u = (TAU * i) / 8;
        const tentacle = part(body, cos(u), 0.32, sin(u), (k) => {
          k.beam(gold, new V(), new V(0, -0.85, 0), 0.14, 0.4);
          k.rock(white, 0, -0.88, 0, 0.16, 0.19, 0.16, 1);
          blade(k, new V(0, -0.91, 0), new V(0, -1.84, 0.27), 0.16);
        });
        tentacle.userData.weapon = true;
        joints.push((a) => {
          tentacle.rotation.z = cos(u) * (0.34 + 0.17 * sin(a.t + i) + a.wind);
          tentacle.rotation.x = -sin(u) * 0.46 - a.reach * 1.41;
          tentacle.rotation.y = a.cutAcross + sin(u) * a.echo;
        });
      }
      break;
    }
    case "Aegis": {
      legs(4, 1.36, 0.9, 1.48, 0.3);
      K.rock(iron, 0, -0.19, 0, 1.69, 0.93, 1.42, 1);
      K.rock(ivory, 0, 0.32, 0, 1.52, 0.84, 1.35, 1);
      heart(body, 0, 0, 1.37, 0.47);
      for (const s of sides) {
        const shield = part(body, s * 0.97, 0, 1.08, (k) => {
          k.cyl(navy, 0, 0, 0, 0.94, 0.38, 0.86, 6, half);
          k.ring(gold, 0, 0, 0.18, 0.74, 0.08);
          k.rock(c, 0, 0, 0.24, 0.42, 0.42, 0.29);
          blade(k, new V(0, 0.48, 0), new V(s * 0.72, 1.63, -0.38), 0.21);
        });
        shield.userData.weapon = true;
        joints.push((a) => {
          shield.position.x = s * (1.23 - 0.37 * a.wind + 0.31 * a.slump);
          shield.position.z = 1 + a.reach * 1.14 - a.echo * 0.37;
          shield.rotation.y = s * (0.39 + a.wind * 0.66) + a.cutAcross;
        });
      }
      break;
    }
    case "Orchard Knight": {
      legs(4, 1.51, 0.56, 1.84, 0.2);
      K.rock(0x33492d, 0, -0.44, -0.33, 0.94, 0.71, 1.62, 1);
      K.cyl(iron, 0, 0.41, 0.53, 0.37, 1.38, 1.75, 7);
      K.rock(gold, 0, 1.39, 0.53, 0.4, 0.47, 0.4);
      visor(K, 1.44, 0.87, 0.63);
      K.cyl(gold, 0, 1.05, 0.53, 0.45, 0.24, 1.23);
      for (const sign of sides)
        K.rock(0x5f9632, sign * 0.67, 0.87, 0.51, 0.41, 0.29, 0.43, 1);
      heart(body, 0, 0.64, 1.04, 0.37);
      for (const s of sides) {
        K.beam(
          copper,
          new V(s * 0.21, 1.55, 0.41),
          new V(s * 0.97, 2.19, 0.11),
          0.11,
          0.3,
        );
        K.beam(
          iron,
          new V(s * 0.54, 0.75, 0.46),
          new V(s * 0.96, 0.13, 0.88),
          0.2,
        );
        for (let j = 0; j < 3; j++)
          blade(
            K,
            new V(s * 0.41, 0.11, -j * 0.4),
            new V(s * (0.91 + j * 0.23), 1.13, -1 - j * 0.32),
            0.26,
          );
      }
      const lance = part(body, 0.94, 0.16, 0.9, (k) => {
        k.beam(gold, new V(0, 0, -1.93), new V(0, 0, 1.51), 0.08);
        blade(k, new V(0, 0, 1.4), new V(0, 0, 3.12), 0.28);
      });
      lance.userData.weapon = true;
      muzzle(lance, 0, 0, 3.12);
      joints.push((a) => {
        lance.rotation.x =
          -0.93 - a.wind * 0.44 + a.reach * 0.91 + a.pound * 0.32;
        lance.rotation.y = a.cutAcross - a.echo * 0.31;
        lance.position.z = 0.9 - 0.36 * a.wind;
      });
      break;
    }
    case "Iron Admiral": {
      float = true;
      K.rock(navy, 0, -0.22, 0, 1.53, 0.92, 2.16, 1);
      K.box(copper, 0, 0.21, 0, 2.5, 0.3, 3.14);
      K.box(iron, 0, 0.61, -0.44, 1.37, 0.67, 1.74);
      K.cyl(gold, 0, 1.41, -0.4, 0.09, 2.26);
      K.tri(
        new V(0, 2.52, -0.38),
        new V(0, 1.94, -0.38),
        new V(1.12, 2.08, -0.35),
        c,
      );
      K.box(ivory, 0, 1.02, -0.48, 1.8, 0.14, 1.42);
      for (let i = -2; i <= 2; i++)
        K.box(c, i * 0.25, 0.74, 0.44, 0.18, 0.18, 0.08);
      for (const s of sides) {
        K.beam(gold, new V(0, 2.04, -0.4), new V(s * 1.12, 0.48, -0.5), 0.04);
        K.cyl(dark, 0.49 * s, 1.41, -0.98, 0.22, 0.86);
        K.cyl(copper, 0.49 * s, 1.78, -0.98, 0.25, 0.13);
        K.box(gold, 1.29 * s, 0.25, 0, 0.08, 0.12, 3.28);
      }
      heart(body, 0, -0.16, 1.86, 0.36);
      for (const s of sides) {
        K.beam(gold, new V(0, 0.4, 1.68), new V(s * 1.42, 0.4, 0.92), 0.13);
        const guns = part(body, 1.13 * s, 0.44, 0, (k) => {
          for (let j = 0; j < 3; j++)
            barrel(k, s * j * 0.41, j * 0.22, -0.51 - j * 0.32, 0.22, 1.93);
        });
        guns.userData.weapon = true;
        for (let j = 0; j < 3; j++)
          muzzle(guns, s * j * 0.41, j * 0.22, 1.42 - j * 0.32);
        joints.push((a) => {
          guns.rotation.y =
            s * (0.72 + sin(a.t) * 0.08 - a.swing * 0.61) + a.cutAcross;
          guns.position.z = -a.kick * 0.63;
          guns.rotation.x = -a.wind * 0.34;
        });
      }
      break;
    }
    case "Tempest": {
      float = true;
      K.rock(iron, 0, 0, 0, 1.12, 0.69, 0.94, 1);
      heart(body, 0, 0, 0.88, 0.39);
      for (const s of sides) {
        const fork = part(body, s * 0.77, 0, 0, (k) => {
          for (let j = 0; j < 3; j++) {
            const u = new V(s * (1.1 - j * 0.21), 0.67 - j * 0.51, 0.34);
            k.beam(gold, new V(), u, 0.11);
            blade(k, u, new V(u.x + s * 0.2, u.y, 2.16 - j * 0.21), 0.22);
          }
        });
        fork.userData.weapon = true;
        muzzle(fork, s * 1.3, 0.67, 2.16);
        joints.push((a) => {
          fork.rotation.z = s * (a.wind - a.reach + sin(a.t * 2) * 0.16);
          fork.rotation.y = a.cutAcross - s * a.reach * 0.23;
        });
      }
      for (let j = 0; j < 11; j++) {
        const coil = part(body, 0, 0, 0, (k) => {
          k.rock(j % 2 ? iron : navy, 0, 0, 0, 0.52, 0.44, 0.59, 1);
          k.ring(c, 0, 0, 0, 0.51, 0.058, half);
          blade(k, new V(), new V(0, 0, -1.08), 0.22);
        });
        coil.scale.setScalar(1 - j * 0.038);
        joints.push((a) => {
          const u = j * 0.43 + a.t;
          coil.position.set(
            sin(u) * (0.31 + j * 0.058),
            -j * 0.118,
            -0.54 + cos(u) * (0.33 + j * 0.051),
          );
          coil.rotation.y = u;
        });
      }
      break;
    }
    case "Dawn Marshal": {
      legs(2, 1.84, 0.51, 0, 0.27);
      K.cyl(navy, 0, 0.32, 0, 0.52, 1.33, 1.64, 7);
      K.rock(ivory, 0, 1.32, 0, 0.46, 0.62, 0.48, 1);
      K.box(dark, 0, 1.41, 0.38, 0.74, 0.19, 0.21);
      K.box(c, 0, 1.42, 0.5, 0.53, 0.08, 0.03);
      heart(body, 0, 0.41, 0.76, 0.4);
      for (const s of sides) {
        blade(K, new V(s * 0.31, 1.56, 0), new V(s * 0.81, 2.43, -0.14), 0.19);
        K.rock(gold, s * 0.94, 0.87, 0, 0.52, 0.41, 0.55);
        K.beam(
          navy,
          new V(s * 0.98, 0.9, 0),
          new V(s * 1.21, 0.05, 0.53),
          0.26,
        );
        K.tri(
          new V(0, 0.87, -0.46),
          new V(1.21 * s, 0.87, -0.37),
          new V(1.54 * s, -1.36, -0.83),
          0x971426,
        );
      }
      const axe = part(body, 1.23, 0.06, 0.54, (k) => {
        k.cyl(gold, 0, 0.55, 0, 0.087, 3.48);
        blade(k, new V(0, 1.56, 0), new V(0, 2.96, 0), 0.25);
        for (const s of sides)
          blade(k, new V(0, 1.34, 0), new V(s * 0.86, 2.31, 0), 0.34);
      });
      axe.userData.weapon = true;
      muzzle(axe, 0, 2.96, 0);
      joints.push((a) => {
        axe.rotation.set(
          0.31 - a.wind * 0.52 + 1.29 * a.reach + 0.29 * a.pound,
          a.cutAcross - 0.34 * a.reach,
          -0.13 - a.wind * 0.31 - a.echo * 0.35,
          "YXZ",
        );
      });
      break;
    }
    default:
      throw new Error("Unknown Guardian: " + style.name);
  }
  const trunk = K.mesh();
  body.add(trunk);
  if (trunk.material instanceof T.MeshStandardMaterial)
    panels.push(trunk.material);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5.2, 5.2),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      color: 0x130e1c,
      opacity: 0.84,
    }),
  );
  shadow.rotation.x = -half;
  shadow.position.y = 0.06;
  shadow.userData.decorative = true;
  root.add(shadow);
  return {
    root,
    pose(a: Motion, m: Enemy, hit: ReturnType<typeof recoil>) {
      const floating = float ? sin(a.t * 1.7) * B.hover : 0;
      body.position.set(
        hit.side * impact.push,
        m.start.y +
          floating +
          0.22 * a.wind -
          0.38 * a.pound -
          0.29 * a.slump -
          a.down * (float ? 1.4 : 0.93),
        a.reach * 0.26 + hit.forward * impact.push,
      );
      body.rotation.set(
        impact.pitch * hit.forward +
          0.18 * a.pound -
          0.11 * a.wind +
          0.43 * a.down,
        0.29 * a.cutAcross - hit.side * impact.roll + a.echo * B.twist,
        a.bank - hit.side * impact.roll + a.down * (float ? 0.95 : 0.57),
      );
      for (const update of joints) update(a);
      for (const mat of panels) {
        mat.emissive.set(m.flash ? 0xffbc71 : a.phase === 3 ? 0xff3311 : c);
        mat.emissiveIntensity =
          (m.flash
            ? (B.hitGlow * m.flash) / impact.flashTime
            : B.chargeGlow * (a.charge + 0.5 * a.chargeUp)) *
          (1 - a.down);
      }
    },
  };
}

// These are simulation values. The renderer cannot advance the stride or
// change attack facing between collision samples, including at 30 Hz.
export class RigMotion {
  pitch = 0;
  rotor = 0;
  walk = new ActorTravel();
  time = -Infinity;
  yaw = 0;
  reduced = false;
  sample(m: Enemy, time: number, target: T.Vector3) {
    const dt = time - this.time;
    this.time = time;
    const committed =
      m.phase === "alert" || m.released < REALISM_CONFIG.bosses.contact.active;
    const aim = committed && m.attack !== "slam" ? m.mark : target;
    const dir = Math.atan2(aim.x - m.p.x, aim.z - m.p.z);
    if (dt > travel.reset || dt < 0 || committed) this.yaw = dir;
    else if (m.hp)
      this.yaw +=
        Math.atan2(sin(dir - this.yaw), cos(dir - this.yaw)) *
        (1 - Math.exp(-dt * travel.turn));
    if (m.kind !== "Guardian") {
      const dive = m.phase === "charge";
      if (m.kind === "Drone" && dt > 0 && dt < travel.reset)
        this.rotor +=
          dt *
          (REALISM_CONFIG.minions.fanRate +
            REALISM_CONFIG.minions.fanSurge * attackPose(m).charge);
      if (dive) this.yaw = Math.atan2(m.vel.x, m.vel.z);
      const pitch = dive
        ? -Math.atan2(m.vel.y, Math.hypot(m.vel.x, m.vel.z))
        : m.kind === "Sentinel" || m.species
          ? 0
          : -Math.atan2(
              aim.y - m.p.y,
              Math.hypot(aim.x - m.p.x, aim.z - m.p.z),
            );
      this.pitch +=
        (pitch - this.pitch) *
        (dive || committed || dt > travel.reset || dt < 0
          ? 1
          : 1 - Math.exp(-dt * travel.turn));
    }
    this.walk.sample(m, time, this.yaw);
  }
}
export function guardian(m: Enemy) {
  const obj = new T.Group(),
    sweep = slashTrail(),
    fallback = new RigMotion();
  obj.add(sweep.pivot);
  // Only build bodies encountered in this scene. Reuse the same geometry on revisits.
  const cache = new Map<string, ReturnType<typeof build>>();
  let current: ReturnType<typeof build> | undefined;
  function animate(
    time: number,
    target: T.Vector3,
    lens: T.Vector3 | null,
    reduced = false,
  ) {
    const style = m.style ?? keepers[0];
    if (current?.root.name !== style.name) {
      if (current) current.root.visible = false;
      current = cache.get(style.name);
      if (!current) {
        current = build(style);
        cache.set(style.name, current);
        obj.add(current.root);
      }
      current.root.visible = true;
      fallback.time = -Infinity;
    }
    if (!m.rig) fallback.sample(m, time, target);
    const { walk, yaw } = m.rig ?? fallback;
    if (m.rig) time = m.rig.time;
    const a = attackPose(m);
    obj.position.copy(m.p).setY(m.base.p.y);
    obj.rotation.y = yaw;
    obj.scale.setScalar(lens ? a.scale * lensScale(m, lens, target) : 1);
    const slash = m.attack === "sweep";
    sweep.update(
      a.sweep,
      slash ? a.trail : 0,
      a.side,
      1,
      0,
      m.contactProfile?.[1],
    );
    current.pose(
      {
        ...a,
        t: reduced ? 0 : time * B.rate,
        phase: stage(m),
        walk,
        cutAcross: slash
          ? a.side * a.swing * (1 - 2 * a.cut.hand) * B.sweep
          : 0,
        pound: m.attack === "slam" ? a.reach : 0,

        bank: reduced ? 0 : walk.bank,
        chargeUp: m.specialTime / REALISM_CONFIG.bosses.displayTime,
      },
      m,
      recoil(m, yaw),
    );
    return current.root;
  }
  return { obj, animate };
}
