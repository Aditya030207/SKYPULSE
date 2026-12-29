import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { residentsPerWard } from "./customs";
import { V } from "../game/movement";

// Use the pilots' face assets for street close-ups. Merge the small features
// into the same batch as the skin, with a reserved UV for untextured details.
export function portraitBatch(scene: T.Scene, shell: T.Object3D) {
  const features: T.BufferGeometry[] = [];
  const pigment: Record<string, number> = {
    brow: 0x271b19,
    iris: 0x68432c,
    pupil: 0x131015,
    whites: 0xb8a999,
  };
  let map: T.Texture | null = null;
  for (const child of shell.children) {
    if (!(child instanceof T.Mesh)) continue;
    const material = child.material as T.MeshStandardMaterial;
    const key = material.name;
    if (key !== "complexion" && !(key in pigment)) continue;
    const g = new T.BufferGeometry(),
      source = child.geometry as T.BufferGeometry;
    for (const name of ["position", "normal"])
      g.setAttribute(name, source.getAttribute(name));
    g.setIndex(source.index);
    const poses = source.morphAttributes.position;
    g.setAttribute("restEyes", poses?.[0] ?? source.getAttribute("position"));
    g.setAttribute("smile", poses?.[1] ?? source.getAttribute("position"));
    const count = g.getAttribute("position").count;
    const uv = new T.BufferAttribute(new Float32Array(count * 2).fill(-1), 2);
    const color = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const c = new T.Color(pigment[key] ?? 0xffffff);
    for (let i = 0; i < count; i++) color.setXYZ(i, c.r, c.g, c.b);
    if (key === "complexion") map = material.map;
    g.setAttribute("uv", key === "complexion" ? source.getAttribute("uv") : uv);
    g.setAttribute("color", color);
    features.push(g);
  }
  const geometry = mergeGeometries(features);
  const feeling = new T.InstancedBufferAttribute(
    new Float32Array(residentsPerWard * 2),
    2,
  );
  geometry.setAttribute("feeling", feeling);
  const material = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.62,
  });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute vec3 restEyes,smile; attribute vec2 feeling;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
     vec3 transformed=mix(mix(position,smile,feeling.y),restEyes,feeling.x);
  `,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `
    if(vMapUv.x>=0.)diffuseColor*=texture2D(map,vMapUv);
  `,
    );
  };
  const obj = new T.InstancedMesh(geometry, material, residentsPerWard);
  obj.castShadow = obj.receiveShadow = true;
  obj.frustumCulled = false;
  scene.add(obj);
  return { obj, feeling };
}

// Cheap capsule against the camera boom. A passerby between the eye and
// the runner should never obscure the whole screen on a turn.
export function blocksView(camera: V, player: V, p: V) {
  const dx = player.x - camera.x,
    dz = player.z - camera.z;
  const u = Math.min(
    1,
    Math.max(
      0,
      ((p.x - camera.x) * dx + (p.z - camera.z) * dz) /
        Math.max(0.01, dx * dx + dz * dz),
    ),
  );
  const y = camera.y + (player.y + 1.2 - camera.y) * u - p.y;
  return (
    y > -0.24 &&
    y < 2.1 &&
    (p.x - camera.x - dx * u) ** 2 + (p.z - camera.z - dz * u) ** 2 <
      (0.66 - 0.33 * u) ** 2
  );
}

// Phase belongs to the resident, so passing the camera and changing LOD
// never resets an expression. Reduced motion holds a neutral gaze.
export function expressionAt(id: number, t: number, talking: boolean) {
  const period = 3.1 + 0.23 * (id % 9);
  const phase = ((t + id * 0.77) % period) / period;
  return {
    blink: t === 0 ? 0 : Math.max(0, 1 - Math.abs(phase - 0.53) * period * 10),
    smile: talking
      ? 0.71 + 0.25 * Math.sin(6 * t + id)
      : 0.1 + 0.09 * Math.sin(1.4 * t + id),
  };
}
