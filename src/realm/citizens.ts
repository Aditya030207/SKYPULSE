import { customs, residentsPerWard } from "./customs";
import * as T from "three";
import { V } from "../game/movement";
import type { Citizen } from "./kingdom";
import { Kit } from "../art/mesh";

// Independent coat, head, arms and boots. All residents sharing a uniform
// animate in a single batch for each moving part.
export function cast(scene: T.Scene) {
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
      const obj = new T.InstancedMesh(part.geometry, part.material, 80);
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
      ball(k, coat, 0, 1.19, 0, 0.232, 0.38, 0.156);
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
      // Faces are inset into separate swept hair caps.
      ball(k, skin, 0, 1.616, -0.018, 0.096, 0.126, 0.109);
      ball(k, skin, 0, 1.557, -0.044, 0.079, 0.074, 0.083);
      ball(k, hair, 0, 1.694, 0.004, 0.112, 0.081, 0.124);
      ball(k, hair, 0, 1.631, 0.064, 0.099, 0.107, 0.072);
      for (const side of [-1, 1]) {
        ball(k, skin, side * 0.092, 1.594, 0, 0.016, 0.028, 0.022);
        ball(k, gold, side * 0.093, 1.569, -0.008, 0.009, 0.012, 0.009);
        ball(k, boot, side * 0.037, 1.613, -0.121, 0.014, 0.006, 0.006);
        k.box(
          hair,
          side * 0.037,
          1.634,
          -0.119,
          0.045,
          0.007,
          0.008,
          0,
          -side * 0.27,
          side * 0.1,
        );
        k.beam(
          hair,
          new V(side * 0.084, 1.7, -0.064),
          new V(side * 0.081, 1.594, -0.067),
          0.023,
          0.17,
        );
      }
      ball(k, skin, 0, 1.591, -0.126, 0.011, 0.021, 0.014);
      k.box(0x743a36, 0, 1.55, -0.127, 0.038, 0.005, 0.005);
      if (job === 0 || job === 5) {
        round(k, coat, 0, 1.718, 0, 0.131, 0.083, 0.143);
        round(k, boot, 0, 1.691, -0.061, 0.129, 0.017, 0.132);
        round(k, gold, 0, 1.708, 0, 0.133, 0.013, 0.145);
        k.beam(
          gold,
          new V(0.107, 1.695, 0.026),
          new V(0.179, 1.877, 0.072),
          0.028,
          0.08,
        );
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
      } else if (job === 1) {
        k.box(0x764233, 0, 1.076, -0.158, 0.268, 0.552, 0.034);
        k.box(boot, 0, 1.268, -0.186, 0.168, 0.084, 0.024);
        for (const side of [-1, 1]) {
          ball(k, gold, side * 0.053, 1.689, -0.097, 0.055, 0.056, 0.036);
          ball(k, 0x174658, side * 0.053, 1.689, -0.115, 0.047, 0.047, 0.034);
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
        const wide = job === 2 ? 0.218 : 0.158;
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
      ball(k, coat, 0, -0.096, 0, 0.081, 0.144, 0.092);
      round(k, gold, 0, -0.19, 0, 0.074, 0.028, 0.075);
      ball(k, coat, 0, -0.331, -0.041, 0.062, 0.185, 0.068);
      round(k, boot, 0, -0.448, -0.06, 0.072, 0.07, 0.073);
      ball(k, skin, 0, -0.526, -0.066, 0.047, 0.093, 0.056);
    });
    make((k) => {
      ball(k, 0x282941, 0, -0.197, 0, 0.093, 0.258, 0.106);
      round(k, boot, 0, -0.554, 0, 0.078, 0.35, 0.084);
      round(k, 0x694432, 0, -0.403, 0, 0.087, 0.067, 0.093);
      ball(k, boot, 0, -0.745, -0.038, 0.086, 0.075, 0.151);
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
    parts.push(groups);
  }
  const m = new T.Matrix4(),
    root = new T.Matrix4(),
    temp = new T.Matrix4();
  const tint = new T.Color();
  return (active: Citizen[], time: number) => {
    for (const group of parts) for (const p of group) p.count = 0;
    for (const n of active) {
      const [chest, arm, leg, stole] = parts[n.role];
      const size = 0.93 + 0.027 * (n.id % 6);
      root
        .makeRotationY(n.rotation)
        .scale(new V(size, size, size))
        .setPosition(n.p.x, n.p.y + 0.024 * Math.abs(n.step), n.p.z);
      chest.setMatrixAt(chest.count++, root);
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
      stole.setMatrixAt(stole.count++, root);
      const wave = n.greeting
        ? Math.max(0, Math.sin(time * 1.15 + n.id)) ** 2
        : 0;
      for (const side of [-1, 1]) {
        m.copy(root).multiply(
          temp
            .makeRotationFromEuler(
              new T.Euler(
                -n.step * side * 0.42 + (side === 1 ? wave * 0.63 : 0),
                0,
                side * 0.106 +
                  (side === 1 ? wave * (2.17 + 0.26 * Math.sin(time * 12)) : 0),
              ),
            )
            .setPosition(0.238 * side, 1.36, 0),
        );
        arm.setMatrixAt(arm.count++, m);
        m.copy(root).multiply(
          temp
            .makeRotationX(n.step * side * 0.55)
            .setPosition(0.097 * side, 0.806, 0),
        );
        leg.setMatrixAt(leg.count++, m);
      }
    }
    for (const group of parts)
      for (const p of group) {
        p.instanceMatrix.needsUpdate = true;
        if (p.instanceColor) p.instanceColor.needsUpdate = true;
        p.visible = p.count > 0;
      }
  };
}
