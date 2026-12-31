import * as T from "three";
import { Kit, dispose, cyan, gold, navy, glow } from "../art/mesh";
import { isle } from "../art/terrain";
import { leviathan } from "../art/leviathan";
import { bracket, terminal } from "../art/machines";
import { patrol } from "../art/port";
import { V } from "../game/movement";
import type { Game } from "../game/game";
import type { Journey } from "./journey";
import type { World } from "../art/world";
import { routes, recordKey } from "../game/routes";
import { REALISM_CONFIG as cfg } from "../realism";

export function aerial(g: Journey, world: World, scene: T.Scene) {
  const paths = g.paths.map((map, index) => {
    const root = new T.Group(),
      k = new Kit(),
      offset = map.decks[0].p;
    const hue = [0x658850, 0xb9542d, 0x504670, 0xf0dab8][routes[index].region];
    for (const b of map.decks) {
      const { x, y, z } = b.p.clone().sub(offset);
      k.box(hue, x, y - 0.51, z, b.w * 2, 1, b.d * 2);
      k.box(navy, x, y - 1.37, z, b.w * 1.92, 0.8, b.d * 1.92);
      k.cyl(gold, x, y - 1.94, z, b.w * 0.7, 0.34);
      k.cyl(navy, x, y - 3, z, b.w * 0.32, 2, 0.99);
      k.cyl(cyan, x, y - 4, z, b.w * 0.27, 0.21);
    }
    for (const wall of map.walls) {
      const p = wall.getCenter(new V()).sub(offset),
        size = wall.getSize(new V());
      k.box(hue, p.x, p.y, p.z, size.x, size.y, size.z);
    }
    root.add(k.mesh());
    root.position.copy(offset);
    scene.add(root);
    return root;
  });
  function landscape(index: number) {
    const detail = new T.Group(),
      map = g.paths[index];
    const updates: ((time: number, eye: V) => void)[] = [];
    map.decks.forEach((b, i) => {
      if (b.kind === "ship") {
        const ship = patrol({ map });
        detail.add(ship.hull);
        updates.push((t) => {
          ship.hull.position.copy(b.p);
          ship.update(t);
        });
        return;
      }
      const { group, banks } = isle(
        b,
        i,
        map.region,
        map.last,
        Math.min(1, world.settings.quality),
        recordKey(routes[index]),
      );
      detail.add(group);
      updates.push((_, eye) => {
        group.position.copy(b.p);
        for (const { side, material } of banks)
          material.visible =
            Math.abs(eye.x - b.p.x - side * (b.w + 0.5)) > 3 ||
            Math.abs(eye.z - b.p.z) > b.d + 3;
      });
    });

    scene.add(detail);
    return { detail, updates };
  }
  const nearby = new Map<number, ReturnType<typeof landscape>>();
  const detail = new T.Group();
  scene.add(detail);
  let last: Game | undefined;
  const updates: ((time: number, eye: V) => void)[] = [];
  function populate(game: Game) {
    const map = game.map;
    if (game.s.region === 3 && !game.s.slot) {
      const boss = leviathan(game);
      detail.add(boss.root);
      updates.push(boss.update);
    }
    const terminalMesh = terminal();
    detail.add(terminalMesh);
    updates.push(() => {
      terminalMesh.position.copy(game.goal);
      terminalMesh.visible = game.objective[2];
    });
    for (const a of [...map.anchors, ...map.shipAnchors]) {
      const ring = bracket();
      detail.add(ring);
      updates.push(() => ring.position.copy(a));
    }
    map.gems.forEach((point, i) => {
      const gem = new T.Mesh(
        new T.OctahedronGeometry(0.48),
        new T.MeshBasicMaterial({ color: gold }),
      );
      gem.add(glow(gold, 1.5));
      detail.add(gem);
      updates.push((t) => {
        gem.visible = !game.s.loot.includes(game.key + "-" + i);
        gem.position.copy(point);
        gem.rotation.y = t * 2;
      });
    });
    for (const mob of map.mobs) {
      const actor = world.models.enemy(mob);
      detail.add(actor.obj);
      updates.push((time, eye) => {
        actor.obj.visible =
          mob.active && (mob.hp > 0 || mob.falling > 0) && game.trial < 0;
        if (actor.obj.visible)
          actor.animate(time, g.r.chest, eye, world.settings.reduced);
      });
    }
  }
  return (eye: V) => {
    const game = g.route;
    if (game !== last) {
      if (last) {
        dispose(detail);
        detail.clear();
        updates.length = 0;
      }
      if (game) populate(game);
      last = game;
    }
    paths.forEach((root, i) => {
      const map = g.paths[i],
        p = root.position,
        c = cfg.skyways;
      const distance = Math.hypot(
        eye.x - p.x,
        eye.y - p.y,
        Math.max(0, eye.z - p.z, map.decks[map.last].p.z - eye.z),
      );
      let land = nearby.get(i);
      if (
        i === game?.index ||
        distance < (land ? c.exitDetail : c.enterDetail)
      ) {
        if (!land) {
          land = landscape(i);
          nearby.set(i, land);
        }
        for (const update of land.updates) update(g.r.time, eye);
        root.visible = false;
      } else {
        if (land) {
          scene.remove(land.detail);
          dispose(land.detail);
          nearby.delete(i);
        }
        root.visible = distance < c.drawDistance;
      }
    });
    for (const update of updates) update(g.r.time, eye);
  };
}
