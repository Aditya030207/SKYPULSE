import { REALISM_CONFIG as cfg } from "../realism";
import { groom } from "./hair";
import { Strand } from "./strand";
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
  const scalp = groom(joints.head, male);
  // Tuck both loose ends inside the layered neckline. The knot follows
  // the animated chest while the unsupported part follows the air.
  joints.scarf.position.set(-0.052, 0.485, 0.067);
  const knot = new T.Mesh(
    new T.SphereGeometry(1, 16, 12),
    new T.MeshStandardMaterial({ map: noise, roughness: 0.82 }),
  );
  knot.scale.set(0.063, 0.052, 0.061);
  knot.position.set(-0.011, 0, 0.039);
  const tip = (joints.clothTip = new T.Object3D());
  joints.scarf.add(knot, tip);
  const boosts = ["L", "R"].map((s) => {
    const lamp = glow(0x21faff, 0.22);
    joints["shin" + s].add(lamp);
    lamp.position.set(0, -0.277, 0.147);
    return lamp;
  });
  const velocity = new V(),
    acceleration = new V();
  function ribbon(hair: boolean) {
    const cloth = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: hair ? 0.52 : cfg.portrait.fabricRoughness,
      metalness: 0,
      map: noise,
    });
    const strips = hair ? (male ? 58 : 128) : 2,
      width = hair ? 4 : 18;
    const points = new T.BufferAttribute(
      new Float32Array(strips * (count + 1) * width * 3),
      3,
    );
    points.setUsage(T.DynamicDrawUsage);
    const uv: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    const params = Array.from({ length: strips }, (_, i) => {
      const base = i * (count + 1) * width;
      const radius = hair
        ? i % 3 !== 0
          ? 0.00095 + rng() * 0.0028
          : cfg.portrait.lockRadius * (0.7 + rng())
        : i === 0
          ? 0.065
          : 0.043;
      const length = hair
        ? (male ? 0.077 : 0.48) * (0.74 + 0.52 * rng())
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
          uv.push((b / width) * 0.38, (a / count) * 1.7);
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
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const mesh = new T.Mesh(geo, cloth);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const parent = hair ? joints.tail : joints.scarf;
    parent.add(mesh);
    if (!hair) joints.fabric = mesh;
    // Each cloth tail has a centre warp and two independent selvedges.
    const guides = Array.from(
      { length: hair ? 13 : 6 },
      (_, i) =>
        new Strand(
          count,
          hair ? (male ? 0.077 : 0.48) : params[i % 2].length,
          hair ? i * 2.39 : (i % 2) * 2.39 + Math.floor(i / 2) * 0.41,
          hair,
        ),
    );
    const air = new V();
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
      physical: boolean,
    ) => {
      if (!hair) cloth.color.set(color);
      const speed = clamp(r.v.length() / 22, 0, 1),
        time = r.time;
      wind.set(
        -turn * 0.65 -
          (hair ? -0.09 : 0.32) +
          0.18 * sin(time * 1.8 + 0.02 * r.p.x) +
          0.083 * cos(time * 3.7 + 0.032 * r.p.z),
        -0.94 + speed * 0.9 - clamp(r.v.y * 0.029, -0.97, 0.42),
        (hair ? 0.56 : 0.66) + speed,
      );
      if (physical) {
        const a = cfg.animation;
        if (!hair) {
          wind.set(-r.v.x, -r.v.y, -r.v.z).multiplyScalar(a.windDrag);
          wind.y -= a.clothGravity;
          wind.normalize().applyAxisAngle(new V(0, 1, 0), r.facing);
        }
        wind.addScaledVector(acceleration, -1 / a.accelerationLimit);
      }
      // Compensate for pitch of a leaning chest. Keep the fabric behind it.
      if (physical) {
        const facing = new T.Quaternion().setFromAxisAngle(
          new V(0, 1, 0),
          -r.facing,
        );
        wind
          .applyQuaternion(facing)
          .applyQuaternion(
            parent.getWorldQuaternion(new T.Quaternion()).invert(),
          );
      } else
        wind.applyAxisAngle(
          new V(1, 0, 0),
          -joints.hips.rotation.x -
            joints.chest.rotation.x -
            (hair ? joints.head.rotation.x : 0),
        );
      if (hair) wind.y -= (1 - speed) * (male ? 0.82 : cfg.portrait.restDrop);
      wind.z = Math.max(0.24, wind.z);
      for (let i = 0; i < guides.length; i++) {
        air.copy(wind);
        if (!hair) {
          air.x -= 0.23 + (i % 2) * 0.29;
          air.y -= (i % 2) * 0.18;
        }
        guides[i].step(t, air, time, speed, reset, physical);
      }
      for (let j = 0; j < strips; j++) {
        const { radius, length, phase, angle, fan, base } = params[j];
        p.set(0, 0, 0);
        for (let a = 0; a <= count; a++) {
          const u = a / count;
          const wave = sin(time * (6 + speed * 5) - u * 8 + phase * 0.39);
          const guide = guides[j % guides.length];
          p.copy(guide.points[a]).multiplyScalar(length / guide.length);
          // At rest, gravity gathers the tied hair behind the nape. Blend out
          // this constraint with speed so the wind still separates the tips.
          if (hair && !male) {
            const hold = cfg.portrait.tailGather * (1 - speed) ** 3;
            p.x *= 1 - hold;
            p.y += (length * u * (0.48 - 1.45 * Math.sqrt(u)) - p.y) * hold;
            p.z +=
              (length * (0.23 * (1 - Math.exp(-6 * u)) + 0.16 * u) - p.z) *
              hold;
          }
          const i = Math.max(a, 1);
          dir.subVectors(guide.points[i], guide.points[i - 1]).normalize();
          const swing = angle + 0.6 * sin(u * 6 + phase) + u * 1.9;
          const fanOut =
            (0.021 + sin(Math.PI * u) * 0.024 + u * 0.034) *
            fan *
            cfg.portrait.tailFan;
          const x = p.x + (hair ? cos(swing) * fanOut : 0),
            y = p.y + (hair ? sin(swing) * fanOut : 0.021 * wave * u);
          if (!hair && j === 0 && a === count) tip.position.set(x, y, p.z);
          const w =
            radius *
            (hair
              ? Math.pow(1 - u, 0.54) * (0.73 + 0.54 * sin(Math.PI * u))
              : 0.91 + 0.12 * sin(u * 7.4));
          radial.set(1, 0, 0);
          edge.crossVectors(dir, radial).normalize();
          across.crossVectors(edge, dir).normalize();
          let twist = 0.29 * sin(u * 6 - time * 4) + j * 0.64 + 0.42;
          if (!hair) {
            // Use differential lift to twist the cloth. The weft keeps its width.
            air.subVectors(guides[j + 4].points[a], guides[j + 2].points[a]);
            twist += clamp(air.dot(edge) / radius, -0.73, 0.73);
          }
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
    physical = false,
  ) => {
    acceleration
      .subVectors(r.v, velocity)
      .multiplyScalar(reset || !t ? 0 : 1 / t)
      .clampLength(0, cfg.animation.accelerationLimit)
      .applyAxisAngle(new V(0, 1, 0), r.facing);
    velocity.copy(r.v);
    knot.material.color.set(color);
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
    scalp(r.time, turn, clamp(r.v.length() / 27, 0, 1));
    cloth(r, t, turn, color, reset, physical);
    locks(r, t, turn, color, reset, physical);
  };
}
