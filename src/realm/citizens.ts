import { wares } from "./wares";
import * as tailor from "./tailor";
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
  const C = REALISM_CONFIG.actors.crowd,
    lookConfig = REALISM_CONFIG.portrait;
  const goods = wares(scene);
  const faces = heads.map((head) => portraitBatch(scene, head));
  const skinTones = [
    0xc7855f, 0xfff7e4, 0xdaa580, 0x996441, 0xecc9a1, 0xc89374, 0xffdfbc,
    0xecbea7,
  ];
  const brow = new T.Matrix4(),
    neck = new T.Matrix4(),
    shape = new V();
  const uniforms = [0x99432b, 0x425975, 0x416958, 0x293848, 0x714b63, 0x966036],
    gold = 0xe1b165,
    boot = 0x35222b;
  const parts: T.InstancedMesh[][] = [];
  for (let job = 0; job < 6; job++) {
    const coat = uniforms[job],
      skin = [0x995336, 0xcc8855, 0xe2a47b, 0xa46743][job % 4],
      hair = [0x351f29, 0x5e3424, 0x312534, 0x796c62, 0x432e2b, 0x412721][job];
    const groups: T.InstancedMesh[] = [];
    function make(fn: (kit: Kit) => void) {
      const k = new Kit();
      fn(k);
      const part = k.mesh();
      part.geometry.deleteAttribute("normal");
      part.geometry = mergeVertices(part.geometry, 0.00004);
      part.geometry.computeVertexNormals();
      if (
        groups.length < 7 &&
        part.material instanceof T.MeshStandardMaterial
      ) {
        part.material.roughness = REALISM_CONFIG.portrait.fabricRoughness;
        const uv = part.geometry.getAttribute("uv");
        for (let j = 0; j < uv.count; j++) {
          uv.setXY(j, uv.getX(j) * 10, uv.getY(j) * 15);
        }
        part.material.bumpMap = part.material.map;
        part.material.bumpScale = REALISM_CONFIG.portrait.fabricBump;
      }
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
    const ball = tailor.bead;
    make((k) => {
      tailor.jacket(k, coat, job, skin);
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
    make((k) => tailor.sleeve(k, coat));
    make((k) => {
      tailor.cuff(k, coat);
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
    });
    make(tailor.trousers);
    make(tailor.gaiter);
    make(tailor.shoe);
    make((k) => tailor.scarf(k, job));
    make((k) => tailor.style(k, job, hair, coat));
    make((k) => tailor.distantFace(k, 0xc68a69, hair));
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
  const sleeveTint = new T.Color(),
    tint = new T.Color(),
    scale = new V(),
    torso = new T.Matrix4(),
    angle = new T.Euler();
  return (active: Citizen[], time: number, camera: V, player: V) => {
    for (const { obj } of faces) obj.count = 0;
    goods.reset();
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
      const a = n.activity;
      const { moving, distance, look, brace, wave: greeting } = n.motion;
      const pause = 1 - moving;
      const shift = pause * 0.032 * Math.sin(time * 1.64 + n.id);
      const safe = (1 - brace) * (1 - greeting);
      const work = safe * a.working;
      const offer = safe * a.reach;
      const nod =
        a.listening && time ? Math.sin(a.phase * 6.4) * 0.088 * safe : 0;
      const talk = a.speaking && time ? a.gesture * safe : 0;
      const swing = work * (time ? Math.sin(6.2 * a.phase) : 0);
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
                -offer * 0.105 -
                  C.bracePitch * brace -
                  work * 0.12 +
                  swing * 0.07,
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
          [0xfff3de, 0xb1d7ec, 0xebbba3, 0xc8bee3, 0xeee3d8][variant % 5],
        ),
      );
      sleeveTint.copy(tint);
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
                : -offer * 0.18 - work * 0.21 + nod + talk * 0.04),
            glance - turn + look,
            0.031 * Math.cos(gaze),
          ),
        ),
      );
      neck.scale(shape.set((0.99 + (variant % 3) * 0.04) / width, 1, 0.99));
      brow.copy(neck).multiply(temp.makeTranslation(0, -1.494, 0.012));
      hat.setMatrixAt(hat.count++, brow);
      // The street model and its compact distance proxy share a complexion.
      tint.set(skinTones[variant % skinTones.length]);
      if (camera.distanceToSquared(n.p) < lookConfig.faceDistance ** 2) {
        const { obj: f, feeling, featuresAt } = faces[model];
        const { blink, smile } = expressionAt(
          n.id,
          time,
          n.greeting || a.speaking,
        );
        feeling.setXY(
          f.count,
          Math.max(blink, brace ** 3),
          smile * (1 - brace),
        );
        featuresAt.setXYZ(
          f.count,
          ((variant % 5) - 2) * lookConfig.jawVariation,
          (((n.id * 7) % 5) - 2) * lookConfig.noseVariation,
          model ? (variant % 3) * lookConfig.stubble : 0,
        );
        f.setColorAt(f.count, tint);
        f.setMatrixAt(f.count++, neck);
      } else {
        distant.setColorAt(distant.count, tint);
        distant.setMatrixAt(distant.count++, brow);
      }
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
        const primary = side === (a.receiver ? -1 : 1);
        const present = primary ? offer : 0.16 * offer;
        const holding = primary && (a.tool || a.carry) ? safe * (1 - offer) : 0;
        const show = primary
          ? a.tool || a.carry
            ? 0
            : talk * 0.52 * (1 - offer)
          : 0.14 * talk;
        const grip = primary ? work : work * 0.32;
        const greet = side > 0 && !(primary && (a.tool || a.carry)) ? wave : 0,
          f = side < 0 ? left : right;
        m.copy(torso).multiply(
          temp
            .makeRotationFromEuler(
              angle.set(
                f.arm * (1 - holding) * (1 - present) +
                  present * 1.1 +
                  holding * 0.45 +
                  grip * 0.27 +
                  (primary ? swing * 0.21 : 0) +
                  C.shieldArm * brace +
                  greet * 1.06 +
                  show * 0.57 +
                  0.038 * Math.sin(gaze * 2 + side),
                0,
                side *
                  (0.113 +
                    0.022 * Math.sin(gaze) +
                    0.18 * show -
                    0.22 * present) +
                  greet * 1.04,
              ),
            )
            .setPosition(0.196 * side, 1.374, 0),
        );
        arm.setColorAt(arm.count, sleeveTint);
        fore.setColorAt(fore.count, sleeveTint);
        arm.setMatrixAt(arm.count++, m);
        m.multiply(
          temp
            .makeRotationFromEuler(
              angle.set(
                f.elbow * (1 - present) +
                  present * 0.42 +
                  holding * 0.73 +
                  grip * 0.12 +
                  (primary ? swing * 0.27 : 0) +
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
        if (primary) goods.grip(n, m);
        m.copy(root).multiply(
          temp.makeRotationX(f.thigh).setPosition(0.088 * side, f.hip, 0),
        );
        leg.setMatrixAt(leg.count++, m);
        m.multiply(temp.makeRotationX(f.bend).setPosition(0, -thighLength, 0));
        shin.setMatrixAt(shin.count++, m);
        m.copy(root).multiply(
          temp
            .makeRotationX(f.toe)
            .setPosition(0.088 * side, 0.075 + f.lift, f.z),
        );
        foot.setMatrixAt(foot.count++, m);
      }
    }
    goods.finish();
    contacts.instanceMatrix.needsUpdate = true;
    for (const { obj: f, feeling, featuresAt } of faces) {
      feeling.needsUpdate = featuresAt.needsUpdate = true;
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
