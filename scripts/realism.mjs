// Run with "node scripts/realism.mjs". No desktop or pointer input.
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false, open: false },
  logLevel: "error",
});
let browser;
const output = process.env.CHECKDIR;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /GL_INVALID|WebGL: INVALID/.test(m.text()))
      errors.push(m.text().slice(0, 600));
  });
  await page.route("**/realism-check.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><style>body{margin:0}</style><body></body>",
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "realism-check.html");
  await page.evaluate(async () => {
    HTMLCanvasElement.prototype.requestPointerLock = undefined;
    const [
      { World },
      { Journey },
      { RealmView },
      { keys },
      { options },
      { REALISM_CONFIG: cfg },
    ] = await Promise.all([
      import("/src/art/world.ts"),
      import("/src/realm/journey.ts"),
      import("/src/realm/view.ts"),
      import("/src/game/movement.ts"),
      import("/src/game/progress.ts"),
      import("/src/realism.ts"),
    ]);
    const settings = { ...options };
    const world = new World(settings);
    await world.init();
    const g = new Journey(),
      view = new RealmView(g, world);
    await view.init();
    const k = keys();
    const frame = () => view.draw(k, 1 / 60, 1);
    const advance = (count) => {
      for (let i = 0; i < count; i++) {
        g.tick(k);
        k.hit.clear();
        if (i % 2 === 1) frame();
      }
    };
    window.probe = { world, g, settings, view, k, cfg, advance, frame };
  });
  async function snap(name) {
    if (!output) return;
    fs.mkdirSync(output, { recursive: true });
    await page.screenshot({ path: output + "/" + name + ".jpg", quality: 93 });
  }
  for (const quality of [0, 1, 2, 3]) {
    const result = await page.evaluate((quality) => {
      const { settings, view, world, g, k, frame, cfg } = window.probe;
      settings.quality = quality;
      settings.reduced = false;
      world.resize();
      g.travel(4);
      frame();
      const gl = world.renderer.getContext();
      const wet = view.scene.children.find(
        (o) =>
          o.material?.envMap &&
          o.material.envMapIntensity ===
            cfg.reflection.intensity * cfg.reflection.wetIntensity,
      );
      const atlas = wet?.material.envMap;
      const start = view.scene.fog.density;
      g.r.ground = undefined;
      g.r.p.y = 202;
      g.r.prev.copy(g.r.p);
      g.dive = true;
      g.r.v.set(4, -64, -20);
      g.r.bank = 0.7;
      view.snap = true;
      frame();
      frame();
      const u = view.film.quad.material.uniforms;
      const fast = view.camera.fov;
      const optics = u.rush.value;
      const shaft = u.shafts.value.x;
      const high = view.scene.fog.density;
      settings.reduced = true;
      view.snap = true;
      frame();
      const reduced = view.camera.fov;
      const result = {
        quality,
        gl: gl.getError(),
        reflection: !!atlas,
        filtered: atlas !== world.sky,
        base: settings.fov,
        fast,
        optics,
        shaft,
        high,
        start,
        reduced,
        roll: view.roll,
        disabled: u.rush.value,
      };
      settings.reduced = false;
      g.travel(4);
      view.snap = true;
      frame();
      result.reused = atlas === wet?.material.envMap;
      return result;
    }, quality);
    console.log(JSON.stringify(result));
    assert.equal(result.gl, 0);
    assert.ok(result.reflection && result.reused);
    assert.ok(result.fast > result.base && result.high < result.start);
    assert.equal(result.base, result.reduced);
    assert.equal(result.disabled, 0);
    assert.equal(result.roll, 0);
    if (quality >= 2)
      assert.ok(result.filtered && result.shaft > 0 && result.optics > 0);
  }
  await snap("roof");
  await page.evaluate(() => {
    const { k, g, advance, view } = window.probe;
    k.down.add("forward");
    k.down.add("sprint");
    advance(36);
    k.down.add("power");
    advance(132);
  });
  await snap("dive");
  await page.evaluate(() => {
    const { k, advance } = window.probe;
    k.down.delete("power");
    k.hit.add("grapple");
    k.down.add("grapple");
    advance(6);
  });
  await snap("fire");
  await page.evaluate(() => window.probe.advance(48));
  await snap("swing");
  assert.ok(await page.evaluate(() => window.probe.g.cable.tension > 0.5));
  await page.evaluate(() => {
    const { k, g, advance } = window.probe;
    k.down.clear();
    k.down.add("jump");
    k.down.add("forward");
    advance(65);
  });
  await snap("glide");
  await page.evaluate(() => {
    const { g, view, k, world, frame } = window.probe;
    k.down.clear();
    g.travel(6, true);
    view.snap = true;
    frame();
  });
  await snap("street");
  await page.evaluate(() => {
    const { g, view, world } = window.probe;
    g.r.physics.dispose();
    view.dispose();
    world.renderer.dispose();
  });
  assert.deepEqual(errors, []);
  console.log("All render probes passed");
} finally {
  await browser?.close();
  await server.close();
}
