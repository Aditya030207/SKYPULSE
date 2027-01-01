import { inScene } from "./scene.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const out = process.env.CHECKDIR;
const ids = process.env.IDS
  ? process.env.IDS.split(",").map(Number)
  : Array.from({ length: 9 }, (_, i) => i);
const fps = Number(process.env.FPS || 60);
assert.ok([30, 60, 120].includes(fps));
const street = !!process.env.STREETS;
const all = [];
if (out) fs.mkdirSync(out, { recursive: true });
await inScene(async (page) => {
  for (const id of ids) {
    const { runs, photos, count } = await page.evaluate(
      ({ id, capture, fps, street }) => {
        const { g, view, k, world, cfg } = window.probe,
          r = g.r,
          V = r.p.constructor,
          camera = view.camera,
          matrix = camera.matrixWorld.clone();
        g.travel(id, true);
        g.data.hero = id % 2;
        const d = g.district,
          X = d.x,
          Z = d.z,
          runs = [],
          photos = {};
        view.city.update(0, d.spire.p);
        view.city.clearSightline(d.gate.p, d.gate.p);
        // Derive planes from the actual convex WebGL primitives, independent of
        // the gameplay boxes. Transform test segments into each instance's space.
        const planes = new Map(),
          shapes = [];
        const p = new V(),
          q = new V(),
          normal = new V();
        function hull(geo) {
          if (planes.has(geo)) return planes.get(geo);
          const f = [],
            pos = geo.attributes.position,
            idx = geo.index;
          const vertex = (v, i) =>
            v.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
          for (let i = 0; i < (idx || pos).count; i += 3) {
            vertex(p, i);
            vertex(q, i + 1).sub(p);
            vertex(normal, i + 2)
              .sub(p)
              .cross(q)
              .normalize();
            if (!normal.lengthSq()) continue;
            if (normal.dot(p) < 0) normal.negate();
            const distance = normal.dot(p);
            if (
              !f.some(
                (t) =>
                  t[0].dot(normal) > 0.999999 &&
                  Math.abs(t[1] - distance) < 1e-6,
              )
            )
              f.push([normal.clone(), distance]);
          }
          planes.set(geo, f);
          return f;
        }
        for (const m of view.scene.children) {
          const geo = m.geometry;
          if (
            !m.visible ||
            !m.isInstancedMesh ||
            ![
              "BoxGeometry",
              "SphereGeometry",
              "CylinderGeometry",
              "DodecahedronGeometry",
              "IcosahedronGeometry",
            ].includes(geo.type)
          )
            continue;
          if (!geo.boundingBox) geo.computeBoundingBox();
          const bounds = geo.boundingBox.clone();
          m.updateWorldMatrix(true, false);
          for (let i = 0; i < m.count; i++) {
            m.getMatrixAt(i, matrix);
            matrix.premultiply(m.matrixWorld);
            const e = matrix.elements;
            if (
              Math.abs(e[12] - X) > 240 ||
              Math.abs(e[14] - Z) > 240 ||
              !matrix.determinant()
            )
              continue;
            bounds.copy(geo.boundingBox).applyMatrix4(matrix);
            if (bounds.max.y <= 0.05) continue;
            shapes.push({
              lo: bounds.min.clone(),
              hi: bounds.max.clone(),
              inv: matrix.clone().invert(),
              planes: hull(geo),
              name: geo.type.replace("Geometry", ""),
            });
          }
        }
        function crosses(o, a, b) {
          p.copy(a).applyMatrix4(o.inv);
          q.copy(b).applyMatrix4(o.inv);
          let lo = 0,
            hi = 1;
          for (const [n, h] of o.planes) {
            const f = p.dot(n) - h + 1e-5,
              t = q.dot(n) - h + 1e-5;
            if (f >= 0 && t >= 0) return false;
            if (f >= 0) lo = Math.max(lo, f / (f - t));
            if (t >= 0) hi = Math.min(hi, f / (f - t));
            if (lo >= hi) return false;
          }
          return true;
        }
        const num = (x) => +x.toFixed(3),
          loc = (v) => [num(v.x - X), num(v.y), num(v.z - Z)];
        const strand =
          view.scene.getObjectByName("Grapple cable").geometry.attributes
            .position;
        function test(
          label,
          start,
          yaw,
          speed,
          rise,
          duration,
          action = () => {},
          floor,
          enemy,
        ) {
          g.travel(id, true);
          g.fight.map.mobs = enemy ? [enemy] : [];
          if (enemy) {
            // Fight with normal vulnerability, outside the travel grace period.
            r.immune = 0;
            g.fight.comboTime = g.fight.combo = g.fight.lostSight = 0;
            enemy.hp = enemy.max;
            enemy.active = true;
            enemy.cool = 0.18;
            g.fight.focus = enemy;
          }
          r.p.copy(start);
          r.prev.copy(r.p);
          r.ground = floor;
          k.down.clear();
          k.hit.clear();
          k.yaw = r.facing = yaw;
          k.pitch = -0.15;
          view.snap = true;
          r.v.set(Math.sin(yaw) * speed, rise, -Math.cos(yaw) * speed);
          const stats = {
            label,
            fps,
            start: loc(start),
            contacts: {},
            hook: 0,
            wall: 0,
            mantle: 0,
            stuck: 0,
            ceil: 0,
            frames: 0,
            hidden: 0,
            off: 0,
          };
          let stall = 0;
          if (street) {
            stats.minNpc = 99;
            stats.nearby = 0;
            stats.crowd = 99;
            stats.peak = start.y;
            stats.npcProp = 0;
            stats.foeProp = 0;
            stats.damage = 0;
            stats.blades = 0;
          }
          const colliders = street
            ? g.map.decks.filter(
                (o) =>
                  o.p.y - o.thickness < 1.9 &&
                  o.p.y > 0 &&
                  Math.abs(o.p.x - X) < 100 &&
                  Math.abs(o.p.z - Z) < 115,
              )
            : [];

          const prev = new V(),
            a = new V(),
            b = new V(),
            hand = new V(),
            chest = new V(),
            foot = new V();
          const { draw, raster, visibility } = window.probe.pixels;
          const near = Array.from({ length: 4 }, () => new V());
          const offsets = Array.from(
            { length: 8 },
            (_, i) =>
              new V(
                0.26 * Math.sin((i * Math.PI) / 4),
                0,
                0.26 * Math.cos((i * Math.PI) / 4),
              ),
          );
          const sampleTick =
            label === "soffit"
              ? 80
              : label === "crown" || label === "pillar" || label === "arch"
                ? 52
                : 32;
          const intersects = (o, x, y, z, u, v, w) =>
            o.lo.x <= u &&
            o.hi.x >= x &&
            o.lo.z <= w &&
            o.hi.z >= z &&
            o.lo.y <= v &&
            o.hi.y >= y;
          const local = shapes.filter((o) =>
            intersects(
              o,
              start.x - 69,
              start.y - 64,
              start.z - 69,
              start.x + 69,
              start.y + 64,
              start.z + 69,
            ),
          );
          let samples = [];
          function check(key, A, B, t) {
            const minX = Math.min(A.x, B.x),
              minY = Math.min(A.y, B.y),
              minZ = Math.min(A.z, B.z),
              maxX = Math.max(A.x, B.x),
              maxY = Math.max(A.y, B.y),
              maxZ = Math.max(A.z, B.z);
            for (const o of samples) {
              if (
                !intersects(o, minX, minY, minZ, maxX, maxY, maxZ) ||
                !crosses(o, A, B)
              )
                continue;
              stats.contacts[key] ??= {
                count: 0,
                t,
                where: loc(A),
                end: loc(B),
                shape: o.name,
                lo: loc(o.lo),
                hi: loc(o.hi),
              };
              stats.contacts[key].count++;
              break;
            }
          }
          for (let t = 0; t < duration; t++) {
            k.down.clear();
            k.hit.clear();
            k.down.add("forward");
            k.down.add("sprint");
            action(t, stats);
            prev.copy(r.p);
            const health = enemy?.hp;
            g.tick(k, false);
            if (enemy && health > enemy.hp) {
              stats.damage += health - enemy.hp;
              if (g.fight.slash > 0) stats.blades++;
            }
            if (enemy && enemy.hp)
              for (const f of d.street.props) {
                if (
                  Math.abs(enemy.p.x - f.p.x) < f.w + 0.45 * enemy.radius &&
                  Math.abs(enemy.p.z - f.p.z) < f.d + 0.45 * enemy.radius &&
                  enemy.p.y + 0.47 * enemy.radius > f.p.y - f.thickness &&
                  enemy.p.y - 0.47 * enemy.radius < f.p.y
                ) {
                  stats.foeProp++;
                  stats.jump ??= [t, f.kind, loc(f.p), loc(enemy.p)];
                }
              }
            if (r.wall) stats.wall++;
            if (r.physics.ceiling) stats.ceil++;
            if (g.mantle.active) stats.mantle++;
            if (r.rope && g.shotProgress === 1) stats.hook++;
            if (street) {
              stats.peak = Math.max(stats.peak, num(r.p.y));
              for (const n of g.active) {
                if (Math.abs(n.p.y - r.p.y) < 1.77) {
                  const gap = num(Math.hypot(n.p.x - r.p.x, n.p.z - r.p.z));
                  if (gap < stats.minNpc) {
                    stats.minNpc = gap;
                    stats.close = [t, n.id, loc(n.p), loc(r.p)];
                  }
                  if (gap < 1.9) stats.nearby++;
                }
                if (t % 8 || n.p.y !== 0 || n.p.distanceToSquared(r.p) > 196)
                  continue;
                for (const f of colliders)
                  if (
                    Math.abs(n.p.x - f.p.x) < f.w + 0.25 &&
                    Math.abs(n.p.z - f.p.z) < f.d + 0.25
                  ) {
                    stats.npcProp++;
                    stats.block ??= [t, f.kind, n.id, loc(n.p), loc(f.p)];
                    break;
                  }
                for (const b of g.active)
                  if (n.id < b.id && b.p.y === 0)
                    stats.crowd = Math.min(stats.crowd, n.p.distanceTo(b.p));
              }
            }
            stall =
              (k.down.has("forward") ||
                k.down.has("left") ||
                k.down.has("right")) &&
              prev.distanceToSquared(r.p) < 1e-6
                ? stall + 1
                : 0;
            stats.stuck = Math.max(stats.stuck, stall);
            if (t % (120 / fps)) continue;
            stats.frames++;
            const save =
              t === sampleTick ||
              (capture && id === 4 && [12, 32, 52, 80].includes(t));
            view.film.draw = save ? raster : () => {};
            view.draw(k, 1 / fps, 0.5);
            const h = view.heroes[g.data.hero],
              j = h.joints;
            const { x, y, z } = h.scene.position;
            const limit = r.rope
              ? Math.max(9, r.chest.distanceTo(r.rope) + 2)
              : 10;
            samples = local.filter((o) =>
              intersects(
                o,
                x - limit,
                y - limit,
                z - limit,
                x + limit,
                y + limit,
                z + limit,
              ),
            );
            chest.copy(h.scene.position).y += 1.15;
            foot.copy(h.scene.position).y += 0.14;
            if (!h.scene.visible) stats.hidden++;
            a.copy(chest).project(camera);
            if (Math.abs(a.x) > 1 || Math.abs(a.y) > 1 || Math.abs(a.z) > 1)
              stats.off++;
            check("body", foot, chest, t);
            for (const offset of offsets) {
              a.copy(h.scene.position).add(offset);
              a.y += 0.35;
              b.copy(a);
              b.y += 0.96;
              check("torso", a, b, t);
            }
            for (const [i, corner] of near.entries()) {
              corner.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, -1).unproject(camera);
              check("near", camera.position, corner, t);
            }
            check(
              "head",
              j.hips.getWorldPosition(a),
              j.head.getWorldPosition(b),
              t,
            );
            check("lens", camera.position, camera.position, t);
            check("sight", chest, camera.position, t);
            for (const side of ["R", "L"]) {
              j["fore" + side].localToWorld(
                hand.set(0, -cfg.animation.palmReach, 0),
              );
              check(
                "arm",
                j["arm" + side].getWorldPosition(a),
                j["fore" + side].getWorldPosition(b),
                t,
              );
              check("wrist", b, hand, t);
              check(
                "knee",
                j["thigh" + side].getWorldPosition(a),
                j["shin" + side].getWorldPosition(b),
                t,
              );
              check("ankle", b, j["foot" + side].getWorldPosition(a), t);
            }
            if (r.rope) {
              for (let i = 2; i < strand.count; i += 5) {
                a.fromBufferAttribute(strand, i);
                if (i > 2) check("line", b, a, t);
                b.copy(a);
              }
            }
            if (capture && save)
              photos[label + "-" + t] = world.renderer.domElement
                .toDataURL("image/jpeg", 0.85)
                .split(",")[1];
            if (t === sampleTick) stats.pixels = visibility(h);
          }
          view.film.draw = draw;
          stats.end = loc(r.p);
          stats.ground = r.ground?.kind;
          if (enemy) {
            stats.enemy = enemy.hp;
            stats.hp = r.hp;
            stats.hits = enemy.hits;
          }
          runs.push(stats);
        }
        const h = d.terraces[1].p.y,
          at = (x, y, z) => new V(X + x, y, Z + z);
        const E = Math.PI / 2;
        const hold = (t, end = 60) => {
          if (t < end) k.down.add("grapple");
          if (!t) k.hit.add("grapple");
        };
        if (street) {
          const run = (name, x, z, angle, ticks = 120) =>
            test(name, at(x, 0, z), angle, 14, 0, ticks, undefined, d.ground);
          run("lamp", 7.42, 24, Math.PI, 106);
          run("crossbar", 1, 30, E, 198);
          run("basin", 10, 39, 0, 128);
          run("trunk", 7, 83, Math.PI, 86);
          run("market", -15.7, 38, Math.PI, 161);
          run("aisle", 18.55, 38, Math.PI, 94);
          run("corner", 8, 49, 0, 116);
          run("mast", 5, 25, E, 85);
          run("mastGap", 8.8, 34.61, E, 106);
          run("reverseGap", -8.8, 34.61, -E, 106);
          run("crowd", -29, 42.92, E, 255);
          run("vendors", -24, 44, E, 265);
          run("square", -6, 34, E, 126);
          run("traffic", 3.1, 55, Math.PI, 228);
          for (const [name, x, y, z] of [
            ["swingLamp", 2, 2, 30],
            ["swingTree", 2, 2.55, 32.6],
            ["swingStall", 3, 1.92, 46],
            ["swingRoof", 3, 4.1, 46],
            ["swingLane", -2, 1.9, 88],
          ]) {
            test(name, at(x, y, z), E, 42, 1, 64, (t) => hold(t, 49));
          }
          test("swingMarket", at(-1, 2.2, 51), 0.06, 39, 4, 80, (t) =>
            hold(t, 57),
          );
          test("swingAisle", at(-18.55, 1.2, 38), Math.PI, 38, 2, 42, (t) =>
            hold(t, 33),
          );
          const tree = d.street.trees.find((t) => t.park)?.trunk.p;
          if (tree)
            test(
              "park",
              tree
                .clone()
                .setY(0)
                .add(new V(-4, 0, 0)),
              E,
              14,
              0,
              75,
              undefined,
              d.ground,
            );
          const live = g.mobs[id];
          test(
            "duel",
            at(-4, 0, 31),
            0,
            11,
            0,
            392,
            (t) => {
              k.down.add("shoot");
              if (t > 70) {
                k.down.delete("forward");
                k.down.add(t < 215 ? "right" : "left");
              }
              if (t === 84) k.hit.add("dodge");
              if (t > 158 && t < 216) k.down.add("blade");
            },
            d.ground,
            live[5],
          );
          test(
            "patrol",
            at(6.5, 0, 90),
            0,
            8,
            0,
            376,
            (t) => {
              k.down.delete("forward");
              if (t < 265) k.down.add(t < 111 ? "left" : "right");
              if (t > 210 && t % 24 === 0 && !g.fight.focus) k.hit.add("track");
              k.down.add("shoot");
              if (t === 23) k.hit.add("dodge");
            },
            d.ground,
            live[6],
          );
          // Relocate just the patrol's home for this close-quarters fight.
          const hunter = live[6],
            home = hunter.start.clone();
          hunter.start.set(-15.7, home.y, 42);
          test(
            "skirmish",
            at(-23, 0, 43.6),
            E,
            9,
            0,
            286,
            (t) => {
              if (t > 36) k.down.delete("forward");
              if (t < 137) k.down.add("blade");
              else k.down.add("shoot");
              if (t > 72 && t < 138) k.down.add("right");
              if (t > 165 && t < 250) k.down.add("left");
              if (t > 142 && t % 24 === 0 && !g.fight.focus) k.hit.add("track");
            },
            d.ground,
            hunter,
          );
          hunter.start.set(6.4, home.y, 26);
          test(
            "lamplight",
            at(5.4, 0, 34),
            0,
            9,
            0,
            226,
            (t) => {
              if (t > 32) k.down.delete("forward");
              k.down.add("shoot");
              if (t > 58 && t < 130) k.down.add("right");
              if (t === 78) k.hit.add("dodge");
              if (t > 123) k.down.add("blade");
            },
            d.ground,
            hunter,
          );
          hunter.start.copy(home);
          run("stallBack", -30, 48, Math.PI / 2, 223);
          test(
            "vault",
            at(15.7, 0, 41),
            Math.PI,
            14,
            0,
            88,
            (t) => {
              if (t === 6 || t === 29) k.hit.add("jump");
            },
            d.ground,
          );
          return { runs, photos, count: shapes.length };
        }
        test("arch", at(0, 2, 14), 0, 32, 2, 135);
        test("pillar", at(5.76, 2, 14), 0, 27, 2, 125);
        test("carving", at(-11, 7, 1.44), E, 34, 5, 80);
        test("swing", at(-11, 10, 2.02), E, 53, -3, 48, (t) => hold(t));
        test("balcony", at(7, h - 4.3, 24), 0, 22, 2, 110);
        test("soffit", at(-9, h - 6.8, 24), 0, 41, 5, 95, (t) => {
          if (t > 60) k.yaw = Math.PI;
        });
        test("bracket", at(2, h - 1.5, 17.8), E + 0.04, 46, -3, 68, (t) =>
          hold(t, 56),
        );
        test("clock", at(0, d.spire.p.y * 0.63 - 8, 1.55), 0, 14, 4, 136);
        test("garden", at(4, h, 13), E, 14, 0, 65, undefined, d.terraces[1]);
        test("orchard", at(7, h, 15), 0, 14, 0, 152, undefined, d.terraces[1]);
        test("gate", at(1, 92, 155), E, 14, 0, 111, undefined, d.gate);
        const tower = d.houses.find(
          (o) => o.base.p.x === X + 22 && o.base.p.z === Z + 110,
        );
        const t = tower.base,
          y = t.p.y,
          high = tower.top.p.y;
        test("turret", at(30.1, y, 120.5), 0, 14, 0, 132, undefined, t);
        test(
          "diagonal",
          at(32.25, y, 120.35),
          -Math.PI / 4,
          15,
          0,
          168,
          undefined,
          t,
        );
        test("finial", at(30.1, y + 6.2, 126), 0, 41, 4, 80, (t) =>
          hold(t, 45),
        );
        test("coping", at(22, y - 4, 124), 0, 18, 3, 151);
        test("lantern", at(22, high - 4.8, 120), 0, 22, 3, 142);
        test("crown", at(22, high + 2, 124), 0, 33, 2, 152);
        test("cornice", at(13, high - 2, 118.95), E, 53, -2, 71, (t) =>
          hold(t, 50),
        );
        test("ridge", at(11, high - 1.5, 115.98), E, 43, 3, 75, (t) =>
          hold(t, 56),
        );
        const flat = d.houses.find(
          (o) =>
            o.style === 2 && o.base.p.y > 18 && Math.abs(o.base.p.x - X) > 65,
        ).base;
        const offset = (x, y, z) => flat.p.clone().add(new V(x, y, z));
        test(
          "ledge",
          offset(0, -flat.p.y * 0.52 - 2, flat.d + 3),
          0,
          19,
          3,
          102,
        );
        test(
          "chimney",
          offset(flat.w * cfg.parkour.chimneyX, 0, 2),
          0,
          14,
          0,
          159,
          undefined,
          flat,
        );
        test(
          "dormer",
          offset(flat.w - cfg.parkour.dormerInset, 0, flat.d - 0.75),
          0,
          14,
          0,
          105,
          undefined,
          flat,
        );
        test(
          "eaves",
          offset(-flat.w - 1, 2, flat.d + 0.55),
          E,
          54,
          -1,
          81,
          (t) => hold(t),
        );
        const villa = d.houses.find(
          (o) => o.style === 4 && Math.abs(o.base.p.x - X) > 58,
        ).base;
        test("parapet", villa.p.clone(), E, 14, 0, 142, undefined, villa);
        test(
          "planter",
          villa.p
            .clone()
            .add(
              new V(
                0,
                0,
                cfg.parkour.galleryWidth +
                  cfg.parkour.roofClearance +
                  cfg.parkour.planterWidth,
              ),
            ),
          E,
          14,
          0,
          142,
          undefined,
          villa,
        );
        return { runs, photos, count: shapes.length };
      },
      { id, capture: !!out, fps, street },
    );
    all.push(...runs.map((r) => ({ id, ...r })));
    if (out) {
      for (const [name, bytes] of Object.entries(photos))
        fs.writeFileSync(
          out + "/" + id + "-" + name + ".jpg",
          Buffer.from(bytes, "base64"),
        );
      fs.writeFileSync(out + "/runs.json", JSON.stringify(all, null, 2));
    }
    console.log(
      id,
      count,
      "minimum visible pixels",
      Math.min(...runs.map((r) => r.pixels)),
      "issues",
      runs
        .filter(
          (r) =>
            Object.keys(r.contacts).length ||
            r.stuck > 10 ||
            r.hidden ||
            r.off ||
            r.pixels <= 100,
        )
        .map((r) => r.label),
    );
  }
});
assert.equal(all.length, ids.length * (street ? 28 : 25));
for (const r of all) {
  const info = JSON.stringify(r);
  assert.ok(!r.off && !r.hidden && r.pixels > 100, info);
  assert.ok(r.stuck < 12 && !Object.keys(r.contacts).length, info);
  if (street) {
    assert.ok(
      !r.npcProp && !r.foeProp && r.crowd >= 0.68 && r.minNpc >= 0.77,
      info,
    );
    if (r.enemy != null) assert.ok(r.damage > 0, info);
    else
      assert.ok(
        Math.hypot(r.end[0] - r.start[0], r.end[2] - r.start[2]) > 5,
        info,
      );
    if (r.label === "mastGap" || r.label === "reverseGap")
      assert.ok(Math.abs(r.end[0]) > 19, info);
    if (r.label === "skirmish") assert.ok(r.blades > 0, info);
    if (r.label === "patrol") assert.equal(r.enemy, 0, info);
    if (
      ["swingLamp", "swingMarket", "swingRoof", "swingAisle"].includes(r.label)
    )
      assert.ok(r.hook > 0, info);
    if (["market", "crowd", "vendors", "square"].includes(r.label))
      assert.ok(r.nearby > 0, info);
    if (!r.label.startsWith("swing") && r.enemy == null)
      assert.equal(r.wall, 0, info);
  }
  if (["arch", "clock", "ledge", "pillar", "diagonal"].includes(r.label))
    assert.ok(r.wall && r.end[1] > r.start[1] + 3, info);
  if (["swing", "bracket", "eaves"].includes(r.label))
    assert.ok(r.hook > 0, info);
  if (
    [
      "lantern",
      "crown",
      "balcony",
      "gate",
      "chimney",
      "coping",
      "orchard",
      "planter",
    ].includes(r.label)
  )
    assert.ok(r.mantle > 0, info);
  if (r.label === "balcony" || r.label === "garden")
    assert.equal(r.ground, "terrace", info);
  if (r.label === "parapet") assert.equal(r.wall, 0, info);
}
