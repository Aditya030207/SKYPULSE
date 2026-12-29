import { REALISM_CONFIG as cfg } from "../realism";
import * as T from "three";
import { V, clamp } from "../game/movement";
import { glow, TAU } from "../art/mesh";
import { rng } from "./kingdom";
import { skins } from "./loadout";
import type { Journey } from "./journey";

// The tip travels independently of camera motion. Slack straightens as the
// grapnel catches. Draw both a thin core and a soft outer sheath in one batch.
export function tether(scene: T.Scene) {
  const P = cfg.particles;
  const steps = 42,
    width = 5;
  const xyz = new T.BufferAttribute(
    new Float32Array((steps + 1) * width * 3),
    3,
  );
  xyz.setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  const faces: number[] = [],
    colors: number[] = [];
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j < width; j++) {
      const n = i * width + j;
      if (i < steps && j < width - 1)
        faces.push(n, n + 1, n + width, n + width, n + 1, n + width + 1);
      const intensity = j === 2 ? 1.8 : 1;
      colors.push(intensity, intensity, intensity, [0, 0.62, 1, 0.62, 0][j]);
    }
  geometry.setIndex(faces);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setAttribute("position", xyz);
  const cable = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  cable.frustumCulled = false;
  const spark = glow(0xf2ffff, 1);
  const grapple = new T.Mesh(
    new T.OctahedronGeometry(0.13),
    new T.MeshBasicMaterial({ color: 0xfcf9de }),
  );
  const ring = new T.Mesh(
    new T.RingGeometry(0.91, 1, 30),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  scene.add(cable, spark, grapple, ring);
  const across = new V(),
    axis = new V(),
    center = new V(),
    tip = new V();
  return (g: Journey, camera: T.Camera, hand: T.Object3D, reduced: boolean) => {
    const a = g.r.rope;
    cable.visible = grapple.visible = spark.visible = !!a;
    ring.visible = false;
    if (!a) return;
    const from = hand.localToWorld(new V(0, -0.285, 0));
    const nodes = g.cable.points,
      last = nodes.length - 1;
    const offset = from.clone().sub(nodes[0]);
    tip.copy(nodes[last]);
    axis.subVectors(tip, from);
    const len = axis.length();
    across.subVectors(camera.position, from).cross(axis).normalize();
    cable.material.color.set(skins[g.data.profile.skin].light);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        sample = u * last,
        n = Math.min(Math.floor(sample), last - 1);
      if (reduced) center.lerpVectors(from, tip, u);
      else
        center
          .lerpVectors(nodes[n], nodes[n + 1], sample - n)
          .addScaledVector(offset, 1 - u);
      const w = cfg.rope.cableWidth + u * len * cfg.rope.distanceWidth;
      for (let j = 0; j < width; j++) {
        const d = [-3.4, -0.8, 0, 0.8, 3.4][j] * w;
        xyz.setXYZ(
          i * width + j,
          center.x + d * across.x,
          center.y + d * across.y,
          center.z + d * across.z,
        );
      }
    }
    xyz.needsUpdate = true;
    spark.position.copy(tip);
    grapple.position.copy(tip);
    const flash = clamp(1 - g.catchAge / P.anchorFlash, 0, 1);
    spark.scale.setScalar(
      P.anchorSize +
        P.distanceScale * len +
        (reduced ? 0 : flash * P.anchorGlow),
    );
    ring.visible = flash > 0 && !reduced;
    ring.position.copy(tip);
    ring.quaternion.copy(camera.quaternion);
    ring.scale.setScalar(P.ringRadius + (1 - flash) * P.ringExpansion);
    ring.material.opacity = flash;
  };
}

// Stream particles from the direction of travel to the periphery in camera space.
export function slipstream(scene: T.Scene) {
  const O = cfg.optics,
    count = O.streaks,
    rand = rng(1989);
  const seeds = Array.from({ length: count }, () => [
    rand() * TAU,
    rand(),
    rand() * 0.84 + 0.33,
  ]);
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(count * 6), 3);
  pos.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", pos);
  const color: number[] = [];
  for (let i = 0; i < count; i++)
    color.push(0.6, 0.91, 1, 0, 0.85, 0.96, 1, 0.47 + rand() * 0.48);
  geo.setAttribute("color", new T.Float32BufferAttribute(color, 4));
  const streaks = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
    }),
  );
  streaks.renderOrder = 11;
  streaks.frustumCulled = false;
  scene.add(streaks);
  const dir = new V();
  let drift = 0;
  return (g: Journey, c: T.PerspectiveCamera, dt: number, off: boolean) => {
    const strength = clamp((g.speed - O.streakStart) / O.streakSpan, 0, 1);
    streaks.visible = !off && !g.r.ground && strength > 0;
    if (!streaks.visible) return;
    streaks.position.copy(c.position);
    streaks.quaternion.copy(c.quaternion);
    dir.copy(g.r.v).normalize().transformDirection(c.matrixWorldInverse);
    const h = Math.tan((c.fov * Math.PI) / 360);
    drift += dt * (0.34 + strength * 1.64);
    streaks.material.opacity = O.streakOpacity * strength;
    for (let i = 0; i < count; i++) {
      const [angle, start, pace] = seeds[i];
      const t = (start + drift * pace) % 1;
      const u = O.innerRadius + 1.35 * t * t;
      const x = Math.cos(angle) * c.aspect,
        y = Math.sin(angle);
      const over = (0.038 + O.streakLength * strength) * t * pace;
      for (let j = 0; j < 2; j++) {
        const radius = u + j * over;
        pos.setXYZ(
          2 * i + j,
          (x * radius + dir.x * 0.29) * h,
          (y * radius + dir.y * 0.29) * h,
          -1,
        );
      }
    }
    pos.needsUpdate = true;
  };
}
