import * as T from "three";
import type { Journey } from "./journey";
import { V } from "../game/movement";
import { Kit, gold, ivory, glow, TAU, halo } from "../art/mesh";
import { attackPose, lensScale, type AttackPose } from "../art/attackPose";
import { customs } from "./customs";

function sculpture(id: number) {
  const { trim, roof } = customs[id];
  const dark = 0x211c36,
    b = new Kit(),
    fin = new Kit(),
    tail = new Kit();
  const legged = [2, 3, 4, 7].includes(id),
    serpent = id === 5;
  if (id === 8) {
    // A levitating seed inside a lotus, with freely rotating petals.
    b.rock(roof, 0, 0, 0, 0.84, 0.95, 0.84, 1);
    b.ring(gold, 0, 0, 0, 1.04, 0.08, 1.57);
    for (let j = 0; j < 9; j++) {
      const a = (j * TAU) / 9;
      const p = new V(1.62 * Math.cos(a), 0.6, 1.62 * Math.sin(a));
      tail.beam(j % 2 ? trim : ivory, new V(0, -0.75, 0), p, 0.54, 0.04);
      b.beam(
        trim,
        new V(p.x * 0.37, -0.4, p.z * 0.37),
        new V(p.x * 0.62, -1.66, p.z * 0.62),
        0.17,
        0.01,
      );
    }
  } else if (serpent) {
    for (let j = 0; j < 13; j++) {
      const u = j * 0.24;
      b.rock(
        j % 3 ? roof : gold,
        0,
        0.45 - 0.13 * j,
        -Math.sin(u) * 0.9,
        0.62 - j * 0.015,
        0.42,
        0.52,
        1,
      );
      b.rock(
        0xffd58c,
        0,
        0.45 - 0.13 * j,
        0.23 - Math.sin(u) * 0.9,
        0.4 - j * 0.01,
        0.32,
        0.39,
        1,
      );
    }
    for (let i = 0; i < 7; i++) {
      fin.beam(
        i % 2 ? roof : 0xe18724,
        new V(0, -0.22, 0),
        new V(1.35 - i * 0.07, 1.02 - i * 0.37, -0.48),
        0.18,
        1.1,
      );
    }
    fin.rock(dark, 0.84, 0.27, -0.22, 0.3, 0.44, 0.12, 1);
    fin.rock(gold, 0.84, 0.27, -0.13, 0.17, 0.31, 0.1, 1);
  } else {
    b.rock(
      roof,
      0,
      0,
      0,
      id === 2 ? 1.13 : 0.79,
      id === 0 ? 0.38 : 0.77,
      1.36,
      1,
    );
    b.rock(dark, 0, -0.19, 0, 0.71, id === 0 ? 0.27 : 0.63, 1.19, 1);
    for (let j = 0; j < 5; j++) {
      const p = new V(0, 0.31, -0.74 + j * 0.28);
      b.beam(
        id === 7 ? trim : gold,
        p,
        new V(0, (id === 6 || id === 7 ? 1.55 : 0.89) - 0.08 * j, p.z - 0.47),
        0.23,
        0.04,
      );
      if (id === 2)
        b.rock(j % 2 ? gold : 0x984e2c, 0, 0.45, p.z, 0.97, 0.51, 0.44, 1);
    }
    if (id === 2)
      b.beam(gold, new V(0, 0.24, 1.07), new V(0, 1.13, 2.03), 0.25, 0.01);
    if (id === 1) {
      for (const [y, h] of [
        [0.72, 1.48],
        [-0.81, 1.04],
      ]) {
        fin.rock(roof, 1.31, y, 0, 1.41, h, 0.23, 1);
        fin.rock(0x8c80d5, 1.31, y, 0.06, 1.22, h * 0.85, 0.21, 1);
        fin.rock(gold, 1.74, y, 0.24, 0.51, h * 0.41, 0.12, 1);
        fin.rock(dark, 1.74, y, 0.32, 0.33, h * 0.3, 0.12, 1);
      }
    } else if (id === 0 || id === 4 || id === 6) {
      const elbow = new V(1.51, 0.65, 0.41),
        tip = new V(3.64, 0.44, -0.7);
      fin.beam(gold, new V(0, 0, 0.49), elbow, 0.19, 0.58);
      fin.beam(trim, elbow, tip, 0.13, 0.1);
      for (let i = 0; i < 11; i++) {
        const p = elbow.clone().lerp(tip, i / 11),
          q = new V(1.05 + i * 0.254, 0.15, -1.96 + i * 0.094);
        if (id === 4) fin.beam(i % 3 ? ivory : gold, p, q, 0.25, 0.07);
        else {
          const end = elbow.clone().lerp(tip, (i + 1) / 11);
          fin.tri(new V(0, 0, -0.82), p, end, roof);
          fin.tri(p, end, q, i % 3 ? roof : trim, 0.48);
          fin.tri(p, q, new V(0.94 + i * 0.25, 0.13, -1.6 + i * 0.094), roof);
        }
      }
      fin.tri(new V(0, 0, 0.49), elbow, new V(0, 0, -0.84), trim);
    }
  }
  if (id !== 8) {
    const y = id === 3 ? 0.81 : id === 0 ? 0.01 : 0.36;
    b.rock(id === 4 ? ivory : roof, 0, y, 0.97, 0.62, 0.52, 0.68, 1);
    b.rock(id === 4 ? gold : dark, 0, y - 0.13, 1.43, 0.39, 0.22, 0.4, 1);
    if (id === 4)
      b.beam(gold, new V(0, y, 1.52), new V(0, y - 0.32, 1.98), 0.25, 0.04);
    for (const s of [-1, 1]) {
      b.beam(
        ivory,
        new V(s * 0.228, y - 0.11, 1.64),
        new V(s * 0.238, y - 0.49, 1.65),
        0.084,
        0.02,
      );
      b.beam(
        id === 7 ? trim : gold,
        new V(s * 0.14, y + 0.23, 1.54),
        new V(s * 0.67, y + 0.46, 1.08),
        0.127,
        0.14,
      );
      b.rock(trim, 0.313 * s, y + 0.084, 1.49, 0.161, 0.093, 0.098, 1);
      if ([1, 3, 4, 6, 7].includes(id)) {
        const antler = id === 3;
        const last = new V(
          s * (antler ? 1.33 : 0.77),
          y + (antler ? 1.65 : 0.94),
          0.21,
        );
        b.beam(
          id === 6 ? trim : gold,
          new V(s * 0.32, y + 0.21, 0.81),
          last,
          0.153,
          0.12,
        );
        if (antler)
          for (let j = 0; j < 3; j++)
            b.beam(
              ivory,
              new V(s * (0.6 + 0.22 * j), y + 0.62 + 0.32 * j, 0.61 - 0.11 * j),
              new V(s * (0.54 + 0.19 * j), y + 1.33 + 0.3 * j, 0.85 - 0.01 * j),
              0.091,
              0.09,
            );
      }
    }
    for (let j = 0; j < 7; j++) {
      const pt = (i: number) =>
        new V(Math.sin(i * 0.6) * 0.31, 0.12 * i, -0.46 * i);
      tail.beam(
        j % 3 === 0 ? trim : roof,
        pt(j),
        pt(j + 1),
        0.27 - j * 0.033,
        0.82,
      );
    }
  }
  const body = b.mesh(),
    root = new T.Group();
  root.add(body);
  const wings: T.Mesh[] = [],
    legs: T.Mesh[] = [];
  if (fin.xyz.length) {
    const wing = fin.mesh();
    for (const s of [-1, 1]) {
      const part = s === 1 ? wing : wing.clone();
      part.position.x = s * 0.32;
      part.scale.x = s;
      root.add(part);
      wings.push(part);
    }
  }
  if (legged) {
    const part = new Kit();
    const knee = new V(0.43, -0.39, 0.25),
      foot = new V(0.43, -1.03, -0.15);
    part.beam(roof, new V(), knee, 0.29, 0.65);
    part.beam(dark, knee, foot, 0.17, 0.61);
    part.rock(gold, knee.x, knee.y, knee.z, 0.18, 0.18, 0.2);
    part.rock(roof, foot.x, foot.y, foot.z + 0.09, 0.18, 0.14, 0.32, 1);
    const mesh = part.mesh();
    for (const s of [-1, 1])
      for (const z of id === 2 ? [-0.8, 0, 0.8] : [-0.77, 0.65]) {
        const leg = mesh.clone();
        leg.scale.x = s;
        leg.position.set(0.46 * s, 0, z);
        root.add(leg);
        legs.push(leg);
      }
  }
  const fan = tail.mesh();
  fan.position.set(0, serpent ? -1.09 : 0, id === 8 ? 0 : -0.91);
  root.add(fan);
  const flare = glow(trim, 1);
  flare.position.set(0, id === 3 ? 0.88 : 0.49, id === 8 ? 0.84 : 1.53);
  root.add(flare);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5, 4),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      color: 0x1a0c26,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  return {
    root,
    shadow,
    animate(t: number, a: AttackPose, hit: boolean, stride: number) {
      const phase = t * 5;
      wings.forEach(
        (w, i) =>
          (w.rotation.z =
            (i ? 1 : -1) *
            (0.17 +
              Math.sin(phase) * 0.48 * (1 - a.dive) +
              a.wind * 0.96 -
              0.82 * a.dive -
              a.down)),
      );
      legs.forEach(
        (l, i) =>
          (l.rotation.x = Math.sin(phase + i * Math.PI) * 0.49 * stride),
      );
      fan.rotation.y = id === 8 ? t * 0.8 : Math.sin(phase * 0.6) * 0.41;
      body.rotation.x =
        -0.41 * a.wind +
        0.32 * a.reach +
        0.24 * a.dive -
        a.flinch +
        0.89 * a.down;
      body.position.y = -0.27 * a.wind - 0.27 * a.stagger;
      flare.scale.setScalar(
        (hit ? 3.4 : 0.54 + a.charge * 1.97 + 2.8 * a.trail) * (1 - a.down),
      );
      flare.material.color.set(hit ? ivory : a.charge ? 0xff462b : trim);
    },
  };
}

