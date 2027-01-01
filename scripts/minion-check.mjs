import { inScene } from "./scene.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const dir = process.env.CHECKDIR;
if (dir) fs.mkdirSync(dir, { recursive: true });
const record = process.env.RECORD === "1";
if (record) assert.ok(dir);
let frame = 0;
await inScene(async (page, snap) => {
  const names = await page.evaluate(async () => {
    const { customs } = await import("/src/realm/customs.ts");
    return [
      "Drone",
      "Sentinel",
      "Ravager",
      "Warden",
      ...customs.map((c) => c.beast),
    ];
  });
  for (const [i, name] of names.entries()) {
    const results = [];
    for (const mode of ["stand", "dash", "fight"]) {
      const result = await page.evaluate(
        async ({ i, name, mode, capture, film }) => {
          const { g, world, view, k } = window.probe;
          const { Enemy } = await import("/src/game/levels.ts");
          k.down.clear();
          k.hit.clear();
          k.yaw = 0;
          k.pitch = -0.07;
          const ward = i < 4 ? 4 : i - 4;
          g.travel(ward, true);
          g.mobs[ward][6].hp = g.mobs[ward][6].max;
          const floor = g.district.ground;
          const m =
            i < 4
              ? new Enemy("m0", name, floor, 0, i === 1 ? 1.7 : 2.8, 82)
              : g.mobs[ward][6];
          const model = i < 4 ? world.models.enemy(m) : null;
          if (model) {
            view.scene.add(model.obj);
            g.mobs[ward][6].hp = 0;
          }
          g.fight.map.mobs = [m];
          m.hp = m.max;
          m.cool = 0.12;
          const r = g.r;
          r.immune = r.dash = 0;
          r.p.copy(m.p).setY(floor.p.y);
          r.p.z += m.kind === "Sentinel" ? 3.3 : 9;
          r.prev.copy(r.p);
          view.snap = true;
          const frames = [];
          let warning = 0,
            hits = 0,
            dodged = false,
            tick = 0,
            first = "";
          if (mode === "fight") {
            g.fight.focus = m;
            k.down.add("shoot");
          }
          for (; tick < (mode === "fight" ? 710 : 260); tick++) {
            if (m.phase === "alert" && !m.hits) {
              first = m.attack;
              warning++;
              if (mode === "dash" && !dodged && m.clock < 0.055) {
                k.down.add("right");
                k.hit.add("dodge");
                dodged = true;
              }
            }
            const hp = r.hp;
            g.tick(k, false);
            k.hit.clear();
            if (r.hp < hp) hits++;
            if (tick % (film ? 4 : 12) === 0) {
              if (model) model.animate(r.time, r.chest, view.camera.position);
              view.draw(k, film ? 1 / 30 : 0.1, 1);
              if (film || (capture && [36, 84, 108].includes(tick)))
                frames.push(
                  world.renderer.domElement
                    .toDataURL("image/jpeg", 0.87)
                    .split(",")[1],
                );
            }
            if (!m.hp || r.hp <= 0 || m.hits > 1) break;
          }
          if (model) view.scene.remove(model.obj);
          return { first, hits, tick, hp: m.hp, warning, dodged, frames };
        },
        {
          i,
          name,
          mode,
          capture: !!dir && mode === "stand",
          film: record && mode === "fight",
        },
      );
      for (const [j, f] of result.frames.entries())
        fs.writeFileSync(
          dir +
            "/" +
            (mode === "fight"
              ? String(frame++).padStart(5, "0")
              : i + "-" + j) +
            ".jpg",
          Buffer.from(f, "base64"),
        );
      delete result.frames;
      results.push(result);
    }
    console.log(name, JSON.stringify(results));
    const [stand, dash, fight] = results;
    assert.equal(stand.hits, 1, name);
    assert.ok(stand.warning >= 40);
    assert.ok(dash.dodged);
    assert.equal(dash.hits, 0, name);
    assert.equal(fight.hp, 0, name);
  }
});
