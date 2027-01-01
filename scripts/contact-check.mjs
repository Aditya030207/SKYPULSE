// The same stretch of pavement isolates the moving attack from terrain.
// No keyboard or pointer events leave the test tab.
import { inScene } from "./scene.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const out = process.env.CHECKDIR;
const record = !!process.env.RECORD;
if (record) fs.mkdirSync(out, { recursive: true });
let seq = 0;
await inScene(async (page, snap) => {
  const count = await page.evaluate(async () => {
    const { courts, keepers } = await import("/src/game/bosses.ts");
    window.probe.roster = [...courts, ...keepers];
    return window.probe.roster.length;
  });
  for (let i = 0; i < count; i++) {
    for (const dodge of [false, true]) {
      const res = await page.evaluate(
        ({ i, dodge, record }) => {
          const { g, k, roster, view, world } = window.probe;
          k.down.clear();
          k.hit.clear();
          k.yaw = 0;
          k.pitch = 0;
          g.travel(4, true);
          const m = g.mobs[4][5],
            r = g.r;
          m.style = roster[i];
          m.cool = 0.12;
          r.immune = r.dash = 0;
          r.p.copy(m.p).setY(m.base.p.y);
          r.p.z += m.contactProfile[1] - 0.38;
          r.prev.copy(r.p);
          view.snap = true;
          const frames = [],
            losses = [];
          let dodged = false,
            warning = 0;
          for (let tick = 0; tick < 112; tick++) {
            if (m.phase === "alert") {
              warning++;
              if (dodge && !dodged && m.clock < 0.065) {
                k.down.add("right");
                k.hit.add("dodge");
                dodged = true;
              }
            }
            const old = r.hp;
            g.tick(k, false);
            k.hit.clear();
            if (r.hp < old) losses.push(m.released);
            if (tick % 4 === 0) {
              view.draw(k, 1 / 30, 1);
              if (record)
                frames.push(
                  world.renderer.domElement
                    .toDataURL("image/jpeg", 0.91)
                    .split(",")[1],
                );
            }
          }
          return {
            name: m.style.name,
            dodge,
            attack: m.attack,
            losses,
            warning,
            hp: r.hp,
            dodged,
            frames,
          };
        },
        { i, dodge, record: record && [0, 2, 3, 4, 7, 10, 13].includes(i) },
      );
      for (const jpg of res.frames)
        fs.writeFileSync(
          out + "/" + String(seq++).padStart(5, "0") + ".jpg",
          Buffer.from(jpg, "base64"),
        );
      delete res.frames;
      console.log(
        res.name,
        dodge ? "evade" : "stand",
        res.hp,
        res.losses,
        res.warning,
      );
      assert.equal(res.attack, "sweep");
      assert.ok(res.warning > 42);
      assert.equal(dodge, res.dodged);
      assert.equal(res.losses.length, dodge ? 0 : 1, res.name);
      if (dodge) assert.equal(res.hp, 100);
      else assert.ok(res.losses[0] >= 0 && res.losses[0] < 0.12);
    }
  }
});
