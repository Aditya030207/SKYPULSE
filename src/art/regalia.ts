import * as T from "three";
import { Kit, gold, ivory, TAU } from "./mesh";
import { stage } from "../game/bosses";
import type { Enemy } from "../game/levels";
import { REALISM_CONFIG } from "../realism";

const B = REALISM_CONFIG.bosses;
export function stormCrown(face: T.Group) {
  const kit = new Kit();
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const p = (r: number, z: number) =>
      new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
    kit.beam(gold, p(3.8, 0), p(i % 2 ? 4.6 : 5.8, -0.48), 0.32, 0.025);
    kit.beam(0xff6324, p(3.6, 0.14), p(i % 2 ? 4.55 : 5.6, -0.3), 0.16, 0.012);
  }
  kit.ring(0xff8538, 0, 0, 0, 3.78, 0.064);
  const corona = kit.mesh(false);
  face.add(corona);
  corona.position.z = 4.3;
  return (t: number, open: number, core: Enemy) => {
    corona.visible = open > 0 && core.hp > 0;
    const final = stage(core) === 3;
    corona.rotation.z = t * B.spin;
    corona.scale.setScalar(open * (final ? 1.75 : 1.25));
    corona.material.color.set(final ? 0xff7540 : ivory);
  };
}
