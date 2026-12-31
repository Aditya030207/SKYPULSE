import { createServer } from "vite";
import { chromium } from "playwright";
import fs from "node:fs";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { traces } = await server.ssrLoadModule("/tests/trace.ts");
const plan = traces(true);
const { intro } = await server.ssrLoadModule("/tests/intro.ts");
const trip = intro();
const { pages } = await server.ssrLoadModule("/src/realm/story.ts");
await server.close();
console.log(plan.map(({ frames, ...o }) => ({ ...o, n: frames.length })));
if (process.env.TRACE) process.exit(0);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const offline = process.env.PORTABLE === "1";
const base = process.env.URL || "http://localhost:4173";
const errors = [],
  report = { offline, regions: [], errors };
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 280));
});
page.on("pageerror", (e) => errors.push(String(e)));
page.on("requestfailed", (r) =>
  errors.push(r.url().slice(0, 145) + " " + r.failure()?.errorText),
);
await page.addInitScript(() => {
  HTMLCanvasElement.prototype.requestPointerLock = undefined;
  let timestamp = 1000,
    callback;
  window.requestAnimationFrame = (fn) => {
    callback = fn;
    return 1;
  };
  performance.now = () => timestamp;
  const map = { use: "KeyF", jump: "Space", forward: "KeyW", grapple: "KeyE" };
  let prev = [];
  window.resetKeys = () => {
    prev = [];
  };
  window.drive = (frame) => {
    const fire = (a, on) =>
      a === "shoot"
        ? dispatchEvent(
            new MouseEvent(on ? "mousedown" : "mouseup", { button: 2 }),
          )
        : dispatchEvent(
            new KeyboardEvent(on ? "keydown" : "keyup", { code: map[a] }),
          );
    const { dx, dy, keys } = frame;
    for (const key of prev) if (!keys.includes(key)) fire(key, false);
    for (const key of keys) if (!prev.includes(key)) fire(key, true);
    dispatchEvent(
      new MouseEvent("mousemove", { buttons: 4, movementX: dx, movementY: dy }),
    );
    prev = keys;
    timestamp += 50.00001;
    callback(timestamp);
  };
});
try {
  if (offline) await page.context().setOffline(true);
  await page.goto(
    offline ? new URL("../SKYPULSE.html", import.meta.url).href : base,
  );
  const click = async (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .evaluate((el) => el.click(), null, { timeout: 60000 });
  const idle = () =>
    page.evaluate(() => window.drive({ keys: [], dx: 0, dy: 0 }));
  await page.waitForSelector("[data-do=kingdom]", { state: "attached" });
  let n = 0;
  // After the first city quest, resume from each entrance. All controller
  // input from the first jump through the boss is replayed against WebGL.
  // The world objectives between expeditions are exercised in story.test.ts.
  report.setup =
    "First job from a new game. Then resume at the remaining expedition entrances with alternating pilots.";
  for (const [i, part] of plan.entries()) {
    if (i)
      await page.evaluate(
        ({ i, ward }) => {
          window.resetKeys();
          const save = JSON.parse(localStorage.getItem("sky.realm"));
          save.ward = ward;
          save.hero = i % 2;
          save.story.taken = save.story.tracking = save.story.away = true;
          localStorage.setItem("sky.realm", JSON.stringify(save));
        },
        { i, ward: pages[i].city },
      );
    await click("kingdom");
    await page.waitForSelector("[data-do=roam]", { state: "attached" });
    await idle();
    await click("roam");
    if (i === 0) {
      const still = async (name) => {
        if (process.env.STILLS)
          await page.screenshot({
            path: process.env.STILLS + "/" + name + ".jpg",
            quality: 95,
            animations: "disabled",
          });
      };
      await page.addStyleTag({
        content:
          "*{animation:none!important;transition:none!important} .mouseHint{display:none!important}",
      });
      await page.evaluate(
        (frames) => frames.forEach(window.drive),
        trip.slice(0, 2),
      );
      await still("idris");
      await page.evaluate((f) => window.drive(f), trip[2]);
      await still("request");
      await click("accept");
      for (let j = 3; j < trip.length; j += 12) {
        await page.evaluate(
          (frames) => frames.forEach(window.drive),
          trip.slice(j, Math.min(j + 12, trip.length - 1)),
        );
        if (j === 99) await still("glide");
        if (j === 303) await still("drone");
        if (j === 375) await still("climb");
      }
      await still("beacon");
      await page.evaluate((f) => window.drive(f), trip.at(-1));
      await still("entry");
      const first = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("sky.realm")),
      );
      if (!first.profile.defeated.includes("m40") || !first.story.taken)
        throw Error("Missing drone");
      console.log("Idris, rooftop drone and gate reached", first.profile.xp);
      if (!first.story.away) throw Error("Current never started");
    }
    const group = process.env.RECORD ? 1 : 12;
    for (let j = 0; j < part.frames.length; j += group) {
      await page.evaluate(
        (frames) => frames.forEach(window.drive),
        part.frames.slice(j, j + group),
      );
      if (process.env.RECORD)
        await page.screenshot({
          path: "/tmp/spfootage/" + String(n++).padStart(5, "0") + ".jpg",
          quality: 89,
        });
      else if (j % 60 === 0)
        await page.screenshot({
          path: "/tmp/run" + i + "-" + j + ".jpg",
          quality: 92,
        });
    }
    await idle();
    await idle();
    await page.waitForTimeout(150);
    const state = await page.evaluate(() => ({
      text: document.body.innerText,
      slot: JSON.parse(localStorage.getItem("sky.realm")).story.route,
      index: JSON.parse(localStorage.getItem("sky.realm")).story.index,
    }));
    console.log(state.text.slice(0, 200), state.slot.flags);
    report.regions.push({
      name: part.name,
      duration: part.frames.length / 20,
      observed: state,
    });
    if (state.index !== i + 1) {
      await page.screenshot({ path: "/tmp/failure.jpg" });
      throw Error("Incomplete " + i);
    }
    if (process.env.STILLS && [0, 5, 10, 19].includes(i))
      await page.screenshot({
        path:
          process.env.STILLS + "/clear-" + [0, 5, 10, 19].indexOf(i) + ".jpg",
        quality: 90,
      });
    if (await page.locator("#menu").isVisible())
      throw Error("Unexpected scene break");
    await idle();
    await idle();
    await page.keyboard.press("j");
    await page.waitForSelector(".chronicle", {
      state: "attached",
      timeout: 3000,
    });
    if ((await page.locator(".past details").count()) !== i + 1)
      throw Error("Journal did not advance");
    await click("pause");
    await click("leave");
    if (process.env.LIMIT && i + 1 >= Number(process.env.LIMIT)) break;
  }
  if (
    errors.length ||
    (!process.env.LIMIT && !report.regions.at(-1).observed.slot.won)
  )
    throw Error("Story runtime or completion failed: " + errors.slice(0, 2));
  console.log(
    report.regions.length,
    "expeditions and journal returns verified",
  );
} finally {
  if (errors.length) console.error(errors.slice(0, 2));
  fs.writeFileSync(
    process.env.REPORT ||
      (offline ? "evidence/campaign-offline.json" : "evidence/campaign.json"),
    JSON.stringify(report, null, 2),
  );
  await browser.close();
}
