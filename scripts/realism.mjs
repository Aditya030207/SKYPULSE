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
        g.tick(k, settings.reduced);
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
    advance(64);
    // Start a separate descent with enough altitude to unfold both wings.
    g.travel(4);
    g.r.ground = undefined;
    g.r.p.y += 42;
    g.r.prev.copy(g.r.p);
    g.r.v.set(0, -10, -33);
    window.probe.view.snap = true;
    advance(40);
  });
  await snap("glide");
  const gliding = await page.evaluate(() => {
    const { g, view } = window.probe,
      lines = view.scene.getObjectByName("Wind and sparks");
    return {
      open: g.r.glide,
      vertices: lines.geometry.drawRange.count,
      visible: lines.visible,
    };
  });
  console.log(gliding);
  assert.ok(gliding.open && gliding.visible && gliding.vertices > 12);

  await page.evaluate(() => {
    const { g, view, k, world, frame } = window.probe;
    k.down.clear();
    g.travel(6, true);
    view.snap = true;
    frame();
  });
  await snap("street");
  const wall = await page.evaluate(() => {
    const { g, view, k, frame, advance } = window.probe;
    g.travel(4, true);
    g.r.p.set(0, 0, 110);
    g.r.prev.copy(g.r.p);
    view.snap = true;
    frame();
    k.down.add("right");
    for (let i = 0; i < 211; i++) g.tick(k);
    advance(24);
    k.down.clear();
    const dust = view.scene.children.filter(
      (x) => x.name === "Contact dust" && x.visible,
    ).length;
    return { dust, wall: g.r.wall, surface: g.surface };
  });
  console.log(wall);
  assert.ok(
    wall.wall > 0 &&
      (wall.surface === "concrete" ? wall.dust > 0 : wall.dust === 0),
  );
  await snap("wall");
  const dive = await page.evaluate(() => {
    const { g, view, k, frame, advance } = window.probe;
    g.travel(4, true);
    view.snap = true;
    frame();
    g.r.p.y = 2;
    g.r.ground = undefined;
    g.r.prev.copy(g.r.p);
    g.r.v.set(0, -47, -18);
    k.down.add("power");
    k.down.add("forward");
    advance(10);
    const dust = view.scene.children.filter(
      (x) => x.name === "Contact dust" && x.visible,
    ).length;
    return { dust, roll: g.roll, v: g.impact, surface: g.surface };
  });
  console.log(dive);
  assert.ok(dive.dust > 0 && dive.roll > 0);
  await snap("contact");
  await page.evaluate(() => window.probe.advance(14));
  await snap("roll");
  await page.evaluate(() => window.probe.advance(16));
  await snap("recover");
  const skid = await page.evaluate(() => {
    const { g, k, view, settings, advance, frame } = window.probe;
    const lines = view.scene.getObjectByName("Wind and sparks");
    const bridge = g.map.decks.find(
      (d) => d.kind === "skyway" && d.surface === "metal",
    );
    g.travel(4);
    g.r.p.copy(bridge.p);
    g.r.p.y += 1;
    g.r.ground = undefined;
    g.r.prev.copy(g.r.p);
    g.r.v.set(0, -42, -16);
    view.snap = true;
    frame();
    advance(8);
    const s = {
      surface: g.surface,
      slide: g.slide,
      count: lines.geometry.drawRange.count,
      visible: lines.visible,
    };
    settings.reduced = true;
    frame();
    s.hidden = !lines.visible;
    settings.reduced = false;
    k.down.clear();
    g.travel(4);
    frame();
    s.reset = !lines.visible;
    return s;
  });
  console.log(skid);
  assert.ok(
    skid.surface === "metal" &&
      skid.slide &&
      skid.visible &&
      skid.count &&
      skid.hidden &&
      skid.reset,
  );

  const killed = await page.evaluate(() => {
    const { g, k, view, advance, frame } = window.probe;
    g.travel(4, true);
    view.snap = true;
    const m = g.fight.map.mobs[5];
    g.r.p.copy(m.p);
    g.r.p.y = 0;
    g.r.p.z += 4;
    g.r.prev.copy(g.r.p);
    m.hp = 1;
    frame();
    k.hit.add("blade");
    advance(4);
    return { hp: m.hp, at: m.bladeAt, confirmed: g.hitAt };
  });
  console.log(killed);
  assert.ok(
    killed.hp === 0 &&
      Number.isFinite(killed.at) &&
      killed.confirmed === killed.at,
  );
  await page.evaluate(() => window.probe.advance(10));
  await snap("strike");
  await page.evaluate(() => window.probe.advance(30));
  await snap("throw");
  await page.evaluate(() => window.probe.advance(46));
  await snap("impact");
  await page.evaluate(() => {
    const { g, k, view, advance } = window.probe;
    g.travel(4, true);
    view.snap = true;
    k.down.add("forward");
    k.down.add("sprint");
    advance(55);
  });
  await snap("sprint");
  await page.evaluate(() => {
    const { k, advance } = window.probe;
    k.hit.add("jump");
    advance(29);
  });
  await snap("leap");
  await page.evaluate(() => {
    const { g, view, world } = window.probe;
    g.r.physics.dispose();
    view.dispose();
    world.renderer.dispose();
  });
  const audio = await page.evaluate(async () => {
    const { TraversalAudio } = await import("/src/realm/acoustics.ts");
    const render = async (speed, height, load, ambient, effects, cue) => {
      const ctx = new OfflineAudioContext(2, 24000, 48000);
      const bus = new TraversalAudio(ctx);
      bus.update(speed, height, load, ambient, effects);
      if (cue) bus.cue(cue, effects, 0, 2);
      const data = (await ctx.startRendering()).getChannelData(0);
      return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
    };
    return {
      street: await render(0, 0, 0, 1, 1),
      dive: await render(60, 160, 0, 1, 1),
      muted: await render(60, 160, 1, 0, 0),
      taut: await render(40, 50, 1, 0, 1),
      slack: await render(40, 50, 0, 0, 1),
      fire: await render(0, 0, 0, 0, 1, "hook"),
      latch: await render(0, 0, 0, 0, 1, "latch"),
    };
  });
  console.log(audio);
  assert.ok(audio.dive > audio.street && audio.street > 0);
  assert.ok(audio.muted === 0 && audio.slack === 0 && audio.taut > 0);
  assert.ok(audio.fire > 0 && audio.latch > 0);
  assert.deepEqual(errors, []);
  console.log("All render probes passed");
} finally {
  await browser?.close();
  await server.close();
}
