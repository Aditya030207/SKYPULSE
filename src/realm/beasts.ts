import * as T from "three";
import type { Journey } from "./journey";
import { V } from "../game/movement";
import { Kit, gold, ivory, glow, TAU, halo } from "../art/mesh";
import { attackPose, passVisibility, type AttackPose } from "../art/attackPose";
import { slashTrail } from "../art/strikes";
import type { Enemy } from "../game/levels";
import { ActorTravel, contact, recoil } from "../art/actorMotion";
import { REALISM_CONFIG } from "../realism";
import { customs } from "./customs";

const { travel: B, impact: I, strike: S } = REALISM_CONFIG.actors;
const up = new V(0, 1, 0);
function span(mesh: T.Mesh, a: V, b: V, d: V) {
  mesh.position.copy(a);
  d.subVectors(b, a);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(up, d.normalize());
}
export function sculpture(id: number) {
  const { trim, roof } = customs[id];
  const dark = 0x211c36,
    skull = new Kit(),
    b = new Kit(),
    fin = new Kit(),
    tail = new Kit();
  const legged = [2, 3, 4, 7].includes(id),
    serpent = id === 5;
  if (id === 8) {
    // A levitating seed inside a lotus, with freely rotating petals.
    b.rock(roof, 0, 0, 0, 0.84, 0.95, 0.84, 1);
    b.ring(trim, 0, 0, 0.75, 0.48, 0.084);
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
  const y = id === 3 ? 0.81 : id === 0 ? 0.01 : 0.36;
  if (id !== 8) {
    skull.rock(id === 4 ? ivory : roof, 0, y, 0.97, 0.62, 0.52, 0.68, 1);
    skull.rock(id === 4 ? gold : dark, 0, y - 0.13, 1.43, 0.39, 0.22, 0.4, 1);
    if (id === 4)
      skull.beam(gold, new V(0, y, 1.52), new V(0, y - 0.32, 1.98), 0.25, 0.04);
    for (const s of [-1, 1]) {
      skull.beam(
        ivory,
        new V(s * 0.228, y - 0.11, 1.64),
        new V(s * 0.238, y - 0.49, 1.65),
        0.084,
        0.02,
      );
      skull.beam(
        id === 7 ? trim : gold,
        new V(s * 0.14, y + 0.23, 1.54),
        new V(s * 0.67, y + 0.46, 1.08),
        0.127,
        0.14,
      );
      skull.rock(trim, 0.313 * s, y + 0.084, 1.49, 0.161, 0.093, 0.098, 1);
      if ([1, 3, 4, 6, 7].includes(id)) {
        const antler = id === 3;
        const last = new V(
          s * (antler ? 1.33 : 0.77),
          y + (antler ? 1.65 : 0.94),
          0.21,
        );
        skull.beam(
          id === 6 ? trim : gold,
          new V(s * 0.32, y + 0.21, 0.81),
          last,
          0.153,
          0.12,
        );
        if (antler)
          for (let j = 0; j < 3; j++)
            skull.beam(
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
  const antlers = id === 3 ? slashTrail() : undefined;
  if (antlers) root.add(antlers.pivot);
  const neck = new T.Group(),
    jaw = new T.Group();
  if (id !== 8) {
    // Each species carries a different weapon on the articulated skull.
    const weapon = new Kit();
    for (const s of [-1, 1]) {
      const base = new V(0.37 * s, y, 1.14);
      if (id === 0)
        weapon.beam(gold, base, new V(0.98 * s, y + 0.04, 2.34), 0.115, 0.03);
      if (id === 1)
        weapon.beam(trim, base, new V(0.9 * s, y + 0.97, 1.82), 0.095, 0.06);
      if (id === 2)
        weapon.beam(ivory, base, new V(0.23 * s, y - 0.32, 2.32), 0.22, 0.08);
      if (id === 3)
        weapon.beam(trim, base, new V(0.98 * s, y + 0.36, 2.14), 0.117, 0.03);
      if (id === 4)
        weapon.beam(gold, base, new V(0.21 * s, y - 0.61, 2.06), 0.158, 0.03);
      if (id === 5)
        weapon.beam(trim, base, new V(0.29 * s, y - 0.87, 1.92), 0.132, 0.025);
      if (id === 6)
        weapon.beam(trim, base, new V(0.82 * s, y + 0.71, 2.18), 0.196, 0.03);
      if (id === 7)
        weapon.beam(
          0xff6022,
          base,
          new V(0.34 * s, y - 0.42, 2.11),
          0.162,
          0.04,
        );
    }
    const teeth = weapon.mesh();
    teeth.position.set(0, -y, -0.65);
    teeth.userData.weapon = true;
    neck.add(teeth);
    const head = skull.mesh();
    head.userData.weapon = true;
    neck.position.set(0, y, 0.65);
    head.position.copy(neck.position).negate();
    const mandible = new Kit();
    mandible.rock(dark, 0, 0, 0.38, 0.32, 0.1, 0.39, 1);
    mandible.rock(roof, 0, -0.035, 0.51, 0.25, 0.093, 0.29);
    const lower = mandible.mesh();
    lower.userData.weapon = true;
    jaw.add(lower);
    jaw.position.set(0, -0.31, 0.95 - 0.65);
    neck.add(head, jaw);
    body.add(neck);
  }
  const wings: T.Mesh[] = [],
    legs: {
      thigh: T.Mesh;
      shin: T.Mesh;
      paw: T.Mesh;
      side: number;
      z: number;
      offset: number;
    }[] = [];
  if (fin.xyz.length) {
    const wing = fin.mesh();
    for (const s of [-1, 1]) {
      const part = s === 1 ? wing : wing.clone();
      part.position.x = s * 0.32;
      part.scale.x = s;
      body.add(part);
      wings.push(part);
    }
  }
  if (legged) {
    const a = new Kit(),
      b = new Kit(),
      shoe = new Kit();
    a.beam(roof, new V(), up, 0.29, 0.65);
    b.beam(dark, new V(), up, 0.17, 0.61);
    b.rock(gold, 0, 0, 0, 0.18, 0.23, 0.2);
    shoe.rock(roof, 0, 0, 0.09, 0.18, 0.14, 0.32, 1);
    const upper = a.mesh(),
      lower = b.mesh(),
      foot = shoe.mesh();
    const pairs = id === 2 ? [-0.8, 0, 0.8] : [-0.77, 0.65];
    for (const side of [-1, 1])
      for (const [i, z] of pairs.entries()) {
        const thigh = upper.clone(),
          shin = lower.clone(),
          paw = foot.clone();
        root.add(thigh, shin, paw);
        // Diagonal pairs on quadrupeds, alternating tripods on scarabs.
        legs.push({
          thigh,
          shin,
          paw,
          side,
          z,
          offset: ((i + (side > 0 ? 1 : 0)) % 2) / 2,
        });
      }
  }
  const hip = new V(),
    knee = new V(),
    ankle = new V(),
    d = new V(),
    pole = new V();
  const fan = tail.mesh();
  fan.position.set(0, serpent ? -1.09 : 0, id === 8 ? 0 : -0.91);
  body.add(fan);
  const flare = glow(trim, 1);
  flare.name = "Emitter";
  flare.position.set(0, id === 3 ? 0.88 : 0.49, id === 8 ? 0.84 : 1.53);
  if (id === 8) body.add(flare);
  else {
    flare.position.sub(neck.position);
    neck.add(flare);
  }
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
    animate(t: number, a: AttackPose, enemy: Enemy, travel: ActorTravel) {
      const hit = enemy.hp > 0 && enemy.flash > 0;
      const phase = t * B.wingRate + enemy.start.x + id;
      const airborne = enemy.start.y > 1.5;
      const reaction = recoil(enemy, root.rotation.y);
      const speed = Math.min(1, travel.speed / B.beastSpeed);
      const jump =
        enemy.phase === "charge" && !airborne
          ? Math.sin(
              (Math.PI * enemy.released) /
                Math.max(0.001, enemy.clock + enemy.released),
            )
          : 0;
      const bank = travel.bank * (airborne ? 1 : 0.25) * (1 - a.charge);
      const impact = I.push * reaction.forward;
      // The wings, jaw, crest and tail inherit the chest's recoil. Ground
      // feet stay in the root frame instead of following the chest down.
      body.position.set(
        I.push * reaction.side,
        -B.pounceSink * (a.wind + a.slump) +
          B.bound * jump +
          I.push * reaction.vertical,
        impact + B.viperCoil * (a.reach - a.wind) * (serpent ? 1 : 0.5),
      );
      body.rotation.set(
        -B.pouncePitch * a.wind +
          0.32 * a.reach +
          0.24 * a.dive +
          I.pitch * reaction.forward +
          0.89 * a.down,
        serpent ? Math.sin(phase * 0.5) * B.viperCoil * (1 - a.charge) : 0,
        bank - I.roll * reaction.side,
      );
      neck.rotation.set(
        -body.rotation.x * B.tailLag +
          I.pitch * reaction.echo -
          S.recoil * a.kick,
        -body.rotation.y + I.twist * reaction.side,
        -body.rotation.z * B.tailLag,
      );
      if (antlers) {
        const sweep = enemy.attack === "sweep";
        antlers.update(
          a.sweep,
          sweep ? a.trail : 0,
          a.side,
          1,
          enemy.p.y - enemy.base.p.y,
          enemy.contactProfile?.[1],
        );
        if (sweep) {
          body.rotation.y += a.side * S.brace * a.swing * (1 - 2 * a.cut.hips);
          neck.rotation.y +=
            a.side * S.antlers * a.swing * (1 - 2 * a.cut.hand);
          neck.rotation.x += S.slamPitch * a.wind - B.pouncePitch * a.reach;
        }
      }
      jaw.rotation.x =
        B.jaw * (a.wind + a.dive + a.trail) +
        I.pitch * reaction.echo +
        S.jawSnap * (a.echo - a.snap);
      wings.forEach((w, i) => {
        const side = i ? 1 : -1;
        w.rotation.z =
          side *
            (serpent
              ? B.viperCoil * a.wind
              : 0.17 +
                Math.sin(phase) * B.wingStroke * (1 - a.dive) +
                a.wind * B.downbeat -
                B.downbeat * a.dive -
                a.down +
                reaction.echo * I.roll +
                S.wingFold * (a.echo - a.snap)) -
          bank * B.bankWing;
        w.rotation.y = side * (B.tailLag * a.dive + S.recoil * a.kick);
      });
      for (const { thigh, shin, paw, side, z, offset } of legs) {
        const f = contact(travel.distance, B.beastCycle, offset);
        const walk = airborne ? 0 : speed * (1 - a.dive) * (1 - a.slump);
        hip
          .set(0.46 * side, 0, z)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        const extend = airborne ? a.dive : jump;
        ankle.set(
          0.89 * side + travel.x * f.offset * walk,
          -1.06 +
            B.beastLift * f.lift * walk +
            B.bound * jump +
            (airborne ? B.tuck * (1 - a.dive) * 0.5 : 0),
          z -
            0.15 +
            travel.z * f.offset * walk +
            Math.sign(z) * B.tuck * extend,
        );
        d.subVectors(ankle, hip);
        const bend = Math.sqrt(Math.max(0, B.knee ** 2 - 0.25 * d.lengthSq()));
        d.normalize();
        pole.set(side * 0.32, 0, z > 0 ? 1 : -1);
        pole.addScaledVector(d, -pole.dot(d)).normalize();
        knee.lerpVectors(hip, ankle, 0.5).addScaledVector(pole, bend);
        span(thigh, hip, knee, d);
        span(shin, knee, ankle, d);
        paw.position.copy(ankle);
        paw.rotation.x = B.pouncePitch * (walk * f.lift - extend);
      }
      fan.rotation.y =
        id === 8 ? t * 0.8 : Math.sin(phase * 0.6) * 0.41 + bank * B.tailLag;
      fan.rotation.x = -B.tailLag * body.rotation.x + I.roll * reaction.echo;
      if (id === 8) fan.scale.y = 1 + B.downbeat * (a.wind - a.kick);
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
      const materials = new Set<T.Material>();
      model.root.traverse((child) => {
        if (
          (child instanceof T.Mesh &&
            child.material instanceof T.MeshStandardMaterial) ||
          child instanceof T.Sprite
        ) {
          for (const mat of [child.material].flat()) {
            mat.transparent = true;
            mat.forceSinglePass = true;
            materials.add(mat);
          }
        }
      });
      scene.add(model.root, model.shadow);
      return {
        id,
        model,
        enemy,
        materials,
        travel: new ActorTravel(),
        last: -Infinity,
      };
    }),
  );
  return (t: number, lens: V) => {
    for (const actor of actors) {
      const { id, model, enemy: e, travel } = actor;
      const { root, shadow } = model;
      shadow.visible = root.visible =
        id === g.last &&
        (e.hp > 0 || e.falling > 0) &&
        e.p.distanceTo(g.r.p) < 110;
      if (!root.visible) continue;
      const pose = attackPose(e);
      root.position.copy(e.p).y -= pose.down * 0.82;
      const opacity = passVisibility(e, lens, g.r.chest);
      root.scale.setScalar(pose.scale);
      root.visible = opacity > 0;
      for (const material of actor.materials) {
        material.opacity = opacity;
        if (material instanceof T.MeshStandardMaterial)
          material.depthWrite = opacity === 1;
      }
      shadow.scale.setScalar(pose.scale);
      shadow.position.set(e.p.x, e.base.p.y + 0.052, e.p.z);
      if (e.rig && e.hp) {
        root.rotation.set(e.rig.pitch, e.rig.yaw, 0, "YXZ");
        model.animate(e.rig.reduced ? 0 : e.rig.time, pose, e, e.rig.walk);
      } else {
        root.rotation.z = pose.down * 1.43;
        model.animate(t, pose, e, e.rig?.walk ?? travel);
      }
    }
  };
}
