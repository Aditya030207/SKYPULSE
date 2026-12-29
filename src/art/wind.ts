import * as T from "three";
import { V, clamp, type Runner } from "../game/movement";
import { rand, TAU, noise, glow } from "./mesh";
// Separate cross sections follow a delayed wind field. Fixed-length segments
// keep the tails from stretching when the player changes direction.
export function streamers(joints: Record<string, T.Object3D>, male: boolean) {
  const rng = rand(3027),
    count = 22;
  const sin = Math.sin,
    cos = Math.cos;
  const boosts = ["L", "R"].map((s) => {
    const lamp = glow(0x21faff, 0.22);
    joints["shin" + s].add(lamp);
    lamp.position.set(0, -0.277, 0.147);
    return lamp;
  });
  function ribbon(hair: boolean) {
    const cloth = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: hair ? 0.52 : 0.8,
      metalness: 0,
      map: noise,
    });
    const strips = hair ? (male ? 23 : 51) : 2,
      width = hair ? 6 : 12;
    const points = new T.BufferAttribute(
      new Float32Array(strips * (count + 1) * width * 3),
      3,
    );
    points.setUsage(T.DynamicDrawUsage);
    const colors: number[] = [],
      indices: number[] = [];
    const params = Array.from({ length: strips }, (_, i) => {
      const base = i * (count + 1) * width;
      const radius = hair
        ? i % 4 === 0
          ? 0.006
          : 0.009 + rng() * 0.013
        : i === 0
          ? 0.065
          : 0.043;
      const length = hair
        ? (male ? 0.13 : 0.39) * (0.74 + 0.52 * rng())
        : i === 0
          ? 1.22
          : 0.86;
      const hue = hair
        ? [0x24151a, 0x361d1b, 0x291b1c, 0x52302a, 0x140f16, 0x633524][i % 6]
        : 0xffffff;
      for (let a = 0; a <= count; a++)
        for (let b = 0; b < width; b++) {
          const v = base + a * width + b,
            next = base + a * width + ((b + 1) % width);
          if (a < count && (hair || b < width - 1))
            indices.push(v, v + width, next, next, v + width, next + width);
          const trim = !hair && (b === 1 || b === width - 2 || a === count - 3);
          const col = new T.Color(trim ? 0xffebaa : hue).multiplyScalar(
            hair
              ? 0.76 + rng() * 0.34
              : trim
                ? 1.9
                : 0.89 + 0.11 * sin(b * 2.7),
          );
          colors.push(col.r, col.g, col.b);
        }
      return {
        radius,
        length,
        phase: rng() * TAU,
        angle: i * 2.39,
        fan: rng(),
        base,
      };
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", points);
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const mesh = new T.Mesh(geo, cloth);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const parent = hair ? joints.tail : joints.scarf;
    parent.add(mesh);
    const chain = Array.from({ length: count + 1 }, () => new V(0, 0, 1));
    const dir = new V(),
      wind = new V(),
      p = new V(),
      radial = new V(),
      edge = new V(),
      across = new V();
    return (
      r: Runner,
      t: number,
      turn: number,
      color: number,
      reset: boolean,
    ) => {
      if (!hair) cloth.color.set(color);
      const speed = clamp(r.speed / 16, 0, 1),
        time = r.time;
      wind.set(
        -turn * 0.65 - (hair ? -0.11 : 0.34),
        -0.94 + speed * 0.9 - clamp(r.v.y * 0.029, -0.97, 0.42),
        0.42 + speed,
      );
      // Compensate for pitch of a leaning chest. Keep the fabric behind it.
      wind.applyAxisAngle(
        new V(1, 0, 0),
        -joints.hips.rotation.x -
          joints.chest.rotation.x -
          (hair ? joints.head.rotation.x : 0),
      );
      wind.z = Math.max(0.24, wind.z);
      for (let a = 1; a <= count; a++) {
        const u = a / count;
        dir.copy(wind);
        dir.x += u * 0.18 * sin(time * 4 - u * 6);
        dir.y +=
          0.15 * sin(time * (7 + 5 * speed) - u * 8) +
          Math.max(0, 1 - u * 3) * (hair ? 2.35 : 0.77);
        const blend = reset ? 1 : 1 - Math.exp(-t * (27 - 21 * u));
        chain[a].lerp(dir.normalize(), blend).normalize();
      }
      for (let j = 0; j < strips; j++) {
        const { radius, length, phase, angle, fan, base } = params[j];
        p.set(0, 0, 0);
        for (let a = 0; a <= count; a++) {
          const u = a / count;
          const wave = sin(time * (6 + speed * 5) - u * 8 + phase * 0.39);
          if (a) {
            dir.copy(chain[a]);
            dir.x += hair
              ? 0.17 * cos(angle) + u * 0.32 * sin(angle + time * 3 - u * 5)
              : -0.25 - j * 0.28 + u * 0.18 * wave;
            dir.y += hair
              ? 0.21 * sin(angle) + 0.2 * wave * u
              : 0.25 * wave - 0.23 * j;
            p.addScaledVector(dir.normalize(), length / count);
          }
          const swing = angle + 0.6 * sin(u * 6 + phase) + u * 1.9;
          const fanOut = (0.021 + sin(Math.PI * u) * 0.038 + u * 0.061) * fan;
          const x = p.x + (hair ? cos(swing) * fanOut : 0),
            y = p.y + (hair ? sin(swing) * fanOut : 0.047 * wave * u);
          const w =
            radius *
            (hair
              ? Math.pow(1 - u, 0.54) * (0.73 + 0.54 * sin(Math.PI * u))
              : 0.91 + 0.12 * sin(u * 7.4));
          radial.set(1, 0, 0);
          edge.crossVectors(chain[Math.max(1, a)], radial).normalize();
          across.crossVectors(edge, chain[Math.max(1, a)]).normalize();
          const twist = 0.5 * sin(u * 6 - time * 4) + j * 0.64 + 0.42;
          for (let b = 0; b < width; b++) {
            const f = b / (width - 1),
              arg = (TAU * b) / width;
            const scale = 2 * f - 1;
            const sx = hair
              ? w * cos(arg)
              : w *
                (scale * cos(twist) - 0.21 * sin(f * 9 + u * 4) * sin(twist));
            const sy = hair
              ? w * sin(arg)
              : w *
                (scale * sin(twist) + 0.21 * sin(f * 9 + u * 4) * cos(twist));
            const cut =
              !hair && a === count ? 0.066 * (1 - Math.abs(scale)) : 0;
            points.setXYZ(
              base + a * width + b,
              x + sx * across.x + sy * edge.x,
              y + sx * across.y + sy * edge.y,
              p.z + sx * across.z + sy * edge.z - cut,
            );
          }
        }
      }
      points.needsUpdate = true;
      geo.computeVertexNormals();
    };
  }
  const cloth = ribbon(false),
    locks = ribbon(true);
  let last = 0,
    turn = 0;
  return (
    r: Runner,
    t: number,
    color: number,
    light: number,
    reset: boolean,
  ) => {
    const diff = r.facing - last;
    last = r.facing;
    turn = reset
      ? 0
      : turn * Math.exp(-8 * t) +
        clamp(Math.atan2(sin(diff), cos(diff)), -0.52, 0.52);
    boosts.forEach((b) => {
      b.material.color.set(light);
      b.scale.setScalar((r.ground ? 0.18 : 0.35) + 0.04 * sin(r.time * 21));
    });
    cloth(r, t, turn, color, reset);
    locks(r, t, turn, color, reset);
  };
}
