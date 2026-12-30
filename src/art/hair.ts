import { REALISM_CONFIG as cfg } from "../realism";
import * as T from "three";
import { V } from "../game/movement";
import { rand } from "./mesh";

// Lay a fine groom over the sculpted locks. Short strands sweep off the
// hairline. Longer temple strands flex more towards their free ends.
export function groom(parent: T.Object3D, male: boolean) {
  const random = rand(male ? 133 : 96),
    coords: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    weights: number[] = [];
  const strands = 474;
  for (let i = 0; i < strands; i++) {
    const temple = i < (male ? 18 : 46),
      s = i % 2 ? 1 : -1;
    const t = random(),
      depth = random(),
      w = cfg.portrait.flyawayRadius * (0.54 + random());
    const a = (random() - 0.5) * Math.PI * 2,
      x = Math.sin(a),
      z = Math.cos(a);
    const offset = (depth - 0.38) * 0.019;
    const controls = temple
      ? [
          new V(0.056 * s, 0.204, -0.069),
          new V((0.081 + offset * 0.56) * s, 0.155, -0.053 + t * 0.024),
          new V((0.078 + offset * 0.61) * s, 0.106, -0.061 + t * 0.035),
          new V((0.077 + offset) * s, male ? 0.093 : 0.075, -0.064 + t * 0.05),
          new V(
            (0.068 + 0.018 * t) * s,
            0.029 + 0.036 * depth + (male ? 0.045 : 0),
            -0.086 + 0.058 * t,
          ),
        ]
      : [
          new V(0.089 * x, 0.128 + 0.06 * z + 0.012 * t, -0.099 * z + 0.017),
          new V(
            (0.095 + offset) * x,
            0.172 + 0.022 * z,
            -(0.105 + offset) * z + 0.016,
          ),
          new V(
            (0.081 + offset) * x - 0.006,
            0.213 + 0.012 * t,
            -(0.098 + offset) * z + 0.016,
          ),
          new V(
            (0.044 + offset) * x - 0.017,
            0.237 + 0.009 * t,
            -(0.048 + offset) * z + 0.043,
          ),
          new V(
            0.025 * x - 0.016,
            0.226 + 0.012 * t,
            male ? 0.069 - 0.021 * z : 0.104,
          ),
        ];
    if (male && !temple && z > 0.1) {
      controls[2].x -= 0.006;
      controls[3].x += 0.027;
      controls[3].y += 0.01;
      controls[3].z -= 0.023;
    }
    const line = new T.CatmullRomCurve3(controls).getPoints(15);
    const tint = new T.Color(
      (male
        ? [0x1d1519, 0x331e1b, 0x603d2e, 0x17131c]
        : [0x351f26, 0x44221f, 0x62392a, 0x2a171d])[i % 4],
    );
    const n = coords.length / 3,
      normal = new V(),
      binormal = new V(),
      tangent = new V();
    normal.set(1, 0, 0);
    for (let j = 0; j <= 15; j++) {
      const v = j / 15,
        p = line[j];
      tangent
        .subVectors(line[Math.min(15, j + 1)], line[Math.max(0, j - 1)])
        .normalize();
      binormal.crossVectors(tangent, normal).normalize();
      normal.crossVectors(binormal, tangent).normalize();
      const radius = w * (0.04 + Math.sin(Math.PI * v) ** 0.42);
      for (let k = 0; k < 3; k++) {
        const f = k * 2.094395;
        const pos = p
          .clone()
          .addScaledVector(normal, radius * Math.cos(f))
          .addScaledVector(binormal, radius * Math.sin(f));
        coords.push(pos.x, pos.y, pos.z);
        colors.push(tint.r, tint.g, tint.b);
        weights.push(temple ? v * v : Math.sin(v * Math.PI) * 0.06, i * 0.035);
        if (j) {
          const a = n + (j - 1) * 3 + k,
            b = n + (j - 1) * 3 + ((k + 1) % 3);
          indices.push(a, b, a + 3, b, b + 3, a + 3);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("flow", new T.Float32BufferAttribute(weights, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.47 });
  const air = { value: new V() };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = air;
    shader.vertexShader =
      "uniform vec3 breeze; attribute vec2 flow;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    transformed.x+=flow.x*(.0045*sin(breeze.x*3.+flow.y)+breeze.y*.008);
    transformed.z+=flow.x*(.005*cos(breeze.x*4.+flow.y)+breeze.z*.033);`,
      );
  };
  const hair = new T.Mesh(g, m);
  parent.add(hair);
  return (time: number, turn: number, speed: number) =>
    air.value.set(time, turn, speed);
}
