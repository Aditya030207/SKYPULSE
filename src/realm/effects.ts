import { strikes } from "../art/strikes";
import { warning } from "../art/warnings";
import { bestiary } from "./beasts";
import { Enemy } from "../game/levels";
import * as T from "three";
import type { World } from "../art/world";
import { glow, Kit, cyan, gold, navy } from "../art/mesh";
import { V } from "../game/movement";
import type { Journey } from "./journey";
import { REALISM_CONFIG } from "../realism";
import { weapons } from "./loadout";
const arsenal = REALISM_CONFIG.arsenal;
export function combatView(g: Journey, world: World, scene: T.Scene) {
  // Reuse one pool as each district has the same six guardian roles.
  const actors = g.mobs[0].slice(0, 6).map((original, i) => {
    const model = new Enemy(original.id, original.kind, original.base, 0, 0, 0);
    const actor = world.models.enemy(model);
    scene.add(actor.obj);
    return { model, actor, i };
  });
  const animals = bestiary(scene, g);
  const cues = Array.from({ length: 2 }, () => {
    const cue = warning();
    scene.add(cue.root);
    return cue;
  });
  const axis = new V(0, 1, 0);
  const shots = Array.from({ length: 32 }, () => {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(0.047, 0.01, 1, 6),
      new T.MeshBasicMaterial({
        color: cyan,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    const fire = glow(cyan, 0.62);
    fire.position.y = 0.44;
    mesh.add(fire);
    scene.add(mesh);
    return { mesh, fire };
  });
  const sparks = Array.from({ length: 16 }, () => {
    const root = new T.Group(),
      rays = new Kit();
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      rays.box(
        0xffffff,
        Math.sin(a) * 0.45,
        Math.cos(a) * 0.45,
        0,
        0.023,
        0.27,
        0.023,
        -a,
      );
    }
    const burst = rays.mesh(false, false),
      light = glow(cyan, 1.15);
    burst.material.transparent = true;
    burst.material.depthWrite = false;
    root.add(burst, light);
    scene.add(root);
    return { root, burst, light };
  });
  const blasts = strikes(g.fight);
  scene.add(blasts.root);
  const sweep = bladeSweep(scene);
  const nozzle = new V();
  return (
    preview: boolean,
    lens: V,
    blade: T.Object3D,
    arm: T.Object3D,
    snap: boolean,
  ) => {
    animals(world.settings.reduced ? 0 : g.cityTime, lens);
    const { fight, r } = g,
      p = g.data.profile;
    arm.updateWorldMatrix(true, false);
    const alerts = preview
      ? []
      : fight.enemies.filter((m) => m.phase === "alert");
    cues.forEach((cue, i) => cue.update(alerts[i]));
    for (const { model, actor, i } of actors) {
      const enemy = g.mobs[g.district.id][i];
      actor.obj.visible =
        !preview &&
        (enemy.hp > 0 || enemy.falling > 0) &&
        enemy.p.distanceTo(r.p) < 135;
      if (!actor.obj.visible) continue;
      // Render instances hold a proxy. Never write actor data into another district.
      Object.assign(model, enemy);
      actor.animate(r.time, r.chest, lens, world.settings.reduced);
    }
    for (const [i, { mesh, fire }] of shots.entries()) {
      const b = fight.bolts[i];
      mesh.visible = !!b;
      if (!b) continue;
      const id = b.weapon ?? 0;
      const col = b.bad ? 0xff4520 : weapons[id].color;
      mesh.material.color.set(col);
      fire.material.color.set(col);
      mesh.position.copy(b.p);
      if (!b.bad && id === p.weapon && 0.8 - b.time < arsenal.muzzleBlend) {
        nozzle.set(0, -arsenal.length[id], 0.03).applyMatrix4(arm.matrixWorld);
        mesh.position.lerp(
          nozzle,
          1 - T.MathUtils.smoothstep(0.8 - b.time, 0, arsenal.muzzleBlend),
        );
      }
      mesh.quaternion.setFromUnitVectors(axis, b.v.clone().normalize());
      const d = b.bad ? 0.86 : id === 2 ? 1.9 : 1;
      mesh.scale.set(d, b.bad ? 1.55 : arsenal.tracer[id], d);
    }
    sparks.forEach(({ root, burst, light }, i) => {
      const hit = fight.sparks[i];
      root.visible = !!hit;
      if (!hit) return;
      const t = hit.age / arsenal.sparkTime,
        col = weapons[hit.weapon].color;
      root.position.copy(hit.p);
      root.lookAt(lens);
      burst.material.color.set(col);
      light.material.color.set(col);
      burst.visible = !world.settings.reduced;
      burst.material.opacity = 1 - t;
      light.material.opacity = (1 - t) ** 2;
      burst.scale.setScalar((0.28 + t) * (hit.weapon === 2 ? 1.6 : 1));
    });
    blasts.update();
    sweep(blade, g, snap, world.settings.reduced);
  };
}

// Sample the exported edge in world space so the ribbon follows the actual
// wrist, including the backhand and the longer finishing stroke.
function bladeSweep(scene: T.Scene) {
  const count = arsenal.bladeSamples,
    geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(count * 6), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const colors = [],
    indices = [];
  for (let i = 0; i < count; i++) {
    const f = (1 - i / count) ** 2;
    colors.push(0.06 * f, 0.1 * f, 0.14 * f, f, f, f);
    const a = i * 2;
    if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
  }
  geo.setAttribute("position", pos);
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const ribbon = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  const samples = Array.from({ length: count }, () => ({
    base: new V(),
    tip: new V(),
    t: 0,
  }));
  let n = 0,
    last = -1;
  return (blade: T.Object3D, g: Journey, snap: boolean, reduced: boolean) => {
    const f = g.fight,
      t = g.r.time;
    if (
      snap ||
      !blade.visible ||
      g.death ||
      reduced ||
      !f.slash ||
      last !== f.combo
    )
      n = 0;
    last = f.combo;
    ribbon.visible = false;
    if (!blade.visible || g.death || reduced || !f.slash) return;
    if (!n || t !== samples[0].t) {
      const next = samples.pop()!;
      next.t = t;
      blade.updateWorldMatrix(true, false);
      next.base.set(0, 0, 0.27).applyMatrix4(blade.matrixWorld);
      next.tip.set(0, 0, 1.17).applyMatrix4(blade.matrixWorld);
      if (n && next.tip.distanceToSquared(samples[0].tip) > 9) n = 0;
      samples.unshift(next);
      n = Math.min(count, n + 1);
    }
    while (n && t - samples[n - 1].t > arsenal.bladeTrail) n--;
    if (n < 2) return;
    ribbon.visible = true;
    ribbon.material.color.set(f.combo === 2 ? gold : cyan);
    ribbon.material.opacity =
      0.68 *
      Math.sin(Math.PI * Math.min(1, f.slash / (f.combo === 2 ? 0.44 : 0.29)));
    for (let i = 0; i < n; i++) {
      const { base, tip } = samples[i];
      const w = 1 - (t - samples[i].t) / arsenal.bladeTrail;
      pos.setXYZ(
        i * 2,
        tip.x + (base.x - tip.x) * w,
        tip.y + (base.y - tip.y) * w,
        tip.z + (base.z - tip.z) * w,
      );
      pos.setXYZ(i * 2 + 1, tip.x, tip.y, tip.z);
    }
    pos.needsUpdate = true;
    geo.setDrawRange(0, 6 * (n - 1));
  };
}
export function handGear(parent: T.Object3D) {
  const pieces = weapons.map((w, id) => {
    const shell = new Kit(),
      energy = new Kit(),
      len = arsenal.length[id];
    const steel = 0x7697ad,
      dark = 0x15283d;
    shell.cyl(dark, 0, -0.224, 0, 0.098, 0.24, 0.79, 12);
    for (const y of [-0.132, -0.285, -0.334])
      shell.cyl(gold, 0, y, 0, 0.098, 0.018, 1, 12);
    energy.cyl(w.color, 0, -0.304, 0, 0.099, 0.016, 1, 12);
    const tips: T.Sprite[] = [];
    const barrel = new Kit(),
      coils = new Kit();
    const tip = (x: number, y: number, z: number) => {
      energy.cyl(w.color, x, y, z, 0.032, 0.036, 1, 10);
      const flare = glow(w.color, 0.24);
      flare.position.set(x, y - 0.026, z);
      tips.push(flare);
    };
    if (id === 1) {
      for (const side of [-1, 0, 1]) {
        const x = side * 0.18,
          y = -len + Math.abs(side) * 0.05;
        const a = new V(side * 0.04, -0.26, 0.05),
          b = new V(x, y, 0.05);
        barrel.beam(steel, a, b, 0.075, 0.62);
        coils.beam(
          w.color,
          a.clone().add(new V(0, 0, 0.039)),
          b.clone().add(new V(0, 0, 0.025)),
          0.022,
          0.74,
        );
        barrel.cyl(dark, x, y, 0.05, 0.045, 0.07, 0.8, 8);
        tip(x, y - 0.04, 0.05);
      }
    } else if (id === 3) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          x = 0.083 * Math.cos(a),
          z = 0.083 * Math.sin(a);
        barrel.cyl(steel, x, -0.45, z, 0.032, 0.27, 0.84, 8);
        coils.cyl(w.color, x, -0.47, z, 0.034, 0.065);
      }
      for (const y of [-0.39, -0.54])
        barrel.ring(gold, 0, y, 0, 0.12, 0.014, Math.PI / 2);
      coils.ring(w.color, 0, -0.59, 0, 0.089, 0.014, Math.PI / 2);
      tip(0, -len, 0);
    } else {
      const outer = id === 2 ? 0.091 : 0.065;
      barrel.cyl(steel, 0, -0.36, 0.04, outer, 0.18, 0.8, 8);
      coils.cyl(w.color, 0, -(len + 0.32) / 2, 0.04, 0.034, len - 0.32);
      for (const sign of [-1, 1]) {
        barrel.beam(
          dark,
          new V(sign * outer, -0.32, 0.04),
          new V(sign * 0.048, -len, 0.04),
          0.061,
          0.5,
        );
        barrel.box(gold, sign * outer, -0.37, 0.04, 0.036, 0.064, 0.082);
      }
      if (id === 2)
        for (const y of [-0.51, -0.61, -0.71])
          coils.ring(w.color, 0, y, 0.04, 0.102, 0.008, Math.PI / 2);
      tip(0, -len, 0.04);
    }
    const root = shell.mesh(),
      core = energy.mesh(false, false);
    const slide = barrel.mesh(),
      lit = coils.mesh(false, false);
    slide.add(lit, ...tips);
    root.add(core, slide);
    parent.add(root);
    return { root, core, tips, slide, lit };
  });
  let spin = 0,
    rate = 0;
  return (
    id: number,
    flash: number,
    edge: number,
    time: number,
    dt: number,
    kick: number,
    u: number,
    aiming: boolean,
    dead: boolean,
  ) => {
    rate = T.MathUtils.damp(
      rate,
      id === 3 && aiming && !dead ? arsenal.rotorSpeed : 0,
      10,
      dt,
    );
    spin = (spin + rate * dt) % (2 * Math.PI);
    pieces.forEach(({ root, core, tips, slide, lit }, i) => {
      root.visible = i === id && !dead;
      if (!root.visible) return;
      // The cuff stays fixed. Only the mechanism slides or rotates.
      slide.visible = edge < 0.99;
      slide.scale.set(1, 1, 1);
      slide.position.set(0, kick * arsenal.kick[i] * 0.37, 0);
      if (i === 1)
        slide.scale.x =
          0.78 + arsenal.fanSpread * (aiming ? 0.53 + kick : 0.04);
      if (i === 2) {
        lit.position.y = arsenal.lanceTravel * Math.sin(u * Math.PI) * (1 - u);
        slide.scale.y = 1 - 0.12 * kick;
      }
      if (i === 3) slide.rotation.y = spin;
      if (i === 0) lit.scale.y = 1 - 0.11 * kick;
      slide.position.y -= 0.28 * (1 - slide.scale.y);
      slide.scale.y *= 1 - edge;
      slide.position.y -= 0.28 * edge;
      slide.scale.x *= 1 - edge;
      slide.scale.z *= 1 - edge;
      core.material.color.setScalar(0.88 + 0.12 * Math.sin(time * 3) + flash);
      lit.material.color.setScalar(1 + flash);
      for (const tip of tips) {
        tip.material.opacity = (0.32 + 0.62 * flash) * (1 - edge);
        tip.scale.setScalar(0.12 + flash * (i === 2 ? 0.72 : 0.36));
      }
    });
  };
}
