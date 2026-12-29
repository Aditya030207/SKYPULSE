import { createServer } from "vite";
import { chromium } from "playwright";
import fs from "node:fs";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { traces } = await server.ssrLoadModule("/tests/trace.ts");
const plan = traces();
await server.close();
console.log(plan.map(({ frames, ...o }) => ({ ...o, n: frames.length })));
if (process.env.TRACE) process.exit(0);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const offline = process.env.PORTABLE === "1";
const base = process.env.URL || "http://localhost:4173";
const errors = [],
  report = { offline, regions: [], errors };
page.on("pageerror", (e) => errors.push(String(e)));
page.on("requestfailed", (r) => errors.push(r.url()));
await page.addInitScript(() => {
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
  await page.waitForSelector("[data-do=new]", { state: "attached" });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  let n = 0;
  for (const [i, part] of plan.entries()) {
    await page.evaluate(() => window.resetKeys());
    await page.evaluate(
      (id) => document.querySelector("[data-do=" + id + "]").click(),
      i ? "next" : "new",
    );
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
    await page.waitForTimeout(260);
    const state = await page.evaluate(() => ({
      text: document.body.innerText,
      slot: JSON.parse(localStorage.getItem("sky.slot")),
    }));
    console.log(state.text.slice(0, 200), state.slot.flags);
    report.regions.push({
      name: part.name,
      duration: part.frames.length / 20,
      observed: state,
    });
    if (
      !state.text.includes(
        i === plan.length - 1 ? "THE ISLANDS RISE" : "ROUTE CLEAR",
      )
    ) {
      await page.screenshot({ path: "/tmp/failure.jpg" });
      throw Error("Incomplete " + i);
    }
    if (!offline && [0, 5, 10, 19].includes(i))
      await page.screenshot({
        path: "evidence/clear-" + [0, 5, 10, 19].indexOf(i) + ".jpg",
        quality: 90,
      });
  }
  await page.evaluate(() =>
    document.querySelector("[data-do=continue]").click(),
  );
  await page.waitForTimeout(350);
  if (!offline)
    await page.screenshot({ path: "evidence/12-levels.jpg", quality: 92 });
  report.replay = await page.locator('[data-do^="region:"]').count();
  if (
    errors.length ||
    report.replay !== plan.length ||
    !report.regions.at(-1).observed.slot.won
  )
    throw Error("Campaign failed runtime, completion or replay checks");
} finally {
  fs.writeFileSync(
    offline ? "evidence/campaign-offline.json" : "evidence/campaign.json",
    JSON.stringify(report, null, 2),
  );
  await browser.close();
}
