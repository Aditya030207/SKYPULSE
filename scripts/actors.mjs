// Render staged encounters using the actual game ticks. RECORD=1 writes
// consecutive 30 fps frames under CHECKDIR. No desktop or pointer input.
import fs from "node:fs";
import assert from "node:assert/strict";
import { inScene } from "./scene.mjs";

const dir = process.env.CHECKDIR;
const record = process.env.RECORD === "1";
if (record) assert.ok(dir, "Choose an output folder with CHECKDIR");
if (dir) fs.mkdirSync(dir, { recursive: true });
const scenes = [
  // name, city, enemy index, starting separation, duration in ticks
  ["plaza", 4, 5, 10, 360],
  ["walk", 4, 5, 15, 180],
  ["counter", 4, 5, 4, 300],
  ["slam", 4, 5, 6, 240],
  ["finish", 4, 5, 6, 220],
  ["incoming", 4, 4, 13, 212],
  ["drone", 4, 4, 13, 192],
  ["viper", 5, 6, 9, 180],
  ["stag", 3, 6, 5, 156],
  ["hound", 7, 6, 10, 184],
  ["dodge", 4, 6, 13, 180],
  ["siphon", 0, 2, 0, 264],
  ["core", 0, 4, 0, 264],
  ["storm", 0, 4, 0, 864],
];
let frameNumber = 0;
await inScene(async (page, snap) => {
  await page.evaluate(() => {
    const probe = window.probe;
    const { view, g } = probe;
    // Alternate views isolate the foot plants, crouch and strike contact.
    // The player camera and aim still update on every game tick.
    const draw = view.film.draw.bind(view.film);
    view.film.draw = (renderer, scene, c, ...args) => {
      const { name, index } = probe;
      const m = g.fight.map.mobs[index];
      const pos = m.base.p.clone().add(m.start);
      const local = (x, y, z) => pos.clone().add({ x, y, z });
      const cam = c.clone();
      const look = (eye, target, fov = 43) => {
        cam.position.copy(eye);
        cam.fov = fov;
        cam.updateProjectionMatrix();
        cam.lookAt(target);
        cam.updateMatrixWorld();
      };
      if (name === "plaza")
        look(local(2.6, -0.44, 9), local(0, -0.88, 11.2), 39);
      else if (name === "walk") look(local(3, -0.13, 20), local(2, -0.87, 15));
      else if (name === "counter" || name === "slam" || name === "finish")
        look(local(-9.6, 0.27, 5.6), local(0, 0.32, 2.45));
      else if (name === "drone") look(local(-4, 1.27, 5.6), m.p);
      else if (name === "hound") look(local(-8.5, 0.8, 8), local(0, 0, 6));
      else if (name === "stag") look(local(-8, 0.8, 5), local(0, 0.25, 2));
      else return draw(renderer, scene, c, ...args);
      const { blade, foreR } = view.heroes[g.data.hero].joints;
      view.effects(false, cam.position, blade, foreR, false);
      view.residents(g.active, g.cityTime, cam.position, g.r.p);
      return draw(renderer, scene, cam, ...args);
    };
  });
  for (const [name, ward, index, range, ticks] of scenes) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(name))
      continue;
    await page.evaluate(
      async ({ name, ward, index, range }) => {
        const probe = window.probe,
          { g, k, view, world } = probe;
        Object.assign(probe, {
          name,
          index,
          peak: 0,
          stormTick: 0,
          tick: 0,
          contacts: 0,
        });
        k.down.clear();
        k.hit.clear();
        k.yaw = 0;
        k.pitch = -0.076;
        if (["core", "siphon", "storm"].includes(name)) {
          const { Game } = await import("/src/game/game.ts");
          const { blank } = await import("/src/game/progress.ts");
          probe.game?.r.physics.dispose();
          const game = (probe.game = new Game({
            ...blank(),
            region: 3,
            reach: 3,
            cp: 4,
            flags: [
              "m0",
              "m1",
              "pursuit",
              ...(name !== "siphon" ? ["m2", "m3"] : []),
            ],
          }));
          world.load(game);
          // Exercise the first volley without checkpoint spawn protection.
          game.r.immune = 0;
          game.fight.focus = game.map.mobs[index];
          return;
        }
        g.cityTime = 0;
        g.travel(ward, true);
        const m = g.mobs[ward][index];
        g.r.p.copy(m.p).setY(0);
        g.r.p.z += range;
        g.r.immune = 0;
        g.fight.combo = 0;
        m.cool = name === "walk" || name === "plaza" ? 10 : 0.21;
        m.hp = m.max;
        if (name === "slam") {
          m.hp = Math.floor(m.max * 0.47);
          m.hits = 1;
        }
        if (name === "finish") {
          m.hp = 16;
          g.fight.focus = m;
        }
        if (name === "walk") g.r.p.x += 3;
        if (name === "plaza") {
          g.r.p.x = -0.8;
          g.r.facing = k.yaw = Math.PI;
        }
        if (name === "drone" || name === "viper") g.fight.focus = m;
        g.r.prev.copy(g.r.p);
        view.snap = true;
        probe.frame();
      },
      { name, ward, index, range },
    );
    let summary;
    for (let tick = 0; tick < ticks; tick += 4) {
      const { image, ...state } = await page.evaluate(
        ({ record }) => {
          const probe = window.probe,
            { name, index, g, game, world, view, k } = probe;
          const sim = game || g,
            m = sim.fight.map.mobs[index];
          for (let i = 0; i < 4; i++) {
            const t = probe.tick++;
            if (name === "finish" && t === 52) k.down.add("shoot");
            if (name === "plaza" && t === 76) k.hit.add("use");
            if (name === "plaza" && t === 181) k.hit.add("blade");
            if (name === "slam" && t === 146) k.hit.add("jump");
            if (name === "dodge" && t === 78) {
              k.hit.add("dodge");
              k.down.add("right");
            }
            if (name === "dodge" && t === 104) k.down.clear();
            if (name === "counter" && t === 88) k.down.add("blade");
            if (["core", "siphon", "viper", "drone"].includes(name) && t === 83)
              k.down.add("shoot");
            if (name === "storm") {
              if (t === 83) k.down.add("shoot");
              if (m.hp <= m.max * probe.cfg.bosses.coreLimit) {
                k.down.clear();
                if (!probe.stormTick) probe.stormTick = t;
                if (t === probe.stormTick + 80) {
                  k.hit.add("dodge");
                  k.down.add("right");
                  k.down.add("forward");
                }
              }
            }
            const hp = sim.r.hp;
            sim.tick(k, false);
            if (name === "storm")
              probe.marks = Math.max(
                probe.marks || 0,
                sim.fight.zones.filter((z) => z.owner === m).length,
              );
            if (sim.r.hp < hp) {
              if (
                !sim.fight.hurt ||
                sim.fight.contactPoint.distanceTo(sim.r.chest) > 0.6
              )
                throw Error(name + " damage without a nearby contact");
              probe.contacts = (probe.contacts || 0) + 1;
            }
            k.hit.clear();
            if (!game)
              for (const n of g.active)
                probe.peak = Math.max(probe.peak, n.motion.brace);
          }
          if (game) world.frame(game, k, 1 / 30, 1);
          else view.draw(k, 1 / 30, 1);
          const scene = game ? world.scene : view.scene;
          let invalid = false;
          scene.traverseVisible((o) => {
            if (!o.matrixWorld.elements.every(Number.isFinite)) invalid = true;
          });
          return {
            invalid,
            attack: m.attack,
            hits: m.hits,
            hp: m.hp,
            max: m.max,
            marks: probe.marks,
            contacts: probe.contacts,
            runner: sim.r.hp,
            brace: probe.peak,
            image: record
              ? world.renderer.domElement
                  .toDataURL("image/jpeg", 0.93)
                  .split(",")[1]
              : null,
          };
        },
        { record },
      );
      assert.ok(!state.invalid, name + " has a nonfinite pose");
      if (record)
        fs.writeFileSync(
          dir + "/" + String(frameNumber++).padStart(5, "0") + ".jpg",
          Buffer.from(image, "base64"),
        );
      if (
        (name === "storm" &&
          [320, 360, 400, 440, 480, 520, 604, 680, 760].includes(tick)) ||
        [20, 64, 80, 88, 100, 132, 188, 204, 240, 292].includes(tick)
      )
        await snap(name + "-" + tick);
      summary = state;
    }
    console.log(name, summary);
    if (name === "storm") assert.equal(summary.marks, 5);
    if (name === "finish") assert.equal(summary.hp, 0);
    else if (name === "plaza") assert.ok(summary.brace > 0.6);
    else if (name !== "walk") assert.ok(summary.hits > 0);
    if (["dodge", "slam"].includes(name)) {
      assert.equal(summary.runner, 100);
      assert.equal(summary.contacts, 0);
    }
    if (
      ["counter", "stag", "hound", "incoming", "siphon", "core"].includes(name)
    )
      assert.equal(summary.contacts, 1, name + " single contact");
    if (["counter", "drone", "viper", "siphon", "core"].includes(name))
      assert.ok(summary.hp < summary.max);
  }
  await page.evaluate(() => {
    const { g, game, view, world } = window.probe;
    game?.r.physics.dispose();
    g.r.physics.dispose();
    view.dispose();
    world.renderer.dispose();
  });
});
