import { machineFall } from "./fall";
import { REALISM_CONFIG as cfg, on } from "../realism";
import { strikes } from "../art/strikes";
import { warning } from "../art/warnings";
import { bestiary } from "./beasts";
import { Enemy } from "../game/levels";
import * as T from "three";
import type { World } from "../art/world";
import { glow, Kit, cyan, gold, navy } from "../art/mesh";
import { V } from "../game/movement";
import type { Journey } from "./journey";
import { weapons } from "./loadout";
export function combatView(g: Journey, world: World, scene: T.Scene) {
  // Reuse one pool as each district has the same six guardian roles.
  const actors = g.mobs[0].slice(0, 6).map((original, i) => {
    const model = new Enemy(original.id, original.kind, original.base, 0, 0, 0);
    const actor = world.models.enemy(model);
    scene.add(actor.obj);
    return { model, actor, i, fall: machineFall(actor.obj) };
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
  const blasts = strikes(g.fight);
  scene.add(blasts.root);
  const strike = new T.Mesh(
    new T.RingGeometry(2.1, 2.35, 36, 1, 0, 2.34),
    new T.MeshBasicMaterial({
      color: 0xffcc6e,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(strike);
  return (preview: boolean, lens: V) => {
    animals(world.settings.reduced ? 0 : g.cityTime, lens);
    const { fight, r } = g,
      p = g.data.profile;
    const alerts = preview
      ? []
      : fight.enemies.filter((m) => m.phase === "alert");
    cues.forEach((cue, i) => cue.update(alerts[i]));
    for (const { model, actor, i, fall } of actors) {
      const enemy = fight.map.mobs[i];
      actor.obj.visible =
        !preview &&
        (enemy.hp > 0 || enemy.falling > 0) &&
        enemy.p.distanceTo(r.p) < 135;
      if (!actor.obj.visible) continue;
      // Render instances hold a proxy. Never write actor data into another district.
      Object.assign(model, enemy);
      actor.animate(r.time, r.chest, lens);
      if (fall) {
        const duration = enemy.kind === "Guardian" ? 1.18 : 0.64;
        const age = r.time - enemy.bladeAt;
        const active =
          on(14) &&
          on(15) &&
          !world.settings.reduced &&
          !enemy.hp &&
          age >= 0 &&
          age <= duration;
        fall(
          active
            ? (Math.max(0, age - cfg.animation.impactDelay) * 1.18) / duration
            : -1,
          enemy.base.p.y,
          enemy.radius * 0.62,
        );
      }
    }
    for (const [i, { mesh, fire }] of shots.entries()) {
      const b = fight.bolts[i];
      mesh.visible = !!b;
      if (!b) continue;
      const col = b.bad ? 0xff4520 : weapons[p.weapon].color;
      mesh.material.color.set(col);
      fire.material.color.set(col);
      mesh.position.copy(b.p);
      mesh.quaternion.setFromUnitVectors(axis, b.v.clone().normalize());
      const d = b.bad ? 0.86 : p.weapon === 2 ? 1.9 : 1;
      mesh.scale.set(d, b.bad ? 1.55 : p.weapon === 2 ? 5 : 2, d);
    }
    blasts.update();
    strike.visible = fight.slash > 0;
    if (strike.visible) {
      const u = fight.slash / (fight.combo === 2 ? 0.44 : 0.29);
      strike.position.copy(r.chest);
      strike.rotation.set(-1.48, -0.22, -r.facing + 0.36 + u * 0.72, "ZXY");
      strike.material.opacity = Math.sin(u * Math.PI) * 0.89;
      strike.scale.setScalar(1 + p.stats[0] * 0.085);
    }
  };
}
export function handGear(parent: T.Object3D) {
  const pieces = weapons.map((w, id) => {
    const kit = new Kit();
    kit.cyl(navy, 0, -0.23, 0, 0.091, 0.23, 0.78, 10);
    for (const side of [-1, 1]) {
      const span = id === 1 ? 0.18 : id === 2 ? 0.038 : 0.094;
      kit.beam(
        gold,
        new V(0.065 * side, -0.22, 0.02),
        new V(side * span, -0.38, 0.03),
        0.035,
        0.73,
      );
      kit.beam(
        w.color,
        new V(side * span, -0.38, 0.03),
        new V(side * span * 0.64, id === 2 ? -0.86 : -0.48, 0.023),
        0.024,
        0.24,
      );
    }
    if (id === 3) kit.ring(w.color, 0, -0.39, 0.025, 0.152, 0.015, 1.57);
    const mesh = kit.mesh(),
      star = glow(w.color, 0.34);
    star.position.y = -0.38;
    mesh.add(star);
    parent.add(mesh);
    return mesh;
  });
  return (id: number, firing: boolean) =>
    pieces.forEach((o, i) => {
      o.visible = i === id && (id !== 0 || firing);
    });
}
