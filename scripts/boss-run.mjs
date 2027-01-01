// Stage each encounter in its own court. After positioning the pilot,
// use fixed-step gameplay inputs for the fight and sample WebGL frames.
import fs from "node:fs";
import assert from "node:assert/strict";
import { inScene } from "./scene.mjs";
await inScene(async (page, snap) => {
  let seq = 0;
  if (process.env.RECORD) {
    assert.ok(process.env.CHECKDIR);
    fs.mkdirSync(process.env.CHECKDIR, { recursive: true });
  }
  for (let ward = 0; ward < 9; ward++) {
    if (
      process.env.WARDS &&
      !process.env.WARDS.split(",").includes(String(ward))
    )
      continue;
    await page.evaluate((ward) => {
      const { g, k, view } = window.probe;
      k.down.clear();
      k.hit.clear();
      k.yaw = 0;
      k.pitch = 0;
      g.travel(ward, true);
      const m = g.mobs[ward][5];
      g.r.p.copy(m.p).setY(0);
      g.r.p.z += 10;
      g.r.prev.copy(g.r.p);
      g.r.immune = 0;
      g.fight.focus = m;
      view.snap = true;
      window.probe.frame();
    }, ward);
    for (let part = 0; part < 4; part++) {
      const result = await page.evaluate(
        async ({ ward, part, record }) => {
          const frames = [];
          const { stage } = await import("/src/game/bosses.ts");
          const { g, k, view, world } = window.probe;
          const m = g.mobs[ward][5];
          k.down.clear();
          if (part === 0 || part === 2 || part === 3) k.down.add("shoot");
          for (let tick = 0; tick < (part === 1 ? 310 : 700); tick++) {
            if (part === 1 && tick === 85) {
              k.down.add("back");
              k.hit.add("dodge");
            }
            if (part === 1 && tick === 109) k.down.clear();
            if (part === 1 && tick === 196) k.down.add("forward");
            g.tick(k, false);
            k.hit.clear();
            if (tick % 4 === 0) {
              view.draw(k, 1 / 30, 1);
              if (record)
                frames.push(
                  world.renderer.domElement
                    .toDataURL("image/jpeg", 0.93)
                    .split(",")[1],
                );
            }
            if (
              !m.hp ||
              (part === 0 && stage(m) >= 2) ||
              (part === 2 && stage(m) === 3)
            )
              break;
          }
          view.draw(k, 1 / 30, 1);
          return {
            frames,
            name: m.style.name,
            hp: m.hp,
            player: g.r.hp,
            phase: stage(m),
            marks: g.fight.zones.filter((z) => z.owner === m).length,
          };
        },
        { ward, part, record: !!process.env.RECORD },
      );
      for (const jpg of result.frames)
        fs.writeFileSync(
          process.env.CHECKDIR + "/" + String(seq++).padStart(5, "0") + ".jpg",
          Buffer.from(jpg, "base64"),
        );
      delete result.frames;
      console.log(ward, part, result);
      await snap(ward + "-" + part);
      if (part === 0) assert.ok(result.marks && result.phase === 2);
      if (part === 2) assert.equal(result.phase, 3);
      if (part === 3) assert.equal(result.hp, 0);
      assert.ok(result.player > 0);
    }
  }
});
