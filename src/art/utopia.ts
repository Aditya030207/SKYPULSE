import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { V, clamp } from "../game/movement";
import type { Enemy } from "../game/levels";
import { glow, Kit, gold, cyan, ivory, navy } from "./mesh";
import { attackPose, lensScale } from "./attackPose";
import { slashTrail } from "./strikes";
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
      const arm = obj.getObjectByName("Gauntlet" + side);
      const flare = arm || drone ? glow(0xff8426, 1) : undefined;
      if (flare) {
        if (arm) {
          arm.add(flare);
          flare.position.set(0.33 * sign, -1.37, 0.54);
        } else {
          obj.add(flare);
          flare.position.set(0.54 * sign, -0.27, 1.16);
        }
      }
      return {
        sign,
        flare,
        arm,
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
    const torso = new T.Group();
    const cut = heavy ? slashTrail() : undefined;
    if (cut) {
      // Leave planted feet and the damage arc in the attack frame.
      for (const child of [...obj.children])
        if (!child.name.startsWith("Greave")) torso.add(child);
      obj.add(torso, cut.pivot);
    }
    const petals =
      m.kind === "Warden"
        ? Array.from({ length: 6 }, (_, i) => {
            const hub = new T.Group(),
              part = new Kit();
            part.beam(
              gold,
              new V(0.45, 0, 0),
              new V(-0.26, 0.19, 0.36),
              0.13,
              0.13,
            );
            part.beam(
              0xc36bff,
              new V(-0.26, 0.19, 0.36),
              new V(-0.36, 0.01, 0.41),
              0.103,
              0.4,
            );
            const shard = part.mesh(false);
            hub.rotation.z = (i * Math.PI) / 3;
            hub.add(shard);
            obj.add(hub);
            return shard;
          })
        : [];
    let stride = 0,
      rotor = 0,
      last = 0;
    const aim = new V(),
      facing = new T.Quaternion();
    function animate(t: number, target: V, lens: V) {
      const dt = clamp(t - last, 0, 0.08);
      const snap = !last || t - last > 0.25 || last > t;
      last = t;
      const a = attackPose(m),
        { wind, reach, kick, dive, down, stagger, flinch } = a;
      const alert = m.phase === "alert",
        rushing = m.phase === "charge";
      const speed = m.phase === "ready" ? m.steering.length() : 0;
      stride += dt * speed * 2.35;
      rotor += dt * (31 + 29 * a.charge) * (1 - down);
      obj.position.copy(m.p);
      const boss = m.kind === "Core" || m.kind === "Siphon";
      const scale = m.radius * (heavy ? 0.62 : 0.86);
      obj.scale.setScalar(
        scale * a.scale * (boss ? 1 : lensScale(m, lens, target)),
      );
      if (rushing) aim.copy(m.p).add(m.vel);
      else if (
        (alert || m.released < 0.24) &&
        m.attack !== "slam" &&
        m.attack !== "dive"
      )
        aim.copy(m.mark);
      else aim.copy(target);
      if (heavy) {
        obj.position.y =
          m.base.p.y +
          1.64 * scale +
          Math.abs(Math.sin(stride)) * 0.062 -
          0.91 * down;
        aim.y = obj.position.y;
      } else if (boss) {
        aim.copy(m.p);
        aim.z += 1;
        obj.scale.multiplyScalar(1 - m.shield / 0.9);
      }
      obj.lookAt(aim);
      if (snap || (m.hp && (rushing || alert))) facing.copy(obj.quaternion);
      else if (m.hp) facing.slerp(obj.quaternion, 1 - Math.exp(-dt * 11));
      obj.quaternion.copy(facing);
      const slam = m.attack === "slam",
        sweep = m.attack === "sweep";
      if (heavy) {
        const twist = sweep
          ? a.side * (wind * 0.74 + reach * (0.41 - 1.21 * a.sweep))
          : 0;
        torso.rotation.set(
          (slam ? -0.38 * wind + 0.75 * reach : -0.11 * wind + 0.22 * reach) -
            flinch -
            0.36 * stagger +
            down * 1.19,
          twist,
          0.14 * twist - 0.22 * stagger - 0.33 * down,
        );
        torso.position.y =
          -(slam ? 0.46 * reach : 0.08 * wind) - 0.24 * stagger;
        cut?.update(a.sweep, sweep ? a.trail : 0, a.side, scale);
      } else if (m.kind !== "Engine") {
        obj.rotateZ(
          (m.kind === "Warden"
            ? t * 1.32 + 0.86 * wind
            : clamp(m.steering.x * 0.041, -0.35, 0.35) * (1 - a.charge)) +
            (drone ? 0.21 * a.side * wind : 0) +
            0.35 * stagger +
            down * 2.6,
        );
        if (!boss) {
          obj.translateZ(-0.43 * wind - 0.56 * kick - flinch);
          obj.rotateX(
            -0.29 * wind + 0.21 * reach - 0.37 * kick - flinch + 0.74 * down,
          );
          obj.position.y -= down * down * 1.74;
        }
        for (const p of petals) {
          p.position.set(1.2 + 0.78 * wind + 0.26 * reach, 0, 0.26 + kick);
          p.rotation.y = 0.72 * wind - 0.91 * reach;
        }
      }
      for (const { arm, leg, sign, fan, wing, flare } of joints) {
        const step = Math.sin(stride) * sign * Math.min(1, speed / 3);
        const lead = sign === a.side;
        if (arm && leg) {
          leg.rotation.x =
            -0.59 * step + 0.72 * down + (slam ? 0.46 * reach : 0.19 * stagger);
          const raised = slam
            ? 2.46 * wind + 0.63 * reach
            : sweep
              ? lead
                ? 1.25 * wind + 1.04 * reach
                : 0.43 * wind - 0.33 * reach
              : m.attack === "blast"
                ? 2.06 * wind + 1.24 * reach
                : 0.95 * wind + 1.26 * reach;
          arm.rotation.set(
            0.42 * step - raised - 0.18 + flinch - 0.79 * down,
            sign *
              (sweep && lead
                ? wind * 0.93 - reach * (0.22 + 0.98 * a.sweep)
                : -0.18 * reach),
            sign *
              (0.08 +
                (sweep && lead ? 0.81 : 0.36) * wind +
                0.41 * stagger +
                0.22 * down),
            "YXZ",
          );
        }
        if (flare) {
          const power =
            (sweep && !lead ? 0.15 : 1) * (a.charge + 1.23 * a.trail);
          flare.visible = power > 0.01 || (m.enraged && !!m.hp);
          flare.scale.setScalar(
            (heavy ? 1.42 : 1.1) * power + (m.enraged ? 0.53 : 0),
          );
        }
        if (fan) fan.rotation.y = sign * rotor;
        if (wing) {
          wing.rotation.z =
            sign *
            (Math.sin(t * 5.6) * 0.22 * (1 - dive) +
              0.74 * wind -
              0.62 * dive -
              down);
          wing.rotation.y = sign * (0.78 * dive - 0.24 * wind + 0.43 * reach);
        }
      }
      mat.emissive.set(
        !m.hp
          ? 0xff6b21
          : m.flash
            ? 0x9d4526
            : alert
              ? 0x702809
              : m.enraged
                ? 0x541405
                : 0,
      );
      mat.emissiveIntensity = !m.hp
        ? 1 - down
        : alert
          ? 0.22 + 0.78 * a.charge
          : 1;
      lamp.scale.setScalar(
        (1.25 + Math.sin(t * 6) * 0.13 + 1.92 * a.charge + 2.14 * a.trail) *
          (1 - down),
      );
      if (model)
        lamp.material.color.set(
          alert || m.enraged ? 0xff3810 : heavy ? cyan : 0xff8814,
        );
    }
    return { obj, animate };
  }
  return { city, enemy };
}
