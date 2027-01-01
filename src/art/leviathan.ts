import { stormCrown } from "./regalia";
import * as T from "three";
import { Kit, navy, gold, ivory, iron, red, TAU, glow, cyan } from "./mesh";
import { V } from "../game/movement";
import { REALISM_CONFIG } from "../realism";
import { impulse, recoil } from "./actorMotion";
import { attackPose } from "./attackPose";
import type { Game } from "../game/game";
function segment(index: number) {
  const g = new T.Group(),
    k = new Kit(),
    e = new Kit();
  k.cyl(navy, 0, 0, 0, 2, 3, 1.03, 12, 1.57);
  k.ring(gold, 0, 0, 1.45, 1.91, 0.17);
  k.ring(iron, 0, 0, -1.38, 2, 0.31);
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10,
      x = Math.cos(a),
      y = Math.sin(a);
    k.box(j % 2 ? ivory : iron, x * 2, y * 2, 0, 0.42, 1.08, 2.4, a, 0, 0.1);
    e.box(cyan, x * 2.24, y * 2.24, 0.32, 0.085, 0.29, 1.01, a);
  }
  k.beam(ivory, new V(0, 2, -0.15), new V(0, 4, -2.4), 0.76, 0.025);
  if (index % 3 === 1)
    for (const s of [-1, 1]) {
      k.beam(gold, new V(s * 1.3, 0, 0), new V(s * 5, 1.4, -4), 0.44, 0.05);
      k.tri(
        new V(s * 1.5, 0, 1),
        new V(s * 5, 1.4, -4),
        new V(s * 1.9, 0, -2),
        0x21879c,
      );
    }
  g.add(k.mesh(), e.mesh(false));
  return g;
}
export function leviathan(game: Game) {
  const root = new T.Group(),
    face = new T.Group(),
    k = new Kit(),
    e = new Kit(),
    fins: T.Group[] = [],
    jaws: T.Group[] = [];
  const { impact: I, strike: S, travel: B } = REALISM_CONFIG.actors;
  let last = -Infinity;
  const turbines: Array<{
    root: T.Group;
    energy: T.Object3D;
    flash: T.Sprite;
  }> = [];
  // A split lower jaw carries the storm rails. They frame the weak point,
  // so the core remains targetable even with both mandibles extended.
  const rails = [-1, 1].map((s) => {
    const pivot = new T.Group(),
      slide = new T.Group(),
      bone = new Kit(),
      rail = new Kit(),
      arc = new Kit();
    pivot.position.set(s * 2.66, -1.36, 2.52);
    const a = new V(),
      elbow = new V(s * 1.73, -1.45, 1.3),
      tip = new V(s * 0.98, -1.66, 4.08);
    bone.beam(navy, a, elbow, 0.89, 0.81);
    bone.beam(ivory, elbow, tip, 0.71, 0.26);
    bone.rock(iron, elbow.x, elbow.y, elbow.z, 0.9, 0.93, 0.95, 1);
    bone.ring(gold, elbow.x, elbow.y, elbow.z + 0.74, 0.51, 0.09);
    for (let j = 0; j < 5; j++) {
      const p = elbow.clone().lerp(tip, j / 5);
      bone.beam(
        gold,
        p,
        p.clone().add(new V(-s * 0.48, 1.43 - j * 0.14, 0.44)),
        0.26,
        0.02,
      );
    }
    for (const side of [-1, 1]) {
      const p = new V(side * 0.32, 0, 0);
      rail.beam(iron, p, p.clone().setZ(2.63), 0.23, 0.46);
      arc.beam(
        cyan,
        p.clone().setY(0.13),
        p.clone().setY(0.13).setZ(2.62),
        0.068,
      );
    }
    for (let j = 0; j < 3; j++) rail.ring(gold, 0, 0, j * 0.41, 0.52, 0.072);
    const spark = glow(cyan, 1);
    spark.position.z = 2.59;
    slide.add(rail.mesh(), arc.mesh(false), spark);
    slide.position.copy(tip);
    pivot.add(bone.mesh(), slide);
    face.add(pivot);
    return { slide, pivot, spark };
  });
  const crown = stormCrown(face);
  const ports = game.map.mobs.filter((m) => m.kind === "Siphon");
  const core = game.map.mobs.find((m) => m.kind === "Core")!;
  k.rock(navy, 0, 0, 0, 5.2, 3.4, 4.4, 1);
  k.rock(iron, 0, 0.9, 1, 4.6, 3.1, 3.9, 1);
  k.ring(gold, 0, -0.62, 3.72, 2.38, 0.33);
  k.ring(navy, 0, -0.62, 3.94, 2.1, 0.43);
  e.ring(red, 0, -0.62, 4.32, 1.95, 0.09);
  k.rock(ivory, 0, 2.94, 1, 2.7, 1.67, 4.42);
  k.beam(gold, new V(0, 2.1, 4.1), new V(0, 1.6, 6.9), 0.91, 0.04);
  for (const s of [-1, 1]) {
    k.rock(ivory, s * 2.86, 1.64, 2.3, 2.6, 1.52, 3.4, 1, s * 0.47);
    k.beam(
      navy,
      new V(1.4 * s, 1.52, 5),
      new V(4.1 * s, 2.27, 4.22),
      0.43,
      0.48,
    );
    e.beam(
      0xff4621,
      new V(1.65 * s, 1.5, 5.39),
      new V(4 * s, 2.21, 4.48),
      0.18,
      0.52,
    );
    k.beam(
      gold,
      new V(s * 3.3, 1.84, 1),
      new V(s * 6.94, 5.52, -4.6),
      1.09,
      0.06,
    );
    const hinge = new T.Group(),
      plates = new Kit();
    for (let j = 0; j < 5; j++) {
      plates.beam(
        j % 2 ? iron : ivory,
        new V(s * (3.3 + j * 0.39), -0.2, 3 - j * 0.6),
        new V(s * (3.1 + j * 0.86), -3.8, 5 - j * 1.58),
        0.93,
        0.04,
      );
    }
    k.beam(navy, new V(s * 4, 0, 0), new V(s * 7, 0, 2.5), 1.32, 1.42);
    k.ring(gold, 7 * s, 0, 2.62, 2.1, 0.29);
    // Turbine vanes around the siphons and layered whiskers under the jaw.
    const rotor = new T.Group(),
      blades = new Kit(),
      veins = new Kit();
    for (let j = 0; j < 14; j++) {
      const a = (TAU * j) / 14;
      blades.box(
        j % 2 ? iron : ivory,
        1.93 * Math.cos(a),
        1.93 * Math.sin(a),
        2.92,
        0.39,
        0.55,
        0.78,
        a + 0.31,
      );
      veins.box(
        cyan,
        1.68 * Math.cos(a),
        1.68 * Math.sin(a),
        3.05,
        0.11,
        0.29,
        0.34,
        a,
      );
    }
    const energy = veins.mesh(false),
      flash = glow(0xff9b42, 1);
    rotor.position.x = 7 * s;
    flash.position.z = 4.39;
    rotor.add(blades.mesh(), energy, flash);
    turbines.push({ root: rotor, energy, flash });
    face.add(rotor);
    for (let j = 0; j < 3; j++) {
      const a = new V(s * (2.4 + j * 0.53), -0.96, 3.9 - j * 0.62),
        b = new V(s * (7.6 + j * 1.23), -3.5 - j, -0.45);
      plates.beam(j === 0 ? gold : ivory, a, b, 0.27, 0.32);
      plates.beam(gold, b, new V(b.x + s * 3, b.y + 0.86, -5.1), 0.1, 0.018);
    }
    const cheek = plates.mesh();
    hinge.position.set(3 * s, -0.35, 2);
    cheek.position.copy(hinge.position).negate();
    hinge.add(cheek);
    jaws.push(hinge);
    face.add(hinge);
    const flap = new T.Group(),
      w = new Kit(),
      trim = new Kit();
    for (let j = 0; j < 6; j++) {
      const a = new V(0, 0, -j),
        b = new V(s * (16 - j * 1.45), 5.8 - j * 1.65, -7 - j * 1.8),
        c = new V(
          s * (16 - (j + 1) * 1.45),
          5.8 - (j + 1) * 1.65,
          -7 - (j + 1) * 1.8,
        );
      w.beam(j === 0 ? gold : iron, a, b, j === 0 ? 0.82 : 0.4, 0.055);
      w.tri(a, b, c, j % 2 ? 0x228596 : 0x21b8c1);
      w.tri(a, c, new V(0, 0, -j - 1), 0x196c82);
      trim.beam(cyan, a.clone().setY(0.4), b, 0.083, 0.2);
    }
    flap.add(w.mesh(), trim.mesh(false));
    flap.position.set(4 * s, 1, -1);
    fins.push(flap);
    face.add(flap);
  }
  face.add(k.mesh(), e.mesh(false));
  root.add(face);
  const iris = new T.Group();
  const shutters = Array.from({ length: 10 }, (_, j) => {
    const pivot = new T.Group(),
      blade = new Kit();
    blade.box(j % 2 ? gold : iron, 1.04, 0, 0, 2.2, 0.69, 0.37, 0.21);
    blade.box(ivory, 1.89, 0.16, 0.19, 0.2, 0.57, 0.16, 0.21);
    const panel = blade.mesh();
    pivot.rotation.z = (TAU * j) / 10;
    pivot.add(panel);
    iris.add(pivot);
    return panel;
  });
  face.add(iris);
  iris.position.set(0, -0.62, 4.42);
  const fracture = new Kit();
  for (let i = 0; i < 42; i++) {
    const a = (TAU * i) / 42;
    const p = new V(Math.cos(a), Math.sin(a), Math.sin(i * 5) * 0.63);
    fracture.beam(
      i % 3 ? 0xffc650 : ivory,
      p.clone().multiplyScalar(0.6),
      p.multiplyScalar(0.82 + 0.17 * (i % 4)),
      0.018,
      0.06,
    );
  }
  const burst = fracture.mesh(false);
  burst.material.transparent = true;
  burst.material.depthWrite = false;
  burst.position.set(0, -0.6, 4.71);
  face.add(burst);
  const shock = new T.Mesh(
    new T.RingGeometry(0.97, 1, 72),
    new T.MeshBasicMaterial({
      color: 0xffdda4,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  shock.position.copy(burst.position);
  face.add(shock);
  const light = glow(red, 8);
  light.position.set(0, -0.6, 4.6);
  face.add(light);
  const tail = Array.from({ length: 19 }, (_, i) => segment(i));
  root.add(...tail);
  return {
    root,
    update: (t: number) => {
      const { boss, phase, defeatAge: age } = game;
      root.visible = phase !== 3 || age < 2.8;
      if (!root.visible) return;
      const smooth = T.MathUtils.smoothstep;
      const fold = phase === 3 ? smooth(age, 0.18, 1.43) : 0;
      const collapse = phase === 3 ? smooth(age, 0.38, 2.68) : 0;
      const open = phase < 2 ? 0 : 1 - game.opening;
      const reveal = smooth(open, 0.04, 0.99);
      const pulse = phase === 3 ? 1 - smooth(age, 0, 0.97) : 0;
      crown(t, open, core);
      const a = attackPose(core);
      const elapsed = Math.max(0, Math.min(B.reset, t - last));
      last = t;
      const hit = recoil(core, 0),
        left = attackPose(ports[0]),
        right = attackPose(ports[1]);
      const tilt =
        left.flinch - right.flinch + S.faceRoll * (left.wind - right.wind);
      const rock =
        phase === 3
          ? 0
          : S.facePitch * (a.wind - a.kick - a.echo) +
            hit.forward * S.facePitch;
      // Rotate around the target rather than displacing the vulnerable core.
      face.position.copy(boss);
      // Pitch the head back on rupture, then roll and take the entire tail down.
      face.rotation.set(
        fold * 0.82 - pulse * 0.27 + rock,
        hit.side * S.faceRoll,
        collapse * 2.4 + tilt * S.finSnap - hit.side * S.faceRoll,
      );
      face.position.y += 4.7 * Math.sin(rock);
      root.position.set(-7 * collapse, -42 * collapse, -6 * fold);
      burst.visible = shock.visible = pulse > 0;
      burst.scale.setScalar(1 + 15 * (1 - pulse));
      burst.scale.z *= 0.7;
      burst.rotation.z = pulse * 0.64;
      burst.material.opacity = pulse;
      shock.scale.setScalar(1 + 21 * (1 - pulse));
      shock.material.opacity = pulse * 0.83;
      iris.visible = reveal < 1;
      iris.rotation.z = 0.32 * t + reveal * 1.32;
      for (const panel of shutters) {
        panel.position.set(reveal * 1.21, reveal * 0.24, -reveal * 0.55);
        panel.rotation.y =
          -reveal * 1.35 + reveal * (S.jawSnap * a.snap - I.twist * a.echo);
      }
      light.visible = phase >= 2;
      light.material.color.set(
        phase === 3 ? 0xffc65c : core.flash ? ivory : red,
      );
      light.scale.setScalar(
        phase === 3 ? 23 * pulse : reveal * (5.6 + 5 * a.charge + 7 * a.trail),
      );
      for (let i = 0; i < 2; i++) {
        const port = ports[i],
          sign = i ? 1 : -1,
          rotor = turbines[i],
          spin = i ? right : left;
        const power = phase === 2 ? a.charge : spin.charge;
        const { slide, pivot, spark } = rails[i];
        const drive = phase === 2 ? a : spin;
        pivot.rotation.x = S.jawSnap * (fold + drive.kick - drive.wind * 0.5);
        pivot.rotation.y =
          sign *
          (0.44 * (1 - open) + S.jawSnap * drive.wind - I.twist * drive.echo);
        slide.position.z =
          2.1 + open * 1.54 + drive.charge - S.portRetreat * drive.kick;
        slide.rotation.y = -sign * 0.25;
        spark.scale.setScalar(
          (drive.charge * 1.8 + drive.snap * 4.5 + drive.trail * 1.4) *
            (1 - fold),
        );
        rotor.energy.visible = !!port.hp;
        // Integrate spin instead of multiplying world time by charge.
        // When a port breaks, let its rotor coast down from the last angle.
        rotor.root.rotation.z +=
          sign *
          elapsed *
          (port.hp
            ? S.turbineRate + S.turbineBoost * spin.charge
            : S.turbineRate * port.falling);
        const recoil = spin.flinch + spin.kick * S.recoil;
        jaws[i].rotation.set(
          -S.recoil * power + I.pitch * hit.echo,
          0,
          sign *
            (S.finSnap * power -
              recoil -
              S.recoil * a.kick +
              S.jawSnap * (a.snap - a.echo)),
        );
        rotor.root.rotation.x = -spin.flinch - I.pitch * spin.echo;
        rotor.root.rotation.y =
          sign * (S.jawSnap * spin.snap - I.twist * spin.echo);

        rotor.root.position.z =
          0.46 * spin.wind -
          S.portRetreat * (spin.kick + spin.flinch) -
          (port.hp ? 0 : S.portRetreat * (1 - port.falling));
        rotor.flash.visible = !!port.falling;
        rotor.flash.scale.setScalar(port.falling * 10);
        fins[i].rotation.z =
          sign *
          ((1 - fold) *
            (0.24 * Math.sin(t * (phase === 2 ? 3.9 : 2.4)) +
              0.08 +
              0.32 * power -
              S.finSnap * (hit.echo + recoil) +
              0.31 * Math.sin(open * Math.PI)) -
            fold * 1.41);
        fins[i].rotation.y =
          sign * (fold * 0.8 + spin.kick * 0.23 + a.kick * 0.28);
      }
      let previous = face.position;
      tail.forEach((o, i) => {
        const d = i + 1,
          a = d * 0.245 + t * 0.84;
        // Pressure travels from jaw to tail, delayed per segment. Animate
        // from combat times so a held frame cannot advance this wave.
        const delay = S.tailDelay * d;
        const ripple =
          impulse(core.impactAge - delay) * core.impact.length() +
          (phase === 2 ? impulse(core.released - delay) : 0);
        const lateral =
          impulse(ports[0].impactAge - delay) -
          impulse(ports[1].impactAge - delay);
        const amount = S.tailWave * (1 - fold) * (1 - i / tail.length);
        const target = boss
          .clone()
          .add(
            new V(
              (Math.sin(a) - Math.sin(t * 0.84)) * 12 + lateral * amount,
              Math.sin(d * 0.39 + t * 2) * d * 0.41 + 2 + ripple * amount,
              d * (-3.7 + d * 0.093),
            ),
          );
        o.position.copy(target);
        o.lookAt(previous);
        o.scale.setScalar(1.48 - i * 0.062);
        previous = target;
      });
    },
  };
}
