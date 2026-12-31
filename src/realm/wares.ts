import * as T from "three";
import { Kit } from "../art/mesh";
import { V } from "../game/movement";
import type { Citizen } from "./kingdom";
const brass = 0xd9a55e,
  iron = 0x263245,
  paper = 0xffe5ad;
export function wares(scene: T.Scene) {
  const batches: T.InstancedMesh[] = [];
  function make(build: (k: Kit) => void) {
    const k = new Kit();
    build(k);
    const m = k.mesh();
    const obj = new T.InstancedMesh(m.geometry, m.material, 32);
    obj.frustumCulled = false;
    obj.castShadow = obj.receiveShadow = true;
    scene.add(obj);
    batches.push(obj);
    return obj;
  }
  const parcel = make((k) => {
    k.box(paper, 0, 0, 0, 0.23, 0.127, 0.155);
    k.box(0xb06035, 0, 0, 0, 0.233, 0.128, 0.018);
    k.box(0x9f412c, 0, 0, 0, 0.022, 0.131, 0.16);
    k.cyl(0xbf3520, 0, 0.068, 0, 0.03, 0.015);
  });
  const jug = make((k) => {
    k.cyl(0x427e83, 0, 0.053, 0, 0.09, 0.166, 0.77);
    k.cyl(brass, 0, 0.136, 0, 0.076, 0.018);
    k.beam(brass, new V(0, 0.05, 0), new V(0, 0.143, -0.19), 0.023, 0.55);
    k.ring(brass, 0, 0.099, 0.038, 0.091, 0.012, 0, Math.PI / 2);
  });
  const hammer = make((k) => {
    k.beam(0x9b5734, new V(0, 0, 0.083), new V(0, 0, -0.26), 0.023);
    k.box(iron, 0, 0, -0.219, 0.091, 0.178, 0.083);
    k.box(brass, 0, 0, -0.219, 0.093, 0.067, 0.085);
  });
  const lamp = make((k) => {
    k.cyl(0xffce76, 0, -0.091, 0, 0.065, 0.164, 1, 8);
    for (const y of [-0.186, 0.003]) k.cyl(brass, 0, y, 0, 0.084, 0.041, 0.74);
    for (let i = 0; i < 4; i++)
      k.cyl(
        iron,
        0.064 * Math.sin(i * 1.57),
        -0.09,
        0.064 * Math.cos(i * 1.57),
        0.007,
        0.188,
      );
  });
  const benches = make((k) => {
    k.box(0x713822, 0, 0.81, 0, 0.92, 0.095, 0.43);
    k.box(brass, 0, 0.847, 0, 0.93, 0.014, 0.44);
    for (const side of [-1, 1]) {
      k.box(iron, 0.35 * side, 0.4, 0, 0.09, 0.8, 0.34);
      k.box(brass, 0.35 * side, 0.084, 0, 0.109, 0.064, 0.37);
    }
    k.box(0x885036, 0, 0.24, 0, 0.83, 0.065, 0.37);
  });
  const pots = make((k) => {
    for (const x of [-0.24, 0.13]) {
      k.cyl(0xa3593d, x, 0.946, 0, 0.094, 0.19, 1.34);
      for (let i = -2; i <= 2; i++)
        k.beam(
          i % 2 ? 0x508742 : 0x91bf56,
          new V(x, 1, 0),
          new V(x + i * 0.061, 1.24 - i * i * 0.025, (i % 2) * 0.07),
          0.046,
          0.03,
        );
    }
  });
  const vise = make((k) => {
    k.box(iron, 0.14, 0.941, 0, 0.32, 0.166, 0.22);
    k.box(brass, 0.14, 1.04, 0, 0.35, 0.033, 0.19);
    k.rock(0xff862c, 0.12, 1.089, 0, 0.12, 0.05, 0.06, 1);
  });
  const item = new T.Matrix4(),
    adjust = new T.Matrix4(),
    pos = new V();
  function place(batch: T.InstancedMesh) {
    batch.setMatrixAt(batch.count++, item);
  }
  return {
    reset() {
      for (const b of batches) b.count = 0;
    },
    grip(n: Citizen, fore: T.Matrix4) {
      const a = n.activity;
      if (!a.carry && !a.tool) return;
      pos.set(0, -0.313, -0.03).applyMatrix4(fore);
      item.makeRotationY(n.motion.yaw).setPosition(pos);
      if (a.carry) {
        item.elements[13] += 0.059;
        place(parcel);
        return;
      }
      const grow = n.home === 3 || n.home === 8,
        forge = n.home === 2 || n.home === 6 || n.home === 7;
      if (forge) {
        item.multiply(
          adjust.makeRotationX(
            0.16 + a.working * (0.62 * Math.sin(6.2 * a.phase) - 0.12),
          ),
        );
        place(hammer);
      } else if (grow) {
        item.multiply(adjust.makeRotationX(-a.working * 0.94));
        place(jug);
      } else if (n.home === 0 || n.home === 4) {
        place(lamp);
      } else {
        item.scale(pos.set(1.2, 0.42, 1.03));
        place(parcel);
      }
      item
        .makeRotationY(a.direction)
        .setPosition(n.p)
        .multiply(adjust.makeTranslation(0, 0, -0.54));
      place(benches);
      if (grow) place(pots);
      else if (forge) place(vise);
      else {
        item.elements[13] += 0.928;
        place(parcel);
      }
    },
    finish() {
      for (const b of batches) {
        b.visible = b.count > 0;
        if (b.visible) b.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
