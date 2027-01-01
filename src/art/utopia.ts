import { regalia } from "./regalia";
import * as T from "three";
import { model } from "./model";
import { V, clamp } from "../game/movement";
import type { Enemy } from "../game/levels";
import { halo, glow, Kit, gold, cyan, ivory, navy } from "./mesh";
import { attackPose, lensScale } from "./attackPose";
import { slashTrail } from "./strikes";
import { machineFall } from "../realm/fall";
import { REALISM_CONFIG, on } from "../realism";
import { ActorTravel, contact, recoil } from "./actorMotion";
import { machine } from "./machines";

export async function atlas() {
  const { scene } = await model("./assets/utopia.glb");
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
    const { travel: B, impact: I, strike: S } = REALISM_CONFIG.actors;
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
    const crest = m.kind === "Guardian" ? regalia(obj) : undefined;
    const torso = new T.Group();
    const cut = heavy ? slashTrail() : undefined;
    if (cut) {
      // Leave planted feet and the damage arc in the attack frame.
      for (const child of [...obj.children])
        if (!child.name.startsWith("Greave")) torso.add(child);
      obj.add(torso, cut.pivot);
    }
    let footprint: T.Mesh | undefined;
    // Ground the stance even on the no-shadow graphics preset.
    if (heavy) {
      footprint = new T.Mesh(
        new T.PlaneGeometry(3.4, 2.7),
        new T.MeshBasicMaterial({
          map: halo,
          transparent: true,
          depthWrite: false,
          color: 0x24152c,
          opacity: B.footprintOpacity,
        }),
      );
      footprint.rotation.x = -Math.PI / 2;
      footprint.position.y = -1.59;
      obj.add(footprint);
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
    const travel = new ActorTravel(),
      front = new V();
    let rotor = 0,
      last = 0;
    const aim = new V(),
      facing = new T.Quaternion();
    const fall = heavy ? machineFall(obj) : undefined;
    function animate(t: number, target: V, lens: V, reduced = false) {
      const dt = clamp(t - last, 0, 0.08);
      const snap =
        !last ||
        t - last > B.reset ||
        last > t ||
        obj.position.distanceToSquared(m.p) > 100;
      last = t;
      const a = attackPose(m),
        { wind, reach, kick, dive, down, slump: stagger } = a;
      crest?.(m, t, wind, down, reduced);
      const alert = m.phase === "alert",
        rushing = m.phase === "charge";

      rotor += dt * (31 + 29 * a.charge) * (1 - down);
      if (footprint) footprint.visible = m.hp > 0;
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
        obj.position.y = m.base.p.y + 1.651 * scale - 0.91 * down;
        aim.y = obj.position.y;
      } else if (boss) {
        aim.copy(m.p);
        aim.z += 1;
        obj.scale.multiplyScalar(1 - m.shield / 0.9);
      }
      obj.lookAt(aim);
      if (snap || (m.hp && (rushing || (alert && m.clock < 0.18))))
        facing.copy(obj.quaternion);
      else if (m.hp) facing.slerp(obj.quaternion, 1 - Math.exp(-dt * B.turn));
      obj.quaternion.copy(facing);
      const slam = m.attack === "slam",
        sweep = m.attack === "sweep";
      front.set(0, 0, 1).applyQuaternion(facing);
      const yaw = Math.atan2(front.x, front.z),
        hit = recoil(m, yaw);
      travel.sample(m, t, yaw);
      // The foot cycle uses measured travel, including backing and strafing.
      const stride = travel.distance / scale,
        walk =
          clamp(travel.speed / B.heavySpeed, 0, 1) * (1 - stagger) * (1 - down),
        shift =
          Math.sin((stride / B.heavyCycle) * Math.PI * 2) * B.heavyShift * walk;
      const { hips, shoulders, hand } = a.cut;
      const brace = a.swing * (slam || sweep ? S.brace : 0);
      if (heavy) {
        const twist = sweep
          ? a.side * S.sweepTurn * a.swing * (1 - hips - shoulders)
          : shift + (slam ? 0 : a.side * wind * brace);
        const drive = slam ? reach : 0;
        torso.rotation.set(
          (slam
            ? -0.38 * wind + S.slamPitch * drive
            : -0.11 * wind + 0.22 * reach) +
            I.pitch * hit.forward -
            S.recoil * kick * (slam || sweep ? 0 : 1) -
            0.36 * stagger +
            down * 1.19,
          twist - hit.side * I.roll,
          0.14 * twist -
            I.roll * hit.side -
            0.22 * stagger -
            0.33 * down -
            shift,
        );
        torso.position.set(
          shift + hit.side * I.push,
          -S.slamDrop * drive -
            0.08 * wind -
            I.staggerDrop * stagger +
            hit.vertical * I.push +
            Math.abs(shift),
          hit.forward * I.push + brace * (hips - hand) + S.brace * reach,
        );
        cut?.update(
          a.sweep,
          sweep ? a.trail : 0,
          a.side,
          scale,
          obj.position.y - m.base.p.y,
        );
      } else if (m.kind !== "Engine") {
        obj.rotateZ(
          (m.kind === "Warden"
            ? t * 1.32 + 0.86 * wind
            : travel.bank * (1 - a.charge)) +
            (drone ? 0.21 * a.side * wind : 0) +
            -hit.side * I.roll +
            0.35 * stagger +
            down * 2.6,
        );
        if (!boss) {
          obj.translateZ(-0.43 * wind - 0.56 * kick + hit.forward * I.push);
          obj.translateX(hit.side * I.push);
          obj.translateY(hit.vertical * I.push);
          obj.rotateX(
            -0.29 * wind +
              0.21 * reach -
              S.recoil * kick +
              I.pitch * hit.forward +
              0.74 * down,
          );
          obj.position.y -= down * down * 1.74;
        }
        for (const p of petals) {
          p.position.set(1.2 + 0.78 * wind + 0.26 * reach, 0, 0.26 + kick);
          p.rotation.y = 0.72 * wind - 0.91 * reach + hit.echo * I.guardRaise;
        }
      }
      for (const { arm, leg, sign, fan, wing, flare } of joints) {
        const lead = sign === a.side;
        if (arm && leg) {
          const foot = contact(stride, B.heavyCycle, sign === 1 ? 0 : 0.5);
          const step = foot.offset * walk;
          // Pivot the existing rigid greave. Compensate for the shoe's
          // rotated bottom corner so the supporting sole meets the deck.
          const angle = Math.asin(clamp((-step * travel.z) / 1.181, -1, 1));
          leg.rotation.x = angle + 0.72 * down;
          const h =
            1.181 * Math.cos(angle) +
            Math.max(0.529 * Math.sin(angle), -0.317 * Math.sin(angle));
          leg.position.set(
            sign * (0.35 + brace * 0.5) + step * travel.x,
            h - 1.651 + B.heavyLift * foot.lift * walk,
            0,
          );
          // Follow the measured torso lead and later wrist acceleration.
          // A sweep crosses the chest, a slam commits both hands to the floor.
          const raised = slam
            ? a.swing *
              (S.slamHeight -
                (S.slamHeight - 0.67) * Math.min(1, hand * S.handFinish))
            : sweep
              ? lead
                ? 1.25 * wind + 1.04 * reach
                : 0.43 * wind - 0.33 * reach
              : m.attack === "blast"
                ? 2.06 * wind + 1.24 * reach
                : (lead || m.attack === "volley" ? 1 : 0.34) *
                  (0.95 * wind + 1.26 * reach);
          arm.rotation.set(
            step * travel.z -
              raised -
              0.18 +
              hit.echo * I.pitch -
              0.79 * down -
              (slam ? -1 : lead ? 1 : 0) * S.armDrive * a.snap +
              a.echo * I.twist * (1 - sign * hit.side),
            sign *
              (sweep && lead
                ? S.sweepArc * a.swing * (1 - 2 * hand)
                : -0.18 * reach),
            sign *
              (0.08 +
                (sweep && lead ? 0.81 : 0.36) * wind +
                I.guardRaise * stagger +
                0.22 * down +
                I.roll * hit.echo * (1 + Math.max(0, -hit.side * sign))),
            "YXZ",
          );
        }
        if (flare) {
          const power =
            ((sweep || m.attack === "shot") && !lead ? 0.15 : 1) *
            (a.charge + 1.23 * a.trail);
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
              B.downbeat * wind +
              I.roll * hit.echo +
              S.wingFold * (a.echo - a.snap) -
              0.62 * dive -
              down);
          wing.rotation.z += travel.bank * B.bankWing;
          wing.rotation.x =
            I.twist * (hit.forward + sign * hit.side) - S.armDrive * kick;
          wing.rotation.y =
            sign * (0.78 * dive - 0.24 * wind + 0.43 * reach - kick * S.recoil);
        }
      }
      mat.emissive.set(
        !m.hp
          ? 0xff6b21
          : m.flash
            ? 0x522912
            : alert
              ? 0x702809
              : m.enraged
                ? 0x541405
                : 0,
      );
      mat.emissiveIntensity = !m.hp
        ? 1 - down
        : m.flash
          ? 1 - T.MathUtils.smoothstep(m.impactAge, I.rise, I.flashTime)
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
      if (fall) {
        const blade = Number.isFinite(m.bladeAt);
        const active =
          !m.hp && m.falling > 0 && !reduced && on(15) && (!blade || on(14));
        const delay = blade ? REALISM_CONFIG.animation.impactDelay : 0;
        const age = Math.max(0, 1 - m.falling - delay / m.fallDuration);
        fall(
          active ? age * REALISM_CONFIG.actors.impact.fallTime : -1,
          m.base.p.y,
          scale,
          blade ? undefined : m.impact,
        );
      }
    }
    return { obj, animate };
  }
  return { city, enemy };
}
