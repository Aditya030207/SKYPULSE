import assert from "node:assert/strict";
import { inScene } from "./scene.mjs";
import fs from "node:fs";
const out = process.env.CHECKDIR;
if (out) fs.mkdirSync(out, { recursive: true });
const all = [];
await inScene(async (page) => {
  for (let id = 0; id < 9; id++) {
    const { runs, photos } = await page.evaluate(
      ({ id, capture }) => {
        const { g, k, view, world } = window.probe,
          r = g.r,
          V = r.p.constructor;
        g.travel(id, true);
        const d = g.district,
          photos = {},
          runs = [];
        g.data.hero = id % 2;
        const buildings = g.map.decks.filter(
          (b) => Math.abs(b.p.x - d.x) < 250 && Math.abs(b.p.z - d.z) < 250,
        );
        const tower = d.houses.find(
          (h) => h.base.p.x === d.x + 22 && h.base.p.z === d.z + 110,
        ).base;
        function run(label, start, yaw, duration, move, floor = d.ground) {
          g.travel(id, true);
          g.fight.map.mobs = [];
          r.ground = floor ?? undefined;
          r.p.copy(start);
          r.prev.copy(start);
          k.yaw = r.facing = yaw;
          k.pitch = -0.08;
          k.down.clear();
          k.hit.clear();
          view.snap = true;
          const stats = {
            label,
            wall: 0,
            grab: 0,
            hook: 0,
            stuck: 0,
            depth: 0,
            wire: 0,
            head: 0,
          };
          let stall = 0,
            active = false,
            prev = r.p.clone(),
            was = false;
          const local = (p) =>
            [p.x - d.x, p.y, p.z - d.z].map((x) => +x.toFixed(2));
          for (let t = 0; t < duration; t++) {
            k.hit.clear();
            k.down.clear();
            k.down.add("forward");
            k.down.add("sprint");
            if (move(t, stats) === false) break;
            g.tick(k, false);
            if (r.wall) stats.wall++;
            if (g.mantle.active && !was) stats.grab++;
            was = g.mantle.active;
            const latched = r.rope && g.shotProgress === 1;
            if (latched && !active) stats.hook++;
            active = latched;
            if (
              latched &&
              r.physics.clearance(r.chest, r.rope) <
                r.chest.distanceTo(r.rope) -
                  window.probe.cfg.rope.obstructionMargin
            )
              stats.wire++;
            if (k.down.has("forward") && prev.distanceToSquared(r.p) < 1e-6)
              stall++;
            else stall = 0;
            if (stall > stats.stuck) {
              stats.stuck = stall;
              stats.where = local(r.p);
            }
            prev.copy(r.p);
            function intrusion(p, low, high, rad) {
              let depth = 0;
              for (const b of buildings) {
                const dx = Math.max(0, Math.abs(p.x - b.p.x) - b.w),
                  dz = Math.max(0, Math.abs(p.z - b.p.z) - b.d);
                if (dx > rad || dz > rad) continue;
                const dy = Math.max(
                  0,
                  p.y + low - b.p.y,
                  b.p.y - b.thickness - p.y - high,
                );
                depth = Math.max(depth, rad - Math.hypot(dx, dy, dz));
              }
              return depth;
            }
            stats.depth = Math.max(
              stats.depth,
              intrusion(r.p, 0.35, 1.31, 0.35),
            );
            if (
              t % 18 === 0 ||
              t === duration - 1 ||
              (g.mantle.active && t % 11 === 0)
            ) {
              view.draw(k, 1 / 20, 1);
              const head = view.heroes[
                g.data.hero
              ].joints.head.getWorldPosition(new V());
              const clip = intrusion(head, 0, 0, 0.13);
              stats.head = Math.max(stats.head, clip);
              const shot =
                clip > 0.04
                  ? "head"
                  : g.mantle.active
                    ? "mantle"
                    : r.wall
                      ? "wall"
                      : latched
                        ? "swing"
                        : null;
              if (label === "gate" && t === duration - 1 && capture)
                photos.seal = world.renderer.domElement
                  .toDataURL("image/jpeg", 0.88)
                  .split(",")[1];
              if (label === "parkour" && t === duration - 1 && capture)
                photos.jump = world.renderer.domElement
                  .toDataURL("image/jpeg", 0.88)
                  .split(",")[1];
              if (capture && shot && !photos[shot])
                photos[shot] = world.renderer.domElement
                  .toDataURL("image/jpeg", 0.88)
                  .split(",")[1];
            }
          }
          stats.end = local(r.p);
          stats.ground = r.ground?.kind;
          runs.push(stats);
        }
        const east = Math.PI / 2;
        run(
          "gate",
          d.gate.p.clone().add(new V(0, 0, -5.5)),
          0,
          669,
          (t) => {
            if (t < 450) k.down.delete("sprint");
            if (t < 111 || (t >= 219 && t < 382)) k.down.add("grapple");
            if (t === 0 || t === 219) k.hit.add("grapple");
          },
          d.gate,
        );
        run("dash", new V(d.x + 7, 0, d.z + 110), east, 130, (t) => {
          if (t === 6) k.hit.add("dodge");
          if (t > 60) k.yaw = -east;
        });
        run(
          "underpass",
          new V(d.x + 8, d.spire.p.y * 0.39 - 10, d.z + 1.38),
          0,
          280,
          (t) => {
            if (t > 167) k.yaw = Math.PI;
          },
          null,
        );
        run("street", new V(d.x, 0, d.z + 121), east, 720, (t, s) => {
          if (s.grab && r.ground) return false;
        });
        run("kick", new V(d.x + 8, 0, d.z + 110), east, 114, (t, s) => {
          if (s.wall === 38) k.hit.add("jump");
          if (s.wall >= 38) k.yaw = -east;
        });
        run("round", new V(d.x + 10.61, 0, d.z + 115), Math.PI, 145, (t) => {
          if (r.p.z > d.z + 122) k.yaw = east;
        });
        for (const style of [0, 1, 2, 3, 4]) {
          const b = d.houses.find(
            (h) => h.style === style && Math.abs(h.base.p.x - d.x) > 65,
          )?.base;
          if (!b) continue;
          const q = b.p.clone();
          q.z += b.d + 1.8;
          q.x += b.w - (style % 2 ? 0.12 : 2);
          q.y -= 5;
          run(
            "roof" + style,
            q,
            0,
            176,
            (t, s) => {
              if (s.grab && r.ground) return false;
            },
            null,
          );
        }
        for (const [i, dx] of [-0.14, 0, 0.14].entries()) {
          run(
            "diagonal" + i,
            new V(d.x + 9 + dx, 59, d.z + 123),
            Math.PI / 4,
            190,
            (t, s) => {
              if (s.grab && r.ground) return false;
            },
            null,
          );
        }
        const fl = d.houses.find(
          (h) => h.style === 2 && Math.abs(h.base.p.x - d.x) > 60,
        ).base;
        run(
          "chimney",
          fl.p
            .clone()
            .add(new V(fl.w * window.probe.cfg.parkour.chimneyX, 0, 0)),
          0,
          128,
          (t, s) => {
            if (r.ground?.kind === "chimney") return false;
          },
          fl,
        );
        const bridge = g.map.skyways.find(
          (b) => Math.abs(b.p.x - d.x) < 230 && Math.abs(b.p.z - d.z) < 230,
        );
        if (bridge) {
          const left = d.houses.find(
            (h) =>
              Math.abs(h.base.p.x + h.base.w - bridge.p.x + bridge.w) < 0.01 &&
              h.base.p.z === bridge.p.z,
          ).base;
          const dir = left.p.y === bridge.p.y ? -1 : 1;
          run(
            "bridge",
            bridge.p.clone().add(new V(-dir * (bridge.w - 1), 0, 0)),
            east * dir,
            Math.ceil(((2 * bridge.w + 2) * 120) / 14) + 8,
            () => {},
            bridge,
          );
        }
        run(
          "parkour",
          tower.p.clone().add(new V(-8, 0, 0)),
          -east,
          460,
          (t) => {
            if (t === 57 || t === 126) k.hit.add("jump");
            if (t > 126) k.down.add("jump");
          },
          tower,
        );
        for (const [i, angle] of [0, 0.42, -0.37].entries()) {
          run("swing" + i, new V(d.x, 0, d.z + 128), angle, 510, (t) => {
            if (t % 145 < 116) k.down.add("grapple");
            if (t % 145 === 0) k.hit.add("grapple");
            if (t > 216) k.yaw = angle - 0.35;
          });
        }
        return { runs, photos };
      },
      { id, capture: !!out },
    );
    for (const [type, data] of Object.entries(photos))
      fs.writeFileSync(
        out + "/" + id + "-" + type + ".jpg",
        Buffer.from(data, "base64"),
      );
    all.push(...runs.map((r) => ({ id, ...r })));
    console.log(
      id,
      runs.length,
      runs
        .filter(
          (r) =>
            r.depth > 0.02 ||
            r.stuck > 18 ||
            r.head > 0.04 ||
            r.wire ||
            (r.label.startsWith("roof") && !r.grab),
        )
        .map((r) => r.label),
    );
    if (out) fs.writeFileSync(out + "/runs.json", JSON.stringify(all));
  }
});
assert.equal(all.length, 180);
for (const r of all) {
  const where = JSON.stringify(r);
  assert.ok(
    r.depth < 0.005 && r.stuck < 20 && r.head < 0.04 && r.wire === 0,
    where,
  );
  if (r.label === "gate" || r.label.startsWith("swing"))
    assert.ok(r.hook >= 2, where);
  if (
    r.label.startsWith("roof") ||
    r.label.startsWith("diagonal") ||
    r.label === "bridge"
  )
    assert.equal(r.ground, "roof", where);
  if (r.label === "chimney") assert.equal(r.ground, "chimney", where);
  if (r.label === "parkour") assert.ok(r.grab >= 1 && r.end[0] < -18, where);
  if (r.label === "kick") assert.ok(r.wall > 0 && r.end[0] < 8, where);
  if (r.label === "underpass") assert.equal(r.ground, "island", where);
}
