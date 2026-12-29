import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { V, clamp } from "../game/movement";
import type { Enemy } from "../game/levels";
import { glow, Kit, gold, cyan, ivory, navy } from "./mesh";
import { machine } from "./machines";

export async function atlas() {
  const { scene } = await new GLTFLoader().loadAsync("./assets/utopia.glb");
  function prefab(name: string, metalness: number) {
    const root = scene.getObjectByName(name)!.clone();
    root.position.setScalar(0);
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness,
      roughness: metalness ? 0.46 : 0.83,
      side: T.DoubleSide,
    });
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = material;
        o.castShadow = o.receiveShadow = !!metalness;
      }
    });
    return { root, material };
  }
  function city() {
    const { root } = prefab("Aurelia", 0);
    const star = glow(cyan, 14);
    star.position.set(-6, 43, -13);
    root.add(star);
    return root;
  }
  function enemy(m: Enemy) {
    const heavy = m.kind === "Guardian" || m.kind === "Sentinel",
      drone = m.kind === "Drone";
    const model =
      heavy || drone ? prefab(heavy ? "Bulwark" : "Kestrel", 0.32) : undefined;
    const obj = model?.root ?? machine(m.kind);
    const mat =
      model?.material ??
      (obj.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>)
        .material;
    const lamp = model
      ? glow(heavy ? cyan : 0xff8814, 1.6)
      : (obj.children[2] as T.Sprite);
    if (model) {
      lamp.position.z = heavy ? 0.84 : 1;
      obj.add(lamp);
    }
    const joints = [-1, 1].map((sign) => {
      const side = sign === 1 ? "R" : "L";
      return {
        sign,
        arm: obj.getObjectByName("Gauntlet" + side),
        leg: obj.getObjectByName("Greave" + side),
        fan: obj.getObjectByName("Fan" + side),
        wing: obj.getObjectByName("Foil" + side),
      };
    });
    if (m.kind === "Guardian") {
      const pack = new Kit();
      for (const s of [-1, 1]) {
        pack.cyl(navy, 0.64 * s, 0.51, -0.62, 0.24, 1.51);
        pack.cyl(gold, 0.64 * s, 1.18, -0.62, 0.26, 0.12);
        pack.box(ivory, 1.05 * s, 0.73, -0.38, 0.64, 0.16, 1.28, -0.23 * s);
        pack.beam(
          gold,
          new V(s * 0.63, 0.88, -0.36),
          new V(s * 1.1, 1.53, -0.61),
          0.2,
          0.01,
        );
      }
      obj.add(pack.mesh());
    }
    let stride = 0,
      last = 0;
    const aim = new V();
    function animate(t: number, target: V) {
      const dt = clamp(t - last, 0, 0.08);
      last = t;
      const alert = m.phase === "alert",
        rushing = m.phase === "charge";
      const speed = m.phase === "ready" ? m.steering.length() : 0;
      stride += dt * speed * 2.35;
      obj.position.copy(m.p);
      const scale = m.radius * (heavy ? 0.62 : 0.86);
      obj.scale.setScalar(scale);
      if (rushing) aim.copy(m.p).add(m.vel);
      else aim.copy(alert ? m.mark : target);
      if (heavy) {
        obj.position.y =
          m.base.p.y + 1.64 * scale + Math.abs(Math.sin(stride)) * 0.062;
        aim.y = obj.position.y;
      }
      obj.lookAt(aim);
      if (!heavy && m.kind !== "Engine") {
        obj.rotateZ(
          m.kind === "Warden"
            ? t * 1.32
            : clamp(m.steering.x * 0.041, -0.35, 0.35),
        );
      }
      for (const { arm, leg, sign, fan, wing } of joints) {
        const step = Math.sin(stride) * sign * Math.min(1, speed / 3);
        if (arm && leg) {
          leg.rotation.x = -0.59 * step;
          arm.rotation.x = alert
            ? 1.22 + m.clock * 0.32
            : rushing
              ? 1.6
              : 0.42 * step + (m.flash ? 0.28 : 0);
          arm.rotation.z = sign * (alert ? 0.42 : 0.08);
        }
        if (fan) fan.rotation.y = sign * t * (alert ? 49 : 31);
        if (wing)
          wing.rotation.z =
            sign * (rushing ? -0.67 : alert ? 0.49 : Math.sin(t * 5.6) * 0.24);
      }
      mat.emissive.set(m.flash ? 0x9d4526 : alert ? 0x63240a : 0);
      lamp.scale.setScalar(
        alert ? 3.7 + Math.sin(t * 30) * 0.64 : 1.35 + Math.sin(t * 6) * 0.14,
      );
      if (model)
        lamp.material.color.set(alert ? 0xff3810 : heavy ? cyan : 0xff8814);
    }
    return { obj, animate };
  }
  return { city, enemy };
}
