// Deterministic 60 Hz rig comparison. No changes to the playable camera or course.
import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false, open: false },
  logLevel: "error",
});
const out = process.env.CHECKDIR || "/tmp/skypulse-poses";
fs.mkdirSync(out, { recursive: true });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  await page.route("**/poses.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><body></body>",
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "poses.html");
  const { result, sheets } = await page.evaluate(
    async ({ off, male }) => {
      HTMLCanvasElement.prototype.requestPointerLock = undefined;
      const [{ character }, { Journey }, { REALISM_CONFIG: cfg }, { V }] =
        await Promise.all([
          import("/src/art/runner.ts"),
          import("/src/realm/journey.ts"),
          import("/src/realism.ts"),
          import("/src/game/movement.ts"),
        ]);
      const T = await import("/node_modules/three/build/three.module.js");
      if (off && cfg.animation) cfg.animation.enabled.fill(false);
      const g = new Journey(),
        r = g.r,
        hero = await character(male),
        j = hero.joints;
      const scene = new T.Scene(),
        camera = new T.OrthographicCamera(-1.24, 1.24, 1.24, -1.24, 0.1, 22);
      const renderer = new T.WebGLRenderer({ antialias: true });
      const size = 154;
      renderer.setSize(size, size);
      scene.background = new T.Color(0x8295a4);
      const key = new T.DirectionalLight(0xffefd4, 3.1);
      key.position.set(-3, 5, -4);
      const rim = new T.DirectionalLight(0xc5edff, 4);
      rim.position.set(1, 4, 5);
      scene.add(
        hero.scene,
        new T.HemisphereLight(0xfaffff, 0xe7d5ce, 1.89),
        key,
        rim,
      );
      const grid = new T.GridHelper(80, 160, 0x293a46, 0x697e8b);
      scene.add(grid);
      const names =
        "gait feet twist cape bend sprint crouch top landing rail wall hands guard swing blow".split(
          " ",
        );
      const sheets = {},
        result = {};
      for (const name of names) {
        g.travel(4, true);
        const floor = r.ground;
        r.p.set(0, 0, 0);
        r.prev.copy(r.p);
        const sheet = document.createElement("canvas"),
          ctx = sheet.getContext("2d");
        sheet.width = 10 * size;
        sheet.height = 6 * size;
        let low = Infinity,
          high = -Infinity,
          delta = 0,
          relative = 0,
          slip = 0,
          stance = 0,
          tilt = 0,
          bend = 0,
          under = 0,
          twist = 0;
        const prev = {},
          planted = {};
        for (let i = -40; i < 60; i++) {
          const t = i / 60,
            speed = name === "sprint" ? 9.77 : 4.71;
          r.time += 1 / 60;
          r.prev.copy(r.p);
          r.ground = floor;
          r.stride += (speed / 60) * 1.54;
          r.facing = name === "bend" ? (speed * t) / 9 : 0;
          r.v.set(Math.sin(r.facing) * speed, 0, -Math.cos(r.facing) * speed);
          if (["guard", "swing", "blow"].includes(name) && i >= 0)
            r.v.setScalar(0);
          r.p.addScaledVector(r.v, 1 / 60);
          if (i >= 0) {
            if (name === "wall") {
              r.ground = undefined;
              r.wall = 0.12;
              g.wallNormal.set(-1, 0, 0);
              r.p.y += 0.064;
              r.v.y = 3.84;
            }
            if (name === "rail") {
              g.mantle.active = t < 0.55;
              Object.defineProperty(g.mantle, "progress", {
                value: Math.min(t / 0.55, 1),
                configurable: true,
              });
              g.mantle.lip = 0.7;
              g.mantle.inward.set(0, 0, -1);
              r.p.y = 0.7 * Math.min(t / 0.33, 1);
            }
            if (name === "landing") {
              g.impact = 20;
              r.land = Math.max(0, 0.24 - t);
              g.landedAt = r.time - t;
            }
            if (name === "hands") {
              g.roll = Math.max(0, cfg.motion.rollDuration - t);
              g.impact = 48;
              r.land = Math.max(0, 0.24 - t);
            }
            if (name === "guard" || name === "swing") {
              g.fight.combo = 2;
              g.fight.slash = Math.max(0, 0.44 - t);
              g.fight.comboTime = 0.85 - t;
            }
            if (name === "blow") {
              g.death = g.fallDuration - t;
              g.fight.direction = 0;
            }
            if (name === "crouch" || name === "top") {
              r.ground = undefined;
              r.jump = 1;
              g.jumpedAt = r.time - t;
              r.v.y = 11.7 - t * 26;
              r.p.y = Math.max(0, 11.7 * t - 13 * t * t);
            }
          }
          hero.update(g, 1 / 60, 1);
          hero.perform?.(g, 1 / 60, false);
          hero.scene.updateMatrixWorld(true);
          if (i < 0) continue;
          const point = (key, y = 0, z = 0) =>
            j[key].localToWorld(new V(0, y, z));
          const hip = point("hips"),
            neck = point("head"),
            axis = neck.clone().sub(hip);
          const h = hip.y - r.p.y;
          low = Math.min(low, h);
          high = Math.max(high, h);
          const yaw = (part) => {
            const v = point(part + "R").sub(point(part + "L"));
            return Math.atan2(v.z, v.x);
          };
          twist = Math.max(
            twist,
            (Math.abs(yaw("arm") - yaw("thigh")) * 180) / Math.PI,
          );
          tilt = Math.max(
            tilt,
            (Math.atan2(Math.hypot(axis.x, axis.z), axis.y) * 180) / Math.PI,
          );
          bend = Math.max(
            bend,
            Math.abs(
              hip
                .clone()
                .sub(r.p)
                .dot(new V(Math.cos(r.facing), 0, Math.sin(r.facing))),
            ) / h,
          );
          for (const key of [
            "head",
            "hips",
            "armR",
            "armL",
            "foreR",
            "foreL",
            "footL",
            "footR",
            "shinL",
            "shinR",
          ]) {
            const p = point(key);
            if (prev[key]) {
              delta = Math.max(delta, prev[key].distanceTo(p));
              relative = Math.max(
                relative,
                p.clone().sub(r.p).distanceTo(prev[key].clone().sub(r.prev)),
              );
            }
            prev[key] = p;
          }
          for (const s of ["L", "R"]) {
            const p = point("foot" + s, -0.115, -0.142);
            if (j["foot" + s].userData.planted) {
              stance++;
              planted[s] ??= p;
              slip = Math.max(slip, planted[s].distanceTo(p));
            } else planted[s] = null;
            under = Math.min(
              under,
              p.y - (r.ground ? r.p.y : 0),
              point("foot" + s, -0.115, 0.05).y - (r.ground ? r.p.y : 0),
            );
          }
          const target = r.p.clone().add(new V(0, 0.97, 0));
          camera.position
            .copy(target)
            .add(
              name === "twist"
                ? new V(0, 6, 0.01)
                : ["bend", "cape", "wall"].includes(name)
                  ? new V(0, 1, 6)
                  : name === "swing"
                    ? new V(4, 2, -5)
                    : new V(6, 0.55, 0.9),
            );
          camera.lookAt(target);
          renderer.render(scene, camera);
          ctx.drawImage(
            renderer.domElement,
            (i % 10) * size,
            Math.floor(i / 10) * size,
          );
        }
        hero.perform?.(g, 0, true);
        sheets[name] = sheet.toDataURL("image/jpeg", 0.9).split(",")[1];
        result[name] = Object.fromEntries(
          Object.entries({
            low,
            high,
            delta,
            relative,
            slip,
            stance,
            tilt,
            bend,
            under,
            twist,
          }).map(([k, v]) => [k, +v.toFixed(4)]),
        );
      }
      r.physics.dispose();
      renderer.dispose();
      return { result, sheets };
    },
    {
      off: process.argv.includes("on=none"),
      male: process.argv.includes("cael"),
    },
  );
  assert.deepEqual(errors, []);
  fs.writeFileSync(out + "/metrics.json", JSON.stringify(result, null, 2));
  for (const [name, data] of Object.entries(sheets))
    fs.writeFileSync(out + "/" + name + ".jpg", Buffer.from(data, "base64"));
  console.table(result);
} finally {
  await browser?.close();
  await server.close();
}
