import { scatter, cornea } from "./skin";
import { skins } from "../realm/loadout";
import { handGear } from "../realm/effects";
import { streamers } from "./wind";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clamp } from "../game/movement";
import type { Journey } from "../realm/journey";
import type { Game } from "../game/game";
import { glow, noise } from "./mesh";
export async function character(male = false, sky?: T.Texture) {
  const { scene } = await new GLTFLoader().loadAsync(
    male ? "./assets/cael.glb?rig=4" : "./assets/runner.glb?rig=4",
  );
  const materials = new Map<string, T.MeshStandardMaterial>();
  const joints: Record<string, T.Object3D> = {},
    plates = new Set<T.MeshStandardMaterial>();
  scene.traverse((o) => {
    joints[o.name] = o;
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material as T.MeshStandardMaterial;
      materials.set(m.name, m);
      if (m.name === "plate") plates.add(m);
      if (
        sky &&
        ["rivet", "chrome", "lens", "trim", "plate", "gold"].includes(m.name)
      ) {
        m.envMap = sky;
        m.envMapIntensity = m.name === "lens" ? 1.84 : 0.68;
      }
      if (m.name === "skin") scatter(m);
      if (m.name === "lip") m.roughness = 0.48;
      if (["whites", "iris"].includes(m.name)) cornea(m, sky);
      if (m.name === "catchlight") m.emissive.set(0xfffcef);
      if (m.name === "lens") {
        m.side = T.DoubleSide;
        m.roughness = 0.145;
      }
      if (
        [
          "trim",
          "linen",
          "denim",
          "hide",
          "suit",
          "plate",
          "cloth",
          "gold",
        ].includes(m.name)
      ) {
        m.map = noise;
        m.bumpMap = noise;
        m.bumpScale = 0.0014;
      }
      if (["suit", "linen", "hide", "cloth"].includes(m.name)) {
        m.roughness = 0.8;
        // Object-space weave stays fixed to the rigid joint, including
        // unwrapped panels. Fade fibres out below a pixel to avoid moiré.
        m.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying vec3 weave;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nweave=position;",
            );
          shader.fragmentShader =
            "varying vec3 weave;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              `#include <color_fragment>
            vec2 loom = vec2(weave.x+.51*weave.z,weave.y+.35*weave.z)*950.;
            float thread = sin(loom.x+loom.y)*cos(loom.y-loom.x);
            float fade=1.-smoothstep(1.,3.2,length(fwidth(loom)));
            diffuseColor.rgb *= 1.+.115*thread*fade;`,
            );
        };
      }
    }
  });
  const core = glow(0x00fbff, 0.56);
  core.position.set(0, 0.326, 0.202);
  joints.chest.add(core);
  const wind = streamers(joints, male);
  const equipment = handGear(joints.foreR);
  let spread = 0;
  let previous: Game | Journey | undefined;
  function update(g: Game | Journey, t: number, alpha: number) {
    const { r, fight } = g,
      time = r.time,
      air = !r.ground,
      run = clamp(r.speed / 10, 0, 1),
      leap = air ? 1 : 0,
      fly = r.glide || r.dash > 0.3;
    const reset = previous !== g || scene.position.distanceToSquared(r.p) > 81;
    previous = g;
    if (reset) {
      spread = 0;
      scene.rotation.y = -r.facing;
    }
    const smooth = reset ? 1 : 1 - Math.exp(-t * 18),
      sin = Math.sin;
    function pose(key: string, x = 0, y = 0, z = 0) {
      const o = joints[key].rotation;
      o.x += (x - o.x) * smooth;
      o.y += (y - o.y) * smooth;
      o.z += (z - o.z) * smooth;
    }
    const profile = "data" in g ? g.data.profile : undefined;
    const skin = skins[profile?.skin ?? 0],
      cloth = !profile?.skin && male ? 0x199c9b : skin.cloth;
    equipment(profile?.weapon ?? 0, !!profile && fight.shot > 0);
    if (profile) {
      for (const [name, value] of Object.entries({
        plate: male && !profile.skin ? 0x8ca4b0 : skin.plate,
        suit: skin.suit,
        cloth,
        lining: cloth,
        linen: skin.jacket,
        energy: skin.light,
      })) {
        materials.get(name)?.color.set(value);
      }
      materials.get("energy")?.emissive.set(skin.light);
      core.material.color.set(skin.light);
    } else
      for (const m of plates)
        m.color.set([male ? 0x799aab : 0xd8cfbc, 0xff7031, 0x26bcda][g.s.skin]);
    scene.position.lerpVectors(r.prev, r.p, alpha);
    const diff = -r.facing - scene.rotation.y;
    scene.rotation.y += Math.atan2(sin(diff), Math.cos(diff)) * smooth;
    const stride = r.stride;
    const carry = air && !fly && !r.rope ? clamp(r.launch / 0.25, 0, 1) : 0;
    const landing = clamp(r.land / 0.25, 0, 1);
    const shooting = fight.shot > 0 || !!fight.focus;
    const recoil = clamp((fight.shot - 0.12) / 0.09, 0, 1);
    const idle = air || shooting || fight.slash > 0 ? 0 : 1 - run;
    const shift = idle * (0.78 + 0.22 * sin(time * 1.6));
    const heel = Math.abs(sin(stride));
    spread += ((r.glide ? 1 : 0) - spread) * (1 - Math.exp(-t * 10));
    const swing = sin(stride) * run,
      attack = fight.slash
        ? (fight.combo === 2 ? 0.44 : 0.29) - fight.slash
        : -1;
    joints.hips.position.x = 0.024 * shift + 0.017 * swing * (1 - leap);
    joints.chest.position.y =
      (joints.chest.userData.rest ??= joints.chest.position.y) +
      0.006 * idle * sin(time * 2.5);
    joints.hips.position.y =
      0.965 +
      (air ? 0 : (0.018 - 0.074 * heel) * run + 0.008 * sin(time * 4)) -
      landing * 0.096;
    pose(
      "hips",
      g.death
        ? -1.5
        : r.stun
          ? 0.26
          : fly
            ? -0.98
            : r.rope
              ? -0.78
              : air
                ? -0.23 - carry * 0.68
                : 0,
      0,
      r.wall ? 0.13 : 0.042 * shift - r.bank * (fly ? 0.58 : air ? 0.29 : 0.16),
    );
    pose(
      "chest",
      -0.035 - run * 0.17 - landing * 0.24 + recoil * 0.12,
      attack >= 0
        ? 1.4 - attack * 8
        : shooting
          ? 0.24
          : -swing * 0.21 + 0.135 * shift,
      -0.068 * shift,
    );
    pose(
      "head",
      fly ? 0.85 : r.rope ? 0.64 : air ? 0.13 + carry * 0.55 : run * 0.17,
      -0.117 * shift + 0.019 * idle * sin(time * 1.3),
      0.023 * sin(time * 2),
    );
    pose("goggles", 0);
    wind(r, t, cloth, skin.light, reset);
    for (const s of [-1, 1]) {
      const k = s === 1 ? "R" : "L",
        cycle = s * swing;
      // Solve each leg against a foot path. The stance foot sweeps back
      // under the hip while the other heel lifts and passes it.
      const passing = Math.max(0, s * Math.cos(stride));
      const ahead = cycle * 0.33 - 0.02;
      const drop = joints.hips.position.y - 0.055 - 0.12 - passing * run * 0.29;
      const thigh = 0.432,
        shin = 0.368;
      const knee = -Math.acos(
        clamp(
          (ahead * ahead + drop * drop - thigh * thigh - shin * shin) /
            (2 * thigh * shin),
          -1,
          1,
        ),
      );
      const flex =
        Math.atan2(ahead, drop) -
        Math.atan2(shin * sin(knee), thigh + shin * Math.cos(knee));
      const kick = sin(time * 5 + s) * 0.13;
      pose(
        "thigh" + k,
        air
          ? fly
            ? -0.08 + s * 0.14 * sin(time * 3.7)
            : s > 0
              ? (r.rope ? 0.32 : 0.95 - carry * 0.54) + kick
              : -0.22 + kick
          : flex,
        0,
        s * (0.075 + leap * 0.15),
      );
      pose(
        "shin" + k,
        air ? (fly ? -0.32 : s > 0 ? -1.17 + carry * 0.6 : -0.77) : knee,
      );
      pose("foot" + k, air ? -0.15 : -(flex + knee) * 0.96);
      const arm = s > 0 && (r.rope || shooting || attack >= 0);
      pose(
        "arm" + k,
        g.finale
          ? 1.52
          : arm
            ? r.rope
              ? 2.49
              : 1.46 + recoil * 0.16
            : fly
              ? -0.2
              : air
                ? 0.25 - carry * 0.54
                : -cycle * 0.74 - 0.14,
        attack >= 0 && s > 0 ? 1.1 - attack * 7 : 0,
        s *
          (arm
            ? 0.1
            : fly
              ? 1.42
              : air
                ? 0.88 + carry * 0.29
                : 0.175 +
                  idle * (s > 0 ? 0.11 : 0.025) +
                  0.025 * sin(time * 2.5)),
      );
      pose(
        "fore" + k,
        arm
          ? 0.17
          : air
            ? 0.2
            : 0.23 + run * 0.86 + idle * (s > 0 ? 0.37 : 0.094),
      );
      joints["wing" + k].visible = r.wings || g.s.skills.includes("Cable");
      pose(
        "wing" + k,
        0,
        0,
        s * (0.08 + spread * (1.35 + 0.09 * sin(time * 4))),
      );
      joints["wing" + k].scale.y =
        1 + spread * (2.6 + (profile?.wing ?? 0) * 0.48);
    }
    joints.blade.visible = attack >= 0 || (!air && !fight.shot);
    pose("blade", attack >= 0 ? Math.PI : 0, attack >= 0 ? -0.72 : 0.36);
    core.scale.setScalar(
      (r.over ? 1.4 : 0.28) + r.energy * 0.001 + sin(time * 6) * 0.06,
    );
  }
  return { scene, update, joints };
}
