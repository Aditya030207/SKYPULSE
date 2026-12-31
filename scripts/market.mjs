import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = undefined;
  });
  await p.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await p.clock.pauseAt(new Date("2026-01-01T00:00:02Z"));
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("sky.realm")));
  const press = async (k) => {
    await p.keyboard.press(k);
    await p.clock.runFor(105);
  };
  const click = async (name) => {
    await p
      .locator('[data-do="' + name + '"]')
      .first()
      .evaluate((el) => el.click(), null, { timeout: 12000 });
    await p.clock.runFor(168);
  };
  const grab = async (n) => {
    if (process.env.CHECKDIR)
      await p.screenshot({
        path: process.env.CHECKDIR + "/" + n + ".jpg",
        quality: 94,
      });
  };
  const offline = process.env.PORTABLE === "1";
  if (offline) await p.context().setOffline(true);
  await p.goto(
    offline
      ? pathToFileURL("SKYPULSE.html").href
      : process.env.URL || "http://localhost:4173/",
  );
  await p.addStyleTag({
    content:
      "*{animation:none!important;transition:none!important}.mouseHint{display:none!important}",
  });
  await click("wander");
  await click("roam");
  await press("f");
  await press("f");
  assert.ok((await read()).errand >= 0);
  await press("j");
  await grab("courier");
  await press("j");
  await press("Tab");
  await click("street");
  await p.keyboard.down("a");
  await p.keyboard.down("s");
  await p.clock.runFor(730);
  await p.keyboard.up("s");
  await p.clock.runFor(395);
  await p.keyboard.up("a");
  await p.clock.runFor(410);
  await grab("market");
  assert.match(await p.locator(".flightKeys").innerText(), /deliver/i);
  assert.equal(await p.locator(".hostile.preparing").count(), 0);
  assert.equal(await p.locator(".overheard").count(), 1);
  await press("f");
  await grab("paid");
  const save = await read();
  console.log("favor result", save.errand, save.favors, save.profile.xp);
  assert.deepEqual(save.favors, [24]);
  assert.equal(save.errand, -1);
  await press("j");
  await click("toggleQuest");
  await press("Tab");
  await click("travel:4");
  await press("f");
  await click("accept");
  await press("j");
  await grab("journal");
  assert.equal((await read()).story.taken, true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