export function bestiary(scene: T.Scene, g: Journey) {
  const actors = g.mobs.flatMap((group, id) =>
    group.slice(6).map((enemy) => {
      const model = sculpture(id);
      scene.add(model.root, model.shadow);
      return { id, model, enemy };
    }),
  );
  return (t: number, lens: V) => {
    for (const { id, model, enemy: e } of actors) {
      const { root, shadow } = model;
      shadow.visible = root.visible =
        id === g.last &&
        (e.hp > 0 || e.falling > 0) &&
        e.p.distanceTo(g.r.p) < 110;
      if (!root.visible) continue;
      const pose = attackPose(e);
      root.position.copy(e.p).y -= pose.down * 0.82;
      root.scale.setScalar(pose.scale * lensScale(e, lens, g.r.chest));
      shadow.scale.setScalar(pose.scale);
      root.rotation.z = pose.down * 1.43;
      root.rotation.x =
        e.phase === "charge"
          ? -Math.asin(e.vel.clone().normalize().y) * pose.dive
          : 0;
      shadow.position.set(e.p.x, 0.052, e.p.z);
      const to = e.phase === "alert" ? e.mark : g.r.p;
      const yaw =
        e.phase === "charge"
          ? Math.atan2(e.vel.x, e.vel.z)
          : Math.atan2(to.x - e.p.x, to.z - e.p.z);
      const offset = yaw - root.rotation.y;
      root.rotation.y +=
        Math.atan2(Math.sin(offset), Math.cos(offset)) *
        (1 - pose.down) *
        (e.phase === "recover" ? 1 - pose.dive : 1);
      model.animate(
        t,
        pose,
        e.flash > 0,
        e.phase === "charge"
          ? 1
          : e.phase === "ready"
            ? Math.min(1, e.steering.length() / 4)
            : 0,
      );
    }
  };
}
