import { performanceLayer } from "../realm/performance";
import { REALISM_CONFIG as cfg, on } from "../realism";
import { scatter, cornea, expression } from "./skin";
import { skins } from "../realm/loadout";
import { handGear } from "../realm/effects";
import { streamers } from "./wind";
import * as T from "three";
import { model } from "./model";
import { clamp } from "../game/movement";
import type { Journey } from "../realm/journey";
import type { Game } from "../game/game";
import { glow, noise } from "./mesh";
export async function character(male = false, sky?: T.Texture) {
  const { scene } = await model(
    male ? "./assets/cael.glb?rig=7" : "./assets/runner.glb?rig=7",
  );
  const materials = new Map<string, T.MeshStandardMaterial>();
  const joints: Record<string, T.Object3D> = {},
    plates = new Set<T.MeshStandardMaterial>();
  const faces: T.Mesh[] = [];
  scene.traverse((o) => {
    joints[o.name] = o;
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material as T.MeshStandardMaterial;
      materials.set(m.name, m);
      if (o.parent?.name === "headShell" && expression(o, m.name))
        faces.push(o);
      if (m.name === "plate") plates.add(m);
      if (
        sky &&
        [
          "rivet",
          "chrome",
          "porcelain",
          "carbon",
          "lens",
          "trim",
          "plate",
          "gold",
        ].includes(m.name)
      ) {
        m.envMap = sky;
        m.envMapIntensity = m.name === "lens" ? 1.84 : 0.68;
      }
      if (["hair", "umber", "locks", "stubble"].includes(m.name)) {
        m.side = T.DoubleSide;
        m.roughness = m.name === "stubble" ? 0.92 : cfg.portrait.hairRoughness;
      }
      if (m.name === "complexion") {
        m.color.set(male ? 0xd7ad96 : 0xffe8d8);
        if (m.map) m.map.anisotropy = 4;
        scatter(m, male);
      } else if (m.name === "skin") {
        m.color.set(male ? 0x996144 : 0xd6997d);
        scatter(m);
      }
      if (m.name === "brow" || m.name === "lashes") {
        m.side = T.DoubleSide;
        m.roughness = 0.92;
        m.color.set(0x251516);
      }
      if (m.name === "iris") m.color.set(male ? 0x855832 : 0x38706e);
      if (m.name === "pupil") m.roughness = 0.35;
      if (["whites", "iris"].includes(m.name)) cornea(m, sky);
      if (m.name === "catchlight") m.emissive.set(0xaaa2a1);
      if (m.name === "lens") {
        m.side = T.DoubleSide;
        m.roughness = cfg.portrait.lensRoughness;
        m.color.set(0x075d72);
        m.metalness = 0.81;
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            float fresnel=1.-max(0.,dot(normal,normalize(vViewPosition)));
            float lip=smoothstep(.035,.36,-normal.y);
            outgoingLight=outgoingLight*vec3(.65,1.18,1.05)+vec3(.01,.28,.29)*(lip+fresnel*fresnel);
            #include <opaque_fragment>`,
          );
        };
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
      if (
        ["porcelain", "carbon", "rivet", "chrome", "plate"].includes(m.name)
      ) {
        m.map = noise;
        m.side = T.DoubleSide;
        m.roughness =
          m.name === "porcelain"
            ? cfg.portrait.ceramicRoughness
            : cfg.portrait.metalRoughness;
        if (m.name === "porcelain")
          m.envMapIntensity = cfg.portrait.shoulderReflection;
        m.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying vec3 machined;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nmachined=position;",
            );
          shader.fragmentShader =
            "varying vec3 machined;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              `#include <color_fragment>
            vec2 plane=vec2(machined.x+.71*machined.z,machined.y+.34*machined.z);
            vec2 grain=plane*vec2(2.,7.);
            float marks=texture2D(map,grain).x;
            float scars=smoothstep(.958,.995,texture2D(map,plane*vec2(.87,8.7)).y);
            diffuseColor.rgb*=.65+.36*marks-.39*scars;
            diffuseColor.rgb+=scars*.014;`,
            );
        };
      }
      if (
        [
          "suit",
          "linen",
          "hide",
          "cloth",
          "denim",
          "lining",
          "vellum",
        ].includes(m.name)
      ) {
        m.map = noise;
        m.roughness =
          m.name === "hide"
            ? cfg.portrait.leatherRoughness
            : cfg.portrait.jacketRoughness;
        m.side = T.DoubleSide;
        m.customProgramCacheKey = () => "tailored-" + m.name;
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
            vec2 warp=vec2(weave.x+.77*weave.z,weave.y+.22*weave.z);
            float grain=texture2D(map,warp*vec2(6.3,3.9)).r;
            float wash=texture2D(map,warp*.31).r;
            float worn=smoothstep(.92,1.,texture2D(map,warp*vec2(.41,1.25)).x);
            diffuseColor.rgb *= (.49+.29*grain+.29*wash) * (1.+.19*thread*fade);
            diffuseColor.rgb += ${m.name === "hide" ? "vec3(.029,.015,.009)" : "vec3(.012)"}*(worn+abs(wash-grain));
            `,
            );
        };
      }
    }
  });
  const core = glow(0x00fbff, 0.56);
  core.position.set(0, 0.326, 0.202);
  joints.chest.add(core);
  const wind = streamers(joints, male);
  const motion = performanceLayer(scene, joints);
  const equipment = handGear(joints.foreR);
  let spread = 0,
    draw = 0;
  const bladeRest = joints.blade.scale.clone();
  let previous: Game | Journey | undefined;
  let secondary: (() => void) | undefined;
  function update(g: Game | Journey, t: number, alpha: number) {
    motion.base();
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
    const profile = fight.profile;
    const skin = skins[profile?.skin ?? 0],
      cloth = !profile?.skin && male ? 0x199c9b : skin.cloth;
    const weapon = profile?.weapon ?? 0;
    const flash =
      weapon === fight.lastWeapon
        ? Math.max(0, 1 - fight.shotAge / cfg.arsenal.flashTime)
        : 0;
    const tuning = cfg.arsenal;
    const age = weapon === fight.lastWeapon ? fight.shotAge : Infinity;
    // Spring back through neutral after the kick. Duration follows the weapon.
    const u = Math.min(1, age / tuning.recoilDuration[weapon]);
    const spring = Math.sin(2 * Math.PI * u) * (1 - u) ** 2 * 1.65;

    const melee =
      !g.death &&
      (fight.slash > 0 || (fight.comboTime > 0 && !fight.aiming && !r.rope));
    draw = reset
      ? Number(melee)
      : clamp(
          draw + (melee ? t / tuning.bladeDraw : -t / tuning.bladeRetract),
          0,
          1,
        );
    const edge = T.MathUtils.smoothstep(draw, 0, 1);
    joints.blade.scale.copy(bladeRest);
    joints.blade.scale.z *= Math.max(0.001, edge);
    equipment(
      weapon,
      flash,
      edge,
      time,
      t,
      spring,
      u,
      fight.aiming,
      g.death > 0,
    );
    if (profile) {
      for (const [name, value] of Object.entries({
        porcelain: profile.skin ? skin.plate : male ? 0x798889 : 0xcbbca1,
        denim: profile.skin ? skin.jacket : male ? 0x142932 : 0x293847,
        plate: male && !profile.skin ? 0x8ca4b0 : skin.plate,
        suit: skin.suit,
        cloth,
        lining: new T.Color(cloth)
          .multiplyScalar(cfg.portrait.liningShade)
          .getHex(),
        linen: skin.jacket,
        energy: skin.light,
      })) {
        materials.get(name)?.color.set(value);
      }
      materials.get("energy")?.emissive.set(skin.light);
      core.material.color.set(skin.light);
      const armor = "data" in g ? g.route?.s.skin : g.s.skin;
      if (armor) {
        for (const m of plates) m.color.set(armor === 1 ? 0xff7031 : 0x26bcda);
      }
    } else
      for (const m of plates)
        m.color.set([male ? 0x799aab : 0xd8cfbc, 0xff7031, 0x26bcda][g.s.skin]);
    scene.position.lerpVectors(r.prev, r.p, alpha);
    const diff = -r.facing - scene.rotation.y;
    scene.rotation.y += Math.atan2(sin(diff), Math.cos(diff)) * smooth;
    const stride = r.stride;
    const carry = air && !fly && !r.rope ? clamp(r.launch / 0.25, 0, 1) : 0;
    const realm = "data" in g ? g : undefined;
    const landing = clamp(r.land / (realm ? cfg.motion.landTime : 0.25), 0, 1);
    const squash = realm?.compression ?? 0;
    const shooting = fight.aiming || !!fight.focus;
    const recoil = spring * cfg.arsenal.kick[weapon];
    const cycle = (time + (male ? 0.27 : 0)) % 6.78;
    const blink = Math.max(
      0,
      1 - Math.abs(cycle - 1.81) / 0.116,
      1 - Math.abs(cycle - 5.38) / 0.105,
    );
    for (const mesh of faces) {
      if (
        ["pupil", "iris", "catchlight"].includes(
          (mesh.material as T.Material).name,
        )
      ) {
        const look =
          shooting || g.death ? 0 : Math.tanh(5 * sin(time * 1.13 + 0.51));
        mesh.position.x = look * 0.00059;
        mesh.position.y = look * 0.00019;
      }
      const w = mesh.morphTargetInfluences!;
      w[0] = g.death ? 1 : T.MathUtils.smoothstep(blink, 0, 0.85);
      w[1] = !air && !g.death && !shooting ? 0.6 + 0.3 * sin(time * 1.62) : 0;
    }
    const idle = air || shooting || fight.slash > 0 ? 0 : 1 - run;
    const shift = idle * (0.78 + 0.22 * sin(time * 1.6));
    const heel = Math.abs(sin(stride));
    spread += ((r.glide ? 1 : 0) - spread) * (1 - Math.exp(-t * 10));
    const swing = sin(stride) * run,
      attack = fight.slash
        ? (fight.combo === 2 ? 0.44 : 0.29) - fight.slash
        : -1;
    // Climb and vault poses offset the pelvis from the wall for one frame.
    // Reset the depth channel along with the lateral and vertical channels.
    joints.hips.position.z = 0;
    joints.hips.position.x = 0.024 * shift + 0.017 * swing * (1 - leap);
    joints.chest.position.y =
      (joints.chest.userData.rest ??= joints.chest.position.y) +
      0.006 * idle * sin(time * 2.5);
    joints.hips.position.y =
      0.965 +
      (air ? 0 : (0.018 - 0.074 * heel) * run + 0.008 * sin(time * 4)) -
      landing * 0.096 -
      squash * cfg.motion.squash;
    pose(
      "hips",
      r.stun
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
      -0.035 - run * 0.17 - landing * 0.24 + recoil * 0.46,
      attack >= 0
        ? 1.4 - attack * 8
        : shooting
          ? 0.24
          : -swing * 0.21 + 0.135 * shift,
      -0.068 * shift - (realm ? cfg.motion.lean * r.bank : 0),
    );
    pose(
      "head",
      fly ? 0.85 : r.rope ? 0.64 : air ? 0.13 + carry * 0.55 : run * 0.17,
      -0.117 * shift + 0.019 * idle * sin(time * 1.3),
      0.023 * sin(time * 2),
    );
    pose("goggles", air || shooting || attack >= 0 ? 0 : 0.88);
    joints.goggles.visible = joints.goggles.rotation.x < 0.69;
    secondary =
      realm && on(4)
        ? () => wind(r, t, cloth, skin.light, reset, true)
        : undefined;
    if (!secondary) wind(r, t, cloth, skin.light, reset, false);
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
              : 1.46 + recoil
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
        0.81 + spread * (2.6 + (profile?.wing ?? 0) * 0.48);
    }
    joints.blade.visible = edge > 0;
    pose("blade", melee ? Math.PI : 0, melee ? -0.72 : 0.36);
    core.scale.setScalar(
      (r.over ? 1.4 : 0.28) + r.energy * 0.001 + sin(time * 6) * 0.06,
    );
    if (g.death > 0) {
      const u = 1 - g.death / ("fallDuration" in g ? g.fallDuration : 0.8);
      const side = Math.sin(fight.direction - r.facing) > 0 ? 1 : -1;
      const stagger = Math.sin(Math.min(1, u / 0.38) * Math.PI);
      const fold = T.MathUtils.smoothstep(u, 0.14, 0.57);
      const sink = T.MathUtils.smoothstep(u, 0.48, 0.81);
      const brace = (key: string, x: number, y = 0, z = 0) =>
        joints[key].rotation.set(x, y, z);
      // Recoil away from the blow, take weight on one knee, then
      // plant a hand as the shoulders fall. Both boots stay below the hips.
      joints.hips.position.set(
        -side * (0.08 * stagger + 0.085 * fold),
        0.965 - 0.099 * stagger - 0.453 * fold - 0.153 * sink,
        0,
      );
      brace(
        "hips",
        0.22 * stagger - 0.18 * fold,
        side * 0.23 * stagger,
        side * (0.22 * stagger + 0.14 * sink),
      );
      brace(
        "chest",
        0.19 * stagger - 0.48 * fold - 0.41 * sink,
        -side * 0.19 * fold,
        side * 0.27 * sink,
      );
      brace(
        "head",
        0.29 * stagger - 0.38 * fold,
        -0.19 * side * sink,
        0.13 * side,
      );
      for (const sign of [-1, 1]) {
        const k = sign > 0 ? "R" : "L",
          rear = sign === side;
        const bend = rear
          ? 0.15 * fold + 0.44 * sink
          : 1.51 * fold + 0.25 * sink;
        brace(
          "thigh" + k,
          bend + 0.31 * stagger,
          0,
          sign * (0.11 + 0.21 * fold),
        );
        brace(
          "shin" + k,
          -0.42 - 0.42 * stagger - (rear ? 1.14 : 1.29) * fold - 0.29 * sink,
        );
        brace("foot" + k, rear ? -0.48 * fold : 0.24 * (1 - fold));
        brace(
          "arm" + k,
          0.33 - 0.78 * stagger + (rear ? 0.07 : 0.88) * fold,
          0,
          sign * (0.22 + 0.9 * stagger + 0.22 * fold),
        );
        brace("fore" + k, 0.42 + 0.61 * stagger + (rear ? 0.71 : -0.31) * fold);
        brace("wing" + k, 0, 0, sign * 0.12);
      }
      core.scale.multiplyScalar(1 - 0.93 * fold);
      joints.blade.visible = false;
    }
    if (realm) motion.capture();
  }
  return {
    scene,
    update,
    joints,
    perform: (g: Journey, t: number, reduced: boolean) =>
      motion.perform(g, t, reduced, secondary),
    commitPose: motion.commitPose,
    previewWind: () => secondary?.(),
  };
}
