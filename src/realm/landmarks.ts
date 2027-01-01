import * as T from "three";
import { Kit, TAU, glow, ivory } from "../art/mesh";
import { V } from "../game/movement";
import { customs } from "./customs";

// Single-draw moving assemblies. Fixed masonry and all repeated details go
// through the district instancer in capital.ts.
export function landmark(
  scene: T.Scene,
  id: number,
  x: number,
  y: number,
  z: number,
  central: boolean,
  soften: (mat: T.Material) => void,
) {
  const { roof, trim } = customs[id],
    gold = 0xedb658;
  const group = new T.Group(),
    size = central ? 1 : 0.43;
  group.position.set(x, y, z);
  group.scale.setScalar(size);
  scene.add(group);
  const movement: ((t: number) => void)[] = [];
  function rotor(
    kit: Kit,
    offset: V,
    speed: number,
    axis: "x" | "y" | "z",
    phase = 0,
  ) {
    const wheel = kit.mesh(true, false);
    soften(wheel.material);
    wheel.position.copy(offset);
    group.add(wheel);
    // Keep even the lowest sail or cog clear of a summit landing. The
    // base is fixed, so bound the whole rotation once in rotor space.
    const pos = wheel.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const low =
        axis === "z" && speed
          ? -Math.hypot(pos.getX(i), pos.getY(i))
          : id === 1
            ? -Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i))
            : pos.getY(i) - (id === 6 || id === 8 ? 1 : 0);
      group.position.y = Math.max(
        group.position.y,
        y - (offset.y + low) * size,
      );
    }
    movement.push((t) => (wheel.rotation[axis] = t * speed + phase));
    return wheel;
  }
  const radial = (i: number, n: number, r: number, d = 0) =>
    new V(r * Math.cos((i * TAU) / n), r * Math.sin((i * TAU) / n), d);
  if (id === 0) {
    const sail = new Kit();
    sail.ring(gold, 0, 0, 0, 3, 0.45);
    for (let i = 0; i < 5; i++) {
      const a = radial(i, 5, 2),
        b = radial(i, 5, 17),
        c = radial(i + 0.28, 5, 14),
        d = radial(i + 0.12, 5, 4);
      sail.beam(roof, a, b, 0.46, 0.33);
      sail.tri(a, b, c, ivory, 0.78);
      sail.tri(a, c, d, 0x9feafa);
      sail.beam(gold, c, b, 0.14);
    }
    rotor(sail, new V(0, 5, 8), 0.39, "z");
    const beam = new Kit();
    beam.ring(gold, 0, 0, 0, 4, 0.49, 1.57);
    for (const s of [-1, 1]) {
      beam.rock(trim, 4 * s, 0, 0, 1.6, 1.4, 1.4, 1);
      beam.beam(gold, new V(0, 0, 0), new V(s * 6, 0, 0), 0.45);
    }
    const light = rotor(beam, new V(0, 13, 0), 1.02, "y");
    for (const s of [-1, 1]) {
      const a = glow(trim, 13);
      a.position.x = 4 * s;
      light.add(a);
    }
  } else if (id === 1) {
    for (let i = 0; i < 3; i++) {
      const orbit = new Kit(),
        r = 18 - 4 * i;
      orbit.ring(gold, 0, 0, 0, r, 0.43);
      orbit.ring(0xfaf0da, 0, 0, 0, r - 0.94, 0.11);
      for (let k = 0; k < 24; k++)
        orbit.beam(
          gold,
          radial(k, 24, r),
          radial(k, 24, r + (k % 3 ? 1 : 2.6)),
          0.26,
          0.18,
        );
      orbit.rock([0x56cceb, ivory, 0xee8249][i], r, 0, 0, 2.8, 2.8, 2.8, 1);
      const ring = rotor(orbit, new V(0, 20, 0), 0.22 + i * 0.13, "y", i * 2);
      ring.rotation.z = i * 0.69;
      ring.rotation.x = 0.21 + i * 0.54;
    }
    const moon = glow(trim, 28);
    moon.position.y = 20;
    group.add(moon);
  } else if (id === 2) {
    for (const s of [1, -1]) {
      const wheel = new Kit(),
        r = s > 0 ? 12 : 6;
      wheel.ring(0x8b4c23, 0, 0, 0, r, 1.3);
      wheel.ring(gold, 0, 0, 0.89, r - 0.23, 0.49);
      wheel.ring(gold, 0, 0, 0, r * 0.48, 0.37);
      wheel.cyl(roof, 0, 0, 0, 2.7, 3.3, 1, 12, 1.57);
      wheel.cyl(gold, 0, 0, 1.7, 1.74, 1.4, 1, 12, 1.57);
      for (let i = 0; i < r * 2; i++) {
        const p = radial(i, r * 2, r + 1.3);
        wheel.box(gold, p.x, p.y, 0, 2.84, 1.39, 1.93, 0, 0, (i * Math.PI) / r);
        if (i % 2 === 0)
          wheel.beam(i % 4 ? roof : gold, new V(0, 0, 0), p, 0.78, 0.4);
      }
      rotor(
        wheel,
        new V(s === 1 ? -5 : 15, s === 1 ? 6 : 1, 9),
        s === 1 ? 0.26 : -0.52,
        "z",
      );
    }
  } else if (id === 4) {
    const wing = new Kit();
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const a = new V(5 * s, -i * 1.38, 0),
          b = new V((33 - 3 * i) * s, 16 - 4.37 * i, -6);
        const c = b.clone().add(new V(-3 * s, -4.2, 0));
        wing.beam(gold, a, b, 0.64, 0.12);
        wing.tri(a, b, c, i % 2 ? 0xffd47d : ivory, 0.7);
        wing.beam(0xbd7420, a, c, 0.28, 0.11);
      }
    rotor(wing, new V(0, 2, 0), 0, "x");
  } else if (id === 5) {
    // Swags of flying silk, with bells at the tips.
    for (const s of [-1, 1]) {
      const kite = new Kit();
      for (let i = 0; i < 14; i++) {
        const at = (t: number, w: number) =>
          new V(
            s * (5 + t * 1.03),
            Math.sin(t * 0.53) * 1.7 - 0.82 * t + w * (1 - t * 0.049),
            -1 + Math.sin(t * 0.51) * 2.5,
          );
        const a = at(i, 0),
          b = at(i, 4),
          c = at(i + 1, 0),
          d = at(i + 1, 4);
        kite.tri(a, b, c, roof);
        kite.tri(c, b, d, i % 3 === 0 ? gold : roof);
        kite.beam(gold, b, d, 0.12);
        if (i % 3 === 1)
          kite.rock(trim, a.x, a.y - 0.54, a.z, 0.48, 0.84, 0.48, 1);
      }
      const flag = rotor(kite, new V(0, 9, 0), 0, "z");
      movement.push((t) => (flag.rotation.y = 0.17 * Math.sin(1.6 * t + s)));
    }
  } else if (id === 6 || id === 8) {
    const orbit = new Kit();
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10;
      const p = new V(15 * Math.cos(a), i % 2 ? 3 : -2, 15 * Math.sin(a)),
        h = i % 2 ? 6 : 3.5;
      orbit.beam(trim, p, p.clone().setY(p.y + h), 1.67, 0.02);
      orbit.beam(roof, p, p.clone().setY(p.y - h), 1.67, 0.02);
      if (id === 8) orbit.ring(gold, p.x, p.y, p.z, 1.8, 0.19, 1.57);
    }
    const spires = rotor(orbit, new V(0, 3, 0), 0.13, "y");
    movement.push((t) => (spires.position.y = 3 + Math.sin(t * 1.57)));
  } else if (id === 7) {
    for (const s of [-1, 1]) {
      const crane = new Kit();
      crane.beam(roof, new V(-4, 0, 0), new V(20, 5, 0), 1.2, 0.39);
      crane.beam(gold, new V(0, 6, 0), new V(20, 5, 0), 0.21);
      crane.beam(gold, new V(0, 6, 0), new V(-4, 0, 0), 0.26);
      crane.beam(gold, new V(0, -9, 0), new V(0, 6, 0), 0.74, 0.51);
      crane.beam(roof, new V(18, 4.9, 0), new V(18, -8, 0), 0.14);
      crane.rock(trim, 18, -8, 0, 1.4, 2.1, 1.4);
      const arm = rotor(crane, new V(6 * s, 6, 0), 0, "y");
      movement.push(
        (t) =>
          (arm.rotation.y =
            (s === 1 ? 0 : Math.PI) + s * 0.43 * Math.sin(t * 0.35)),
      );
    }
  }
  return (t: number) => {
    for (const pose of movement) pose(t);
  };
}
