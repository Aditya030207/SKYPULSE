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
    lashes: 0x221619,
    catchlight: 0xffffff,
    iris: 0x68432c,
    pupil: 0x131015,
    whites: 0xe4d5c8,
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
  // Jaw width, nose projection and shave are stable across LOD swaps.
  const featuresAt = new T.InstancedBufferAttribute(
    new Float32Array(residentsPerWard * 3),
    3,
  );
  geometry.setAttribute("featuresAt", featuresAt);
  const material = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.62,
  });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute vec3 restEyes,smile; attribute vec2 feeling; attribute vec3 featuresAt; varying vec3 headPoint; varying float shave;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
     vec3 transformed=mix(mix(position,smile,feeling.y),restEyes,feeling.x);
     headPoint=position;
     shave=featuresAt.z;
     float front=1.-smoothstep(-.081,-.039,position.z);
     vec2 nose=(position.xy-vec2(0.,.077))/vec2(.014,.024);
     transformed.z-=featuresAt.y*exp(-dot(nose,nose))*front;
     transformed.x*=1.+featuresAt.x*(1.-smoothstep(.03,.089,position.y));
     transformed.y+=featuresAt.x*.029*front*(1.-smoothstep(.014,.04,position.y));

  `,
      );
    s.fragmentShader =
      "varying vec3 headPoint; varying float shave;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
    if(vMapUv.x>=0.){
      diffuseColor*=texture2D(map,vMapUv);
      vec2 p=vec2(abs(headPoint.x),headPoint.y);
      float front=1.-smoothstep(-.08,-.036,headPoint.z);
      vec2 cheek=(p-vec2(.041,.084))/vec2(.024,.015);
      vec2 socket=(p-vec2(.031,.112))/vec2(.024,.014);
      float lip=length((p-vec2(0.,.043))/vec2(.026,.009));
      float stubble=shave*(1.-smoothstep(.029+.48*p.x,.047+.52*p.x,p.y))*smoothstep(.94,1.4,lip);
      vec3 skin=vec3(1.)+(vec3(.09,-.12,-.11)*exp(-dot(cheek,cheek))
          -vec3(.34,.32,.3)*exp(-dot(socket,socket))
          -vec3(.38,.34,.29)*stubble
          -vec3(.05,.22,.18)*(1.-smoothstep(.44,1.,lip)))*front;
      diffuseColor.rgb*=skin;
    }else if(diffuseColor.r>.95){ diffuseColor.rgb=vec3(2.); }

  `,
      );
  };
  const obj = new T.InstancedMesh(geometry, material, residentsPerWard);
  obj.castShadow = obj.receiveShadow = true;
  obj.frustumCulled = false;
  scene.add(obj);
  return { obj, feeling, featuresAt };
}

// Cheap capsule against the camera boom. A passerby between the eye and
// the runner should never obscure the whole screen on a turn.
export function blocksView(camera: V, player: V, p: V, height = 2.1) {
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
    y < height &&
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
