import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clamp } from "../game/movement";
import type { Game } from "../game/game";
import { glow, noise } from "./mesh";
export async function character() {
  const { scene } = await new GLTFLoader().loadAsync("./assets/runner.glb");
  const joints: Record<string, T.Object3D> = {},
    plates = new Set<T.MeshStandardMaterial>();
  scene.traverse((o) => {
    joints[o.name] = o;
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material as T.MeshStandardMaterial;
      if (m.name === "plate") plates.add(m);
      if (m.name !== "energy") m.map = noise;
    }
  });
  const core = glow(0x00fbff, 0.56);
  core.position.set(0, 0.319, 0.25);
  joints.chest.add(core);
  let spread = 0;
  function update(g: Game, t: number, alpha: number) {
    const { r, fight } = g,
      time = r.time,
      air = !r.ground,
      run = clamp(r.speed / 10, 0, 1),
      leap = air ? 1 : 0,
      fly = r.glide || r.dash > 0.3;
    const smooth = 1 - Math.exp(-t * 18),
      sin = Math.sin;
    function pose(key: string, x = 0, y = 0, z = 0) {
      const o = joints[key].rotation;
      o.x += (x - o.x) * smooth;
      o.y += (y - o.y) * smooth;
      o.z += (z - o.z) * smooth;
    }
    for (const m of plates)
      m.color.set([0xf4e8d0, 0xff7031, 0x26bcda][g.s.skin]);
    scene.position.lerpVectors(r.prev, r.p, alpha);
    const diff = -r.facing - scene.rotation.y;
    scene.rotation.y += Math.atan2(sin(diff), Math.cos(diff)) * smooth;
    const stride = r.stride;
    spread += ((r.glide ? 1 : 0) - spread) * (1 - Math.exp(-t * 10));
    const swing = sin(stride) * run,
      attack = fight.slash
        ? (fight.combo === 2 ? 0.44 : 0.29) - fight.slash
        : -1;
    joints.hips.position.y =
      0.964 +
      (air ? 0 : Math.abs(sin(stride)) * 0.065 * run + 0.008 * sin(time * 4)) -
      r.land * 0.39;
    pose(
      "hips",
      g.death
        ? -1.5
        : r.stun
          ? 0.26
          : fly
            ? -0.98
            : r.rope
              ? -0.63
              : air
                ? -0.23
                : 0,
      0,
      r.wall ? 0.57 : -r.bank * (fly ? 0.58 : air ? 0.29 : 0.16),
    );
    pose(
      "chest",
      -0.035 - run * 0.17 - r.land * 0.7,
      attack >= 0 ? 1.4 - attack * 8 : -swing * 0.17,
    );
    pose(
      "head",
      fly ? 0.85 : r.rope ? 0.64 : air ? 0.13 : run * 0.17,
      0,
      0.035 * sin(time * 3),
    );
    pose(
      "tail",
      0.83 - run * 0.87 + sin(time * 9) * 0.23,
      0.18 * sin(time * 6),
    );
    pose(
      "scarf",
      0.98 - run * 0.78 + sin(time * 10) * 0.13,
      0.4 * sin(time * 5),
      0.3,
    );
    for (const s of [-1, 1]) {
      const k = s === 1 ? "R" : "L",
        cycle = s * swing;
      pose(
        "thigh" + k,
        air
          ? fly
            ? -0.08 + s * 0.14 * sin(time * 3.7)
            : s > 0
              ? r.rope
                ? 0.32
                : 0.95
              : -0.22
          : cycle * 0.95 + 0.105 * run + r.land * 1.5,
        0,
        s * (0.075 + leap * 0.15),
      );
      pose(
        "shin" + k,
        air
          ? fly
            ? -0.32
            : s > 0
              ? -1.17
              : -0.77
          : -Math.max(0, -s * Math.cos(stride)) * 0.99 * run -
              0.05 -
              r.land * 2,
      );
      const arm = s > 0 && (r.rope || fight.shot > 0.06 || attack >= 0);
      pose(
        "arm" + k,
        g.finale
          ? 1.52
          : arm
            ? r.rope
              ? 2.3
              : 1.4
            : fly
              ? -0.2
              : air
                ? 0.25
                : -cycle * 0.74 - 0.14,
        attack >= 0 && s > 0 ? 1.1 - attack * 7 : 0,
        s * (arm ? 0.1 : fly ? 1.42 : air ? 0.88 : 0.16),
      );
      pose("fore" + k, arm ? 0.17 : air ? 0.2 : 0.23 + run * 0.86);
      joints["wing" + k].visible = r.wings || g.s.skills.includes("Cable");
      pose(
        "wing" + k,
        0,
        0,
        s * (0.08 + spread * (1.35 + 0.09 * sin(time * 4))),
      );
      joints["wing" + k].scale.y = 1 + spread * 2.6;
    }
    joints.blade.visible = attack >= 0 || (!air && !fight.shot);
    pose("blade", attack >= 0 ? Math.PI : 0, attack >= 0 ? -0.72 : 0.36);
    core.scale.setScalar(
      (r.over ? 1.4 : 0.44) + r.energy * 0.003 + sin(time * 6) * 0.06,
    );
  }
  return { scene, update };
}
