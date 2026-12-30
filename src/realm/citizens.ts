import { REALISM_CONFIG } from "../realism";
import { customs, residentsPerWard } from "./customs";
import * as T from "three";
import { V } from "../game/movement";
import type { Citizen } from "./kingdom";
import { footstep, thighLength } from "./gait";
import { portraitBatch, blocksView, expressionAt } from "./pedestrians";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Kit, halo } from "../art/mesh";

// Independent coat, head, arms and boots. All residents sharing a uniform
// animate in a single batch for each moving part.
export function cast(scene: T.Scene, heads: T.Object3D[]) {
  const C = REALISM_CONFIG.actors.crowd;
  const faces = heads.map((head) => portraitBatch(scene, head));
  const skinTones = [
    0xc7855f, 0xfff7e4, 0xdaa580, 0x996441, 0xecc9a1, 0xc89374, 0xffdfbc,
    0xecbea7,
  ];
  const brow = new T.Matrix4(),
    neck = new T.Matrix4(),
    shape = new V();
  const uniforms = [0xa13e24, 0x334974, 0x327565, 0x252e44, 0x734b78, 0xb46a34],
    gold = 0xe1b165,
    boot = 0x35222b;
  const body = new T.CylinderGeometry(1, 1, 1, 12),
    sphere = new T.SphereGeometry(1, 10, 8);
  const parts: T.InstancedMesh[][] = [];
  for (let job = 0; job < 6; job++) {
    const coat = uniforms[job],
      skin = [0x995336, 0xcc8855, 0xe2a47b, 0xa46743][job % 4],
      hair = [0x351f29, 0x5e3424, 0x312534, 0xc5ae8b][job % 4];
    const groups: T.InstancedMesh[] = [];
    function make(fn: (kit: Kit) => void) {
      const k = new Kit();
      fn(k);
      const part = k.mesh();
      part.geometry.deleteAttribute("normal");
      part.geometry = mergeVertices(part.geometry, 0.00004);
      part.geometry.computeVertexNormals();
      const obj = new T.InstancedMesh(
        part.geometry,
        part.material,
        2 * Math.ceil(residentsPerWard / 6),
      );
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
      scene.add(obj);
      groups.push(obj);
    }
    const ball = (
      k: Kit,
      c: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => k.add(sphere, c, new V(x, y, z), new V(w, h, d));
    const round = (
      k: Kit,
      c: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => k.add(body, c, new V(x, y, z), new V(w, h, d));
    make((k) => {
      k.add(
        new T.CylinderGeometry(0.205, 0.163, 0.36, 16),
        coat,
        new V(0, 1.244, 0),
        new V(1, 1, 0.69),
      );
      ball(k, coat, 0, 1.38, 0, 0.217, 0.074, 0.145);
      ball(k, coat, 0, 1.245, 0, 0.188, 0.216, 0.159);
      // Sculpt a graded yoke and bright seam on the fitted overcoat.
      for (const sign of [-1, 1]) {
        k.beam(
          boot,
          new V(sign * 0.151, 1.406, -0.124),
          new V(sign * 0.054, 1.249, -0.147),
          0.032,
          0.45,
        );
        k.beam(
          gold,
          new V(sign * 0.19, 1.07, 0),
          new V(sign * 0.225, 0.761, 0.068),
          0.012,
          0.62,
        );
        ball(k, boot, sign * 0.112, 1.003, -0.126, 0.045, 0.068, 0.036);
      }
      k.add(
        new T.CylinderGeometry(0.151, 0.242, job === 4 ? 0.64 : 0.34, 12),
        coat,
        new V(0, job === 4 ? 0.78 : 0.92, 0),
        new V(1, 1, 0.75),
      );
      round(k, boot, 0, 1.065, 0, 0.204, 0.09, 0.158);
      k.box(gold, 0, 1.066, -0.155, 0.083, 0.071, 0.019);
      k.box(boot, 0.16, 0.991, 0.093, 0.135, 0.176, 0.121);
      k.box(gold, 0.16, 1.023, 0.159, 0.12, 0.016, 0.023);
      for (let j = 0; j < 5; j++)
        ball(k, gold, 0, 1.14 + 0.061 * j, -0.15, 0.014, 0.014, 0.014);
      // Fitted collar, overlapping lapels and the two tails of the coat.
      round(k, skin, 0, 1.476, 0, 0.071, 0.129, 0.073);
      for (const side of [-1, 1]) {
        const edge = new V(0.105 * side, 1.42, -0.129);
        k.beam(gold, edge, new V(0.01 * side, 1.24, -0.153), 0.012, 0.52);
        k.beam(
          boot,
          new V(0.165 * side, 1.39, -0.104),
          new V(0.144 * side, 1.057, -0.117),
          0.024,
          0.77,
        );
        k.beam(
          gold,
          new V(0.102 * side, 1.387, -0.083),
          new V(0.248 * side, 1.37, -0.053),
          0.027,
          0.45,
        );
        k.box(
          coat,
          0.095 * side,
          0.884,
          0.118,
          0.17,
          job === 4 ? 0.66 : 0.42,
          0.078,
          -0.17,
          0,
          side * 0.12,
        );
      }
      // Contour the front of the apron over the waist, then flare the hem.
      if (job === 1 || job === 2) {
        const panel = (i: number, j: number) => {
          const v = i / 8,
            u = j / 8 - 0.5;
          return new V(
            u * (0.185 + v * 0.16),
            1.383 - v * 0.593,
            -0.173 - 0.044 * v - 0.01 * Math.cos(v * 7) + u * u * 0.123,
          );
        };
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            const dye =
              j === 0 || j === 7 || i === 7
                ? 0xb77c47
                : job === 1
                  ? 0x673826
                  : 0x5c7352;
            k.tri(panel(i, j), panel(i + 1, j), panel(i + 1, j + 1), dye);
            k.tri(panel(i, j), panel(i + 1, j + 1), panel(i, j + 1), dye);
          }
        for (const side of [-1, 1])
          k.beam(
            boot,
            new V(0.096 * side, 1.44, -0.092),
            new V(0.078 * side, 1.27, -0.172),
            0.018,
            0.97,
          );
      }
      for (const side of [-1, 1]) {
        k.beam(
          0x39262a,
          new V(0.07 * side, 0.76, 0.137),
          new V(0.155 * side, 1.03, 0.095),
          0.018,
          0.87,
        );
        for (let j = 0; j < 3; j++)
          k.box(
            gold,
            0.145 * side,
            1.36 - j * 0.036,
            -0.127,
            0.039,
            0.008,
            0.012,
            side * 0.24,
          );
      }
      if (job === 0 || job === 5) {
        k.box(boot, 0, 1.224, 0.167, 0.308, 0.289, 0.14);
        k.box(0x995635, 0, 1.298, 0.243, 0.309, 0.145, 0.022);
        k.box(gold, 0, 1.274, 0.258, 0.043, 0.067, 0.02);
        for (const side of [-1, 1])
          k.cyl(
            0xffe2b3,
            side * 0.113,
            1.37,
            0.192,
            0.033,
            0.216,
            1,
            8,
            0,
            side * -0.21,
          );
        if (job === 5)
          k.beam(
            gold,
            new V(-0.145, 1.07, -0.141),
            new V(0.105, 1.35, -0.14),
            0.019,
          );
      } else if (job === 2 || job === 4) {
        if (job === 2) {
          k.cyl(0x874b29, 0, 1.189, 0.182, 0.113, 0.247, 1.29);
          for (let i = -3; i <= 3; i++)
            k.beam(
              i % 2 ? 0x549743 : 0x93b949,
              new V(0, 1.24, 0.186),
              new V(i * 0.067, 1.54 - 0.016 * Math.abs(i), 0.272),
              0.044,
              0.05,
            );
        } else {
          k.box(0x422734, 0, 1.225, 0.173, 0.304, 0.378, 0.123);
          k.box(0xffd393, 0, 1.225, 0.241, 0.28, 0.344, 0.034);
          k.box(boot, 0, 1.225, 0.265, 0.046, 0.366, 0.024);
        }
      }
    });
    make((k) => {
      ball(k, coat, 0, -0.105, 0, 0.078, 0.157, 0.084);
      round(k, gold, 0, -0.187, 0, 0.071, 0.019, 0.075);
      round(k, coat, 0, -0.214, 0, 0.069, 0.036, 0.073);
    });
    make((k) => {
      ball(k, coat, 0, -0.104, 0, 0.063, 0.155, 0.066);
      round(k, boot, 0, -0.192, 0, 0.066, 0.086, 0.062);
      round(k, gold, 0, -0.224, 0, 0.067, 0.014, 0.064);
      // Glove with a cuff and four individually curled fingers.
      ball(k, boot, 0, -0.279, -0.01, 0.032, 0.058, 0.044);
      ball(k, 0x754636, 0, -0.274, -0.046, 0.016, 0.039, 0.021);
      for (let j = 0; j < 4; j++) {
        const z = -0.044 + 0.021 * j;
        k.beam(
          boot,
          new V(0, -0.304, z),
          new V(0, -0.351 + 0.004 * Math.abs(j - 1), z - 0.008),
          0.012,
          0.81,
        );
        k.beam(
          boot,
          new V(0, -0.351 + 0.004 * Math.abs(j - 1), z - 0.008),
          new V(0, -0.368 + 0.004 * Math.abs(j - 1), z - 0.021),
          0.009,
          0.66,
        );
      }
      for (const y of [-0.087, -0.127])
        round(k, coat, 0, y, 0, 0.065, 0.012, 0.068);
    });
    make((k) => {
      k.cyl(0x282941, 0, -0.201, 0, 0.069, 0.402, 1.4, 12);
      ball(k, 0x282941, 0, -0.403, 0, 0.071, 0.078, 0.076);
    });
    make((k) => {
      k.cyl(boot, 0, -0.195, 0, 0.054, 0.4, 1.42, 12);
      round(k, 0x634330, 0, -0.061, 0, 0.081, 0.058, 0.082);
      round(k, gold, 0, -0.08, 0, 0.082, 0.01, 0.084);
      round(k, 0x573124, 0, -0.312, 0, 0.065, 0.041, 0.069);
    });
    make((k) => {
      ball(k, boot, 0, -0.014, -0.04, 0.072, 0.058, 0.139);
      k.box(0x22181e, 0, -0.06, -0.038, 0.126, 0.03, 0.248);
      round(k, boot, 0, 0.025, 0, 0.065, 0.108, 0.068);
    });
    make((k) => {
      // Each district issues its own colours even to visiting trades.
      round(k, 0xffffff, 0, 1.459, 0, 0.134, 0.093, 0.144);
      k.box(
        0xffffff,
        0.094,
        1.351,
        -0.142,
        0.087,
        0.19,
        0.024,
        -0.13,
        0,
        -0.14,
      );
      k.box(
        0xffffff,
        -0.101,
        1.311,
        0.172,
        0.129,
        0.312,
        0.034,
        -0.15,
        0,
        0.096,
      );
      for (const s of [-1, 1])
        ball(k, 0xffffff, s * 0.192, 1.397, 0.002, 0.086, 0.052, 0.124);
    });
    make((k) => {
      ball(k, hair, 0, 1.678, 0.029, 0.091, 0.079, 0.101);
      ball(k, hair, 0, 1.624, 0.072, 0.081, 0.092, 0.061);
      for (const side of [-1, 1]) {
        ball(k, gold, 0.083 * side, 1.575, -0.002, 0.008, 0.014, 0.008);
        for (let i = 0; i < 6; i++) {
          const x = side * (0.073 + 0.005 * Math.sin(i * 1.2));
          k.beam(
            hair,
            new V(x, 1.69, -0.04 + 0.015 * i),
            new V(x * 0.97, 1.571 + 0.017 * Math.sin(i), -0.047 + 0.016 * i),
            0.014,
            0.29,
          );
        }
        if (job === 1 || job === 2 || job === 4)
          for (let j = 0; j < 7; j++)
            ball(
              k,
              hair,
              side * (0.062 + 0.011 * Math.sin(2 * j)),
              1.627 - j * 0.031,
              0.085 + j * 0.012,
              0.037 - j * 0.002,
              0.038,
              0.025,
            );
      }
      // Tapered locks follow the crown down towards the ears. A different
      // fringe, knot or cap reads even when the face itself has switched LOD.
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4,
          x = 0.083 * Math.sin(a),
          z = 0.102 * Math.cos(a);
        const p = new V(x, 1.686, 0.009 + z);
        const tint = i % 5 === 1 ? 0x634131 : hair;
        k.beam(tint, new V(x * 0.11, 1.749, 0.036), p, 0.013, 1.18, 5);
        k.beam(
          tint,
          p,
          new V(
            x * 0.91,
            1.631 - 0.061 * Math.cos(a) + 0.008 * Math.sin(i * 7),
            z + 0.007,
          ),
          0.015,
          0.049,
          5,
        );
      }
      if (job === 1 || job === 2) {
        ball(k, hair, 0.008, 1.658, 0.156, 0.071, 0.071, 0.063);
        round(k, gold, 0.008, 1.682, 0.142, 0.069, 0.011, 0.061);
      }
      if (job === 0 || job === 5) {
        round(k, coat, 0, 1.718, 0, 0.105, 0.063, 0.119);
        round(k, boot, 0, 1.691, -0.061, 0.107, 0.012, 0.101);
        round(k, gold, 0, 1.708, 0, 0.107, 0.009, 0.12);
        k.beam(
          gold,
          new V(0.107, 1.695, 0.026),
          new V(0.179, 1.877, 0.072),
          0.028,
          0.08,
        );
      } else if (job === 1) {
        for (const side of [-1, 1]) {
          ball(k, gold, side * 0.053, 1.689, -0.097, 0.044, 0.046, 0.032);
          ball(k, 0x174658, side * 0.053, 1.689, -0.115, 0.039, 0.039, 0.027);
          ball(
            k,
            0x98e5ff,
            side * 0.053 - 0.012,
            1.706,
            -0.145,
            0.013,
            0.009,
            0.009,
          );
        }
      } else if (job === 2 || job === 4) {
        const wide = job === 2 ? 0.193 : 0.144;
        round(k, coat, 0, 1.717, 0, wide, 0.027, wide);
        k.cyl(
          coat,
          0,
          1.831,
          0,
          0.138,
          0.226,
          job === 4 ? 0.32 : 0.76,
          12,
          0,
          -0.11,
        );
        round(k, gold, 0, 1.748, 0, 0.139, 0.019, 0.139);
      } else {
        ball(k, 0x7d92a1, 0, 1.702, 0, 0.134, 0.121, 0.143);
        round(k, gold, 0, 1.671, 0, 0.141, 0.028, 0.149);
        k.beam(
          0xb9392c,
          new V(0, 1.775, -0.064),
          new V(0, 1.861, 0.191),
          0.065,
          0.18,
        );
        for (const side of [-1, 1])
          k.box(0x526786, side * 0.114, 1.62, 0.006, 0.044, 0.124, 0.116);
      }
    });
    make((k) => {
      ball(k, skin, 0, 1.603, -0.012, 0.078, 0.109, 0.088);
      for (const s of [-1, 1])
        ball(k, hair, 0.032 * s, 1.605, -0.094, 0.013, 0.005, 0.009);
    });
    parts.push(groups);
  }
  const m = new T.Matrix4(),
    root = new T.Matrix4(),
    temp = new T.Matrix4();
  const contacts = new T.InstancedMesh(
    new T.PlaneGeometry(1.35, 1.05).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x1e142a,
      map: halo,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
    residentsPerWard,
  );
  contacts.frustumCulled = false;
  scene.add(contacts);
  const tint = new T.Color(),
    scale = new V(),
    torso = new T.Matrix4(),
    angle = new T.Euler();
  return (active: Citizen[], time: number, camera: V, player: V) => {
    for (const { obj } of faces) obj.count = 0;
    contacts.count = 0;
    for (const group of parts) for (const p of group) p.count = 0;
    for (const n of active) {
      if (blocksView(camera, player, n.p)) continue;
      const [chest, arm, fore, leg, shin, foot, stole, hat, distant] =
        parts[n.role];
      const variant = (n.id * 13 + n.home * 7) % 17;
      const model = variant % 2;
      const size = 0.927 + 0.021 * ((n.id * 7) % 8);
      root
        .makeRotationY(n.motion.yaw)
        .scale(scale.setScalar(size))
        .setPosition(n.p);
      contacts.setMatrixAt(
        contacts.count++,
        m
          .copy(root)
          .multiply(temp.makeTranslation(0, n.p.y > 0.1 ? 0.085 : 0.038, 0)),
      );
      const index = n.id % residentsPerWard;
      const selling = index >= 84 && index < 94 && !n.greeting;
      const { moving, distance, look, brace, wave: greeting } = n.motion;
      const pause = 1 - moving;
      const shift = pause * 0.032 * Math.sin(time * 1.64 + n.id);
      const offer = selling
        ? (1 - brace) * Math.max(0, Math.sin(time * 1.6 + n.id)) ** 2
        : 0;
      const left = footstep(distance, -1, size, moving, brace),
        right = footstep(distance, 1, size, moving, brace);
      const step = left.z / (C.stepCycle / 4);
      const turn = (right.twist - left.twist) / 2 + shift * 2;
      torso
        .copy(root)
        .multiply(
          temp
            .makeRotationFromEuler(
              angle.set(
                -offer * 0.038 - C.bracePitch * brace,
                turn,
                -shift * 0.8,
              ),
            )
            .setPosition(
              0.014 * step + shift,
              left.hip - 0.806 + 0.003 * Math.sin(time * 2 + n.id),
              0.806 * Math.sin(C.bracePitch * brace),
            ),
        );
      const width = 0.87 + 0.032 * (variant % 6);
      torso.scale(shape.set(width, 1, 0.94));
      chest.setColorAt(
        chest.count,
        tint.set(
          [0xffe6cb, 0x9cc5d9, 0xdba894, 0xb0a6cf, 0xd8d4c7][variant % 5],
        ),
      );
      chest.setMatrixAt(chest.count++, torso);
      const gaze = time * 1.36 + n.id * 0.82;
      const glance = n.greeting
        ? 0.078 * Math.cos(gaze * 2)
        : 0.23 * Math.sin(gaze) * Math.sin(gaze * 0.53);
      neck.copy(torso).multiply(temp.makeTranslation(0, 1.494, -0.012));
      neck.multiply(
        temp.makeRotationFromEuler(
          angle.set(
            0.04 * Math.sin(gaze * 2.6) +
              (n.greeting
                ? -0.08 + 0.075 * Math.sin(gaze * 3.4)
                : -offer * 0.24),
            glance - turn + look,
            0.031 * Math.cos(gaze),
          ),
        ),
      );
      neck.scale(shape.set((0.99 + (variant % 3) * 0.04) / width, 1, 0.99));
      brow.copy(neck).multiply(temp.makeTranslation(0, -1.494, 0.012));
      hat.setMatrixAt(hat.count++, brow);
      if (camera.distanceToSquared(n.p) < 121) {
        const { obj: f, feeling } = faces[model];
        const { blink, smile } = expressionAt(n.id, time, n.greeting);
        feeling.setXY(
          f.count,
          Math.max(blink, brace ** 3),
          smile * (1 - brace),
        );
        f.setColorAt(f.count, tint.set(skinTones[variant % skinTones.length]));
        f.setMatrixAt(f.count++, neck);
      } else distant.setMatrixAt(distant.count++, brow);
      const ward = customs[n.home];
      stole.setColorAt(
        stole.count,
        tint.set(
          n.id % residentsPerWard === 80
            ? ward.trim
            : n.id % 2
              ? ward.roof
              : ward.wall,
        ),
      );
      stole.setMatrixAt(stole.count++, torso);
      const wave =
        greeting * (1 - brace) * Math.max(0, Math.sin(time * 1.15 + n.id)) ** 2;
      for (const side of [-1, 1]) {
        const show = side === 1 ? offer : 0.32 * offer;
        const greet = side > 0 ? wave : 0,
          f = side < 0 ? left : right;
        m.copy(torso).multiply(
          temp
            .makeRotationFromEuler(
              angle.set(
                f.arm +
                  C.shieldArm * brace +
                  greet * 1.06 +
                  show * 0.57 +
                  0.038 * Math.sin(gaze * 2 + side),
                0,
                side * (0.113 + 0.022 * Math.sin(gaze) + 0.18 * show) +
                  greet * 1.04,
              ),
            )
            .setPosition(0.229 * side, 1.374, 0),
        );
        arm.setMatrixAt(arm.count++, m);
        m.multiply(
          temp
            .makeRotationFromEuler(
              angle.set(
                f.elbow +
                  C.shieldElbow * brace +
                  show * 0.99 +
                  greet * 0.89 +
                  0.079 * Math.cos(gaze * 1.1 + side),
                0,
                greet * (0.37 + 0.32 * Math.sin(time * C.waveRate)) -
                  side * brace * C.lookAhead,
              ),
            )
            .setPosition(0, -0.243, 0),
        );
        fore.setMatrixAt(fore.count++, m);
        m.copy(root).multiply(
          temp.makeRotationX(f.thigh).setPosition(0.094 * side, f.hip, 0),
        );
        leg.setMatrixAt(leg.count++, m);
        m.multiply(temp.makeRotationX(f.bend).setPosition(0, -thighLength, 0));
        shin.setMatrixAt(shin.count++, m);
        m.copy(root).multiply(
          temp
            .makeRotationX(f.toe)
            .setPosition(0.094 * side, 0.075 + f.lift, f.z),
        );
        foot.setMatrixAt(foot.count++, m);
      }
    }
    contacts.instanceMatrix.needsUpdate = true;
    for (const { obj: f, feeling } of faces) {
      feeling.needsUpdate = true;
      f.visible = f.count > 0;
      f.instanceMatrix.needsUpdate = true;
      if (f.instanceColor) f.instanceColor.needsUpdate = true;
    }
    for (const group of parts)
      for (const p of group) {
        p.instanceMatrix.needsUpdate = true;
        if (p.instanceColor) p.instanceColor.needsUpdate = true;
        p.visible = p.count > 0;
      }
  };
}
