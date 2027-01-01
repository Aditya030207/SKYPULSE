import assert from "node:assert/strict";
import fs from "node:fs";
import { inScene } from "./scene.mjs";
const out = process.env.CHECKDIR;
if (out) fs.mkdirSync(out, { recursive: true });
const all = [];
const fps = Number(process.env.FPS || 60);
assert.ok([30, 60, 120].includes(fps));
const ids = process.env.IDS
  ? process.env.IDS.split(",").map(Number)
  : Array.from({ length: 9 }, (_, i) => i);
await inScene(async (page) => {
  for (const id of ids) {
    const { runs, photos } = await page.evaluate(
      ({ id, capture, fps }) => {
        const { g, view, k, world, settings, cfg } = window.probe,
          r = g.r,
          V = r.p.constructor,
          c = view.camera;
        g.travel(id, true);
        g.data.hero = id % 2;
        const d = g.district,
          photos = {},
          runs = [];
        const b = g.map.skyways
          .filter(
            (b) => Math.abs(b.p.x - d.x) < 230 && Math.abs(b.p.z - d.z) < 230,
          )
          .sort((a, b) => a.w - b.w)[0];
        const left = d.houses.find(
          (h) =>
            Math.abs(h.base.p.x + h.base.w - b.p.x + b.w) < 0.01 &&
            h.base.p.z === b.p.z,
        ).base;
        let centre, low, lanes;
        function at(deck) {
          centre = deck.p;
          low = centre.y - deck.thickness;
          lanes = g.map.decks.filter(
            (o) =>
              Math.abs(o.p.x - centre.x) < o.w + 66 &&
              Math.abs(o.p.z - centre.z) < o.d + 66,
          );
        }
        at(b);
        const near = [new V(), new V(), new V(), new V()],
          chest = new V(),
          last = new V(),
          head = new V();
        const local = (v) =>
          v
            .clone()
            .sub(centre)
            .toArray()
            .map((x) => +x.toFixed(2));
        const shot = () =>
          world.renderer.domElement.toDataURL("image/jpeg", 0.89).split(",")[1];
        const draw = view.film.draw;
        // Compare actual pixels. Visibility flags and terrain probes alone
        // cannot detect occlusion by decorative meshes.
        let rendered;
        const raster = (...args) => {
          rendered = args;
          draw.apply(view.film, args);
        };
        function visibility(hero) {
          const gl = world.renderer.getContext(),
            size = 80;
          const pos = hero.joints.hips.getWorldPosition(new V()).project(c);
          const read = () => {
            const pixels = new Uint8Array(size * size * 4);
            gl.readPixels(
              Math.floor(((pos.x + 1) * gl.drawingBufferWidth) / 2 - size / 2),
              Math.floor(((pos.y + 1) * gl.drawingBufferHeight) / 2 - size / 2),
              size,
              size,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              pixels,
            );
            return pixels;
          };
          const before = read();
          hero.scene.visible = false;
          draw.apply(view.film, rendered);
          const after = read();
          hero.scene.visible = true;
          let changed = 0;
          for (let i = 0; i < before.length; i += 4)
            if (
              Math.abs(before[i] - after[i]) +
                Math.abs(before[i + 1] - after[i + 1]) +
                Math.abs(before[i + 2] - after[i + 2]) >
              65
            )
              changed++;
          return changed;
        }
        // Only seed the approach. Every contact, shot, release, kick and exit
        // from here is produced by the normal fixed-step controller and Jolt.
        function test(
          label,
          x,
          y,
          z,
          speed,
          vy,
          yaw,
          pitch,
          duration,
          control,
        ) {
          g.travel(id, true);
          g.fight.map.mobs = [];
          r.ground = undefined;
          r.p.set(centre.x + x, low - y, centre.z + z);
          r.prev.copy(r.p);
          r.v.set(Math.sin(yaw) * speed, vy, -Math.cos(yaw) * speed);
          r.facing = k.yaw = yaw;
          k.pitch = pitch;
          k.down.clear();
          k.hit.clear();
          view.snap = true;
          settings.reduced = label === "span";
          settings.fov = label === "yaw" || label === "pier-edge" ? 94 : 63;
          settings.offset = label === "reverse" ? 1 : 0.65;
          const stats = {
            label,
            centre: centre.toArray(),
            fps,
            speed,
            hook: 0,
            attached: 0,
            wire: 0,
            depth: 0,
            head: 0,
            near: 0,
            blocked: 0,
            hidden: 0,
            stuck: 0,
            wall: 0,
            ceiling: 0,
            pop: 0,
            frames: 0,
            visual: 0,
            off: 0,
          };
          const collision = (p, lo, hi, rad) => {
            let max = 0;
            for (const o of lanes) {
              const dx = Math.abs(p.x - o.p.x) - o.w,
                dz = Math.abs(p.z - o.p.z) - o.d;
              if (dx > rad || dz > rad) continue;
              const dy = Math.max(
                p.y + lo - o.p.y,
                o.p.y - (o.thickness ?? 4) - p.y - hi,
              );
              const dist =
                Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz)) +
                Math.min(0, Math.max(dx, dy, dz));
              max = Math.max(max, rad - dist);
            }
            return max;
          };
          let stall = 0,
            was = false,
            prevDistance;

          const strand =
            view.scene.getObjectByName("Grapple cable").geometry.attributes
              .position;
          const samples = strand.count / 5;
          const pt = new V(),
            prev = new V();
          const hook = () => {
            if (!k.down.has("grapple")) k.hit.add("grapple");
            k.down.add("grapple");
          };
          for (let t = 0; t < duration; t++) {
            k.hit.clear();
            k.down.add("forward");
            k.down.add("sprint");
            control(t, hook);
            last.copy(r.p);
            g.tick(k, settings.reduced);
            if (r.wall) stats.wall++;
            if (r.physics.ceiling) stats.ceiling++;
            const swing = !!r.rope && g.shotProgress === 1;
            if (swing) {
              if (!was) stats.hook++;
              stats.attached++;
              if (
                r.physics.clearance(r.chest, r.rope) <
                r.chest.distanceTo(r.rope) - cfg.rope.obstructionMargin
              )
                stats.wire++;
            }
            was = swing;
            stall = r.p.distanceToSquared(last) < 1e-6 ? stall + 1 : 0;
            stats.stuck = Math.max(stats.stuck, stall);
            stats.depth = Math.max(
              stats.depth,
              collision(r.p, 0.35, 1.31, 0.35),
            );
            if (t % (120 / fps)) continue;
            const save =
              t === 40 ||
              (capture && id === 4 && (t === 24 || t === 52 || t === 68));
            // Exercise animation, interpolation and the camera. Rasterize representative frames.
            view.film.draw = save ? raster : () => {};
            view.draw(k, 1 / fps, 0.5);
            stats.frames++;
            const h = view.heroes[g.data.hero];
            chest.copy(h.scene.position);
            chest.y += 1.15;
            const distance = c.position.distanceTo(chest);
            if (prevDistance !== undefined)
              stats.pop = Math.max(stats.pop, prevDistance - distance);
            prevDistance = distance;
            const projection = pt.copy(chest).project(c);
            if (
              Math.abs(projection.x) > 1 ||
              Math.abs(projection.y) > 1 ||
              projection.z > 1 ||
              projection.z < -1
            )
              stats.off++;
            if (r.rope) {
              for (let i = 0; i < samples; i++) {
                pt.fromBufferAttribute(strand, i * 5 + 2);
                if (
                  i &&
                  r.physics.clearance(prev, pt) <
                    prev.distanceTo(pt) -
                      (i === samples - 1 ? cfg.rope.obstructionMargin : 0.001)
                ) {
                  stats.visual++;
                  break;
                }
                prev.copy(pt);
              }
            }

            if (!h.scene.visible) stats.hidden++;
            if (r.physics.clearance(chest, c.position) < distance - 0.001)
              stats.blocked++;
            h.joints.head.getWorldPosition(head);
            stats.head = Math.max(stats.head, collision(head, 0, 0, 0.13));
            stats.limbs ??= {};
            for (const j of [
              "foreL",
              "foreR",
              "footL",
              "footR",
              "hips",
              "chest",
              "shinL",
              "shinR",
              "armL",
              "armR",
              "elbowL",
              "elbowR",
            ]) {
              h.joints[j.replace("elbow", "fore")].localToWorld(
                pt.set(
                  0,
                  j.startsWith("fore") ? -cfg.animation.palmReach : 0,
                  0,
                ),
              );
              const depth = collision(pt, 0, 0, 0);
              if (depth > (stats.limbs[j] || 0)) stats.limbs[j] = depth;
            }
            for (const [i, pt] of near.entries())
              pt.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, -1).unproject(c);
            const n = Math.max(
              collision(c.position, 0, 0, 0),
              ...near.map((p) => collision(p, 0, 0, 0)),
            );
            if (n > stats.near) {
              stats.near = n;
              stats.at = [t, local(c.position), local(chest)];
            }
            if (save && capture) photos[label + "-" + t] = shot();
            if (t === 40) stats.pixels = visibility(h);
          }
          view.film.draw = draw;
          stats.end = local(r.p);
          stats.final = r.speed;
          runs.push(stats);
        }
        test("skim", 0, 2.38, 22, 69, 5.35, 0, -0.65, 84, () => {});
        test(
          "reverse",
          -b.w + 0.4,
          2.63,
          -21,
          63,
          7,
          Math.PI,
          -0.44,
          84,
          () => {},
        );
        test("side", b.w - 0.38, 4.55, 22, 67, 13, 0, -0.34, 84, () => {});
        test("alley", 0, 17, 22, 70, -12, 0, 0.18, 88, (t, hook) => {
          if (t < 70) hook();
          else k.down.delete("grapple");
        });
        test(
          "thread",
          b.w - 1.5,
          11,
          -21,
          58,
          -7,
          Math.PI + 0.06,
          0.2,
          88,
          (t, hook) => hook(),
        );
        test("angle", -b.w + 2.8, 8, 22, 61, 2, 0.25, -0.22, 89, (t, hook) => {
          if (t < 53) hook();
          else k.down.delete("grapple");
        });
        test("corner", -b.w + 0.39, 8, 11, 57, -5, 0, 0.11, 92, (t, hook) => {
          k.yaw = -Math.min(1.55, Math.max(0, t - 40) * 0.053);
          hook();
        });
        test("glance", b.w - 1.3, 7, 18, 65, 3, 0.115, -0.15, 86, (t, hook) => {
          if (t < 64) hook();
          else k.down.delete("grapple");
          if (t > 50) k.yaw = -0.6;
        });
        test(
          "escape",
          -b.w + 0.42,
          5,
          0.5,
          14,
          13,
          -Math.PI / 2,
          0,
          152,
          (t) => {
            if (t >= 55) k.yaw = 0;
          },
        );
        test(
          "orbit",
          -b.w + 0.39,
          7,
          left.d + 1,
          42,
          0,
          0,
          -0.35,
          108,
          (t, hook) => {
            k.yaw = Math.min(1.6, t * 0.048);
            hook();
          },
        );
        test("strafe", b.w - 0.39, 4, 18, 52, 1, 0, -0.24, 76, (t) => {
          k.yaw = -Math.PI / 4;
          k.down.add("right");
        });
        test("yaw", -b.w + 0.37, 4, -18, 54, 1, Math.PI, -0.22, 76, (t) => {
          k.yaw = Math.PI - Math.PI / 4;
          k.down.add("right");
        });
        test("climb", -b.w + 0.4, 4, 1, 13, 15, -Math.PI / 2, 0, 276, (t) => {
          if (t > 170) k.yaw = Math.min(0, (t - 170) / 20 - Math.PI / 2);
        });
        test(
          "hook-release",
          b.w - 0.41,
          6,
          1,
          16,
          17,
          Math.PI / 2,
          0.1,
          156,
          (t, hook) => {
            if (t === 52) k.hit.add("jump");
            if (t >= 52) k.yaw = 0.05;
            if (t >= 58) hook();
          },
        );
        // Intercity bridge opening running along X. Fly across the span and
        // skim just inside the row of piers in the other direction.
        const bridge = g.map.bridges.find(
          (o) => o.w > o.d && o.p.z === d.z && Math.abs(o.p.x - d.x) === 270,
        );
        at(bridge);
        test("pier-edge", 2.42, 2.94, 20, 62, 7, 0, -0.6, 84, () => {});
        test("span", -22, 3.4, 4.09, 63, 7, Math.PI / 2, -0.48, 84, () => {});
        test("pier", 0, 8, 20, 62, 1, 0, -0.07, 161, (t) => {
          if (t === 46) k.hit.add("jump");
          if (t >= 46) k.yaw = Math.PI / 2;
        });
        const crossing = g.map.bridges.find(
          (o) => o.w < o.d && o.p.x === d.x && Math.abs(o.p.z - d.z) === 270,
        );
        at(crossing);
        test("cross", -21, 3, 2.44, 67, 7, Math.PI / 2, -0.59, 84, () => {});
        return { runs, photos };
      },
      { id, capture: !!out, fps },
    );
    all.push(...runs.map((r) => ({ id, ...r })));
    if (out) {
      for (const [name, data] of Object.entries(photos))
        fs.writeFileSync(
          out + "/" + id + "-" + name + ".jpg",
          Buffer.from(data, "base64"),
        );
      fs.writeFileSync(out + "/runs.json", JSON.stringify(all, null, 2));
    }
    console.log(
      "City",
      id,
      "routes",
      runs.length,
      "minimum visible pixels",
      Math.min(...runs.map((r) => r.pixels)),
    );
  }
});
assert.equal(all.length, 18 * ids.length);
for (const r of all) {
  const info = JSON.stringify(r);
  assert.ok(
    r.near === 0 && r.blocked === 0 && !r.hidden && !r.off && r.pixels > 100,
    info,
  );
  assert.ok(
    r.depth < 0.005 &&
      r.head < 0.005 &&
      Math.max(0, ...Object.values(r.limbs)) < 0.005,
    info,
  );
  assert.ok(r.stuck < 16 && !r.wire && !r.visual && r.pop < 2.5, info);
  const [x, , z] = r.end;
  if (["alley", "thread", "angle", "corner", "orbit"].includes(r.label))
    assert.ok(r.attached >= 20, info);
  if (["climb", "escape", "hook-release"].includes(r.label))
    assert.ok(r.wall && r.ceiling && z < -4, info);
  else if (r.label === "pier") assert.ok(r.wall && z > 8 && x > 6, info);
  else if (["span", "cross"].includes(r.label)) assert.ok(x > 20, info);
  else if (["thread", "yaw", "reverse"].includes(r.label))
    assert.ok(z > 12, info);
  else if (r.label === "orbit") assert.ok(r.wall && x > 5 && z < -5, info);
  else assert.ok(z < -12, info);
}
