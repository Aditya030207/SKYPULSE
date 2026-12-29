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
      round(k, gold, 0, 1.436, 0, 0.166, 0.113, 0.158);
      ball(k, skin, 0, 1.61, -0.013, 0.129, 0.168, 0.135);
      ball(k, hair, 0, 1.696, 0.021, 0.148, 0.124, 0.144);
      ball(k, hair, 0, 1.62, 0.086, 0.126, 0.131, 0.08);
      for (const s of [-1, 1]) {
        ball(k, skin, s * 0.124, 1.596, 0, 0.024, 0.04, 0.028);
        ball(k, boot, s * 0.05, 1.617, -0.138, 0.018, 0.01, 0.012);
        k.box(
          hair,
          s * 0.05,
          1.644,
          -0.132,
          0.056,
          0.009,
          0.012,
          0,
          0,
          s * 0.09,
        );
      }
      ball(k, skin, 0, 1.58, -0.143, 0.019, 0.027, 0.019);
      k.box(boot, 0, 1.538, -0.133, 0.051, 0.006, 0.01);
      if (job === 4 || job === 2) {
        round(k, coat, 0, 1.725, 0, 0.219, 0.032, 0.225);
        k.add(
          new T.CylinderGeometry(0.02, 0.143, 0.26, 10),
          coat,
          new V(0, 1.852, 0),
          new V(1, 1, 1),
        );
        round(k, gold, 0, 1.766, 0, 0.131, 0.022, 0.134);
      } else if (job === 3) {
        ball(k, 0x8b98a2, 0, 1.72, 0, 0.163, 0.135, 0.166);
        round(k, gold, 0, 1.685, 0, 0.172, 0.035, 0.173);
      } else {
        k.box(boot, 0, 1.249, 0.169, 0.286, 0.305, 0.142);
        k.box(0x995635, 0, 1.304, 0.246, 0.278, 0.142, 0.023);
        k.box(gold, 0, 1.274, 0.266, 0.039, 0.065, 0.021);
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
    parts.push(groups);
  }
  const m = new T.Matrix4(),
    root = new T.Matrix4(),
    temp = new T.Matrix4();
  return (active: Citizen[]) => {
    for (const group of parts) for (const p of group) p.count = 0;
    for (const n of active) {
      const [chest, arm, leg] = parts[(n.id + Math.floor(n.id / 80)) % 6];
      const size = 0.93 + 0.027 * (n.id % 6);
      root
        .makeRotationY(n.rotation)
        .scale(new V(size, size, size))
        .setPosition(n.p.x, 0.024 * Math.abs(n.step), n.p.z);
      chest.setMatrixAt(chest.count++, root);
      for (const side of [-1, 1]) {
        m.copy(root).multiply(
          temp
            .makeRotationX(-n.step * side * 0.42)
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
        p.visible = p.count > 0;
      }
  };
}
