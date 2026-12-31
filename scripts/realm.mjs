import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const offline = process.env.PORTABLE === "1";
const url = offline
  ? pathToFileURL("SKYPULSE.html").href
  : process.env.URL || "http://localhost:4173/";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  HTMLCanvasElement.prototype.requestPointerLock = undefined;
});
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 220));
});
page.on("pageerror", (error) => errors.push(error.message));
page.on("requestfailed", (request) => errors.push(request.url().slice(0, 150)));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
if (offline) await page.context().setOffline(true);
const clock = page.clock;
const click = (key) =>
  page
    .locator('[data-do="' + key + '"]')
    .evaluate((el) => el.click(), null, { timeout: 6500 });
const run = (ms) => clock.runFor(ms);
const snap = async (name) => {
  if (!process.env.URL && !offline)
    await page.screenshot({
      path: "evidence/" + name + ".jpg",
      quality: 93,
      animations: "disabled",
    });
};
const key = page.keyboard;
async function enter() {
  await page.goto(url);
  await page.waitForSelector("[data-do=kingdom]", { timeout: 15000 });
  await click("wander");
  await run(200);
  await page.waitForSelector("[data-do=roam]", { timeout: 12000 });
  await run(220);
}
const read = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("sky.realm")));
async function menu() {
  await key.press("Tab");
  await run(70);
  await page.waitForSelector(".isles", { timeout: 4500 });
}
async function firstSeal() {
  await key.down("w");
  for (const [hold, coast] of [
    [925, 900],
    [1360, 570],
  ]) {
    await key.down("e");
    await run(hold);
    if (hold === 925) {
      assert.match(await page.locator(".flightKeys").innerText(), /release/i);
      await snap("18-swing");
    }
    await key.up("e");
    await run(coast);
  }
  await key.down("Shift");
  await run(1450);
  await key.up("Shift");
  await key.up("w");
  await run(240);
  assert.ok((await read()).seals.includes(24));
}
try {
  await clock.install({ time: new Date("2026-01-01T10:00:00Z") });
  await clock.pauseAt(new Date("2026-01-01T10:00:02Z"));
  await enter();
  await snap("16-select");
  await click("roam");
  await run(540);
  await snap("17-capital");
  await firstSeal();
  await key.press("i");
  await run(125);
  assert.equal((await read()).profile.xp, 100);
  await snap("22-armory");
  for (const a of ["stat:3", "stat:4", "skin:1", "weapon:1", "wing:1"])
    await click(a);
  await click("roam");
  await run(100);
  await menu();
  await snap("19-atlas");
  await click("street");
  await run(440);
  await key.press("r");
  await page.evaluate(() =>
    dispatchEvent(new MouseEvent("mousedown", { button: 2 })),
  );
  await run(1320);
  await snap("23-prism");
  await key.down("w");
  await key.down("Shift");
  await run(825);
  await key.up("w");
  await key.up("Shift");
  await page.evaluate(() =>
    dispatchEvent(new MouseEvent("mouseup", { button: 2 })),
  );
  await page.evaluate(() =>
    dispatchEvent(new MouseEvent("mousedown", { button: 0 })),
  );
  await run(3300);
  await page.evaluate(() =>
    dispatchEvent(new MouseEvent("mouseup", { button: 0 })),
  );
  assert.ok((await read()).profile.defeated.includes("m45"));
  await menu();
  await click("street");
  await run(230);
  await key.down("ArrowRight");
  await run(967);
  await key.up("ArrowRight");
  await run(150);
  await snap("20-market");
  await menu();
  await click("choose");
  await run(350);
  await click("pick:1");
  await run(350);
  await snap("21-cael");
  await click("roam");
  for (const id of [0, 1, 2, 3, 5, 6, 7, 8]) {
    await menu();
    await click("travel:" + id);
    await run(185);
    assert.equal((await read()).ward, id);
    await key.down("w");
    await key.down("e");
    await run(550);
    await key.up("w");
    await key.up("e");
    assert.match(await page.locator(".flightKeys").innerText(), /release/i);
  }
  await menu();
  await click("leave");
  await run(90);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("sky.slot")),
    null,
  );
  await enter();
  assert.equal(
    await page
      .locator(".twins .chosen")
      .innerText()
      .then((t) => t.toLowerCase().includes("cael")),
    true,
  );
  await click("roam");
  await run(300);
  await menu();
  await click("leave");
  await run(100);
  await click("kingdom");
  await run(200);
  await page.waitForSelector("[data-do=roam]");
  await click("roam");
  await run(440);
  assert.match(await page.locator(".storyGoal").innerText(), /Idris/i);
  const result = await read();
  assert.equal(result.visits.length, 9);
  assert.equal(result.hero, 1);
  assert.equal(result.profile.xp, 550);
  assert.deepEqual(result.profile.stats, [0, 0, 0, 1, 1, 0]);
  assert.deepEqual(
    [result.profile.skin, result.profile.weapon, result.profile.wing],
    [1, 1, 1],
  );
  assert.deepEqual(result.seals, [24]);
  assert.deepEqual(errors, []);
  const report = {
    offline,
    errors,
    hero: "Cael",
    districts: result.visits.length,
    seal: result.seals[0],
    saved: result.ward,
    profile: result.profile,
    campaign: true,
  };
  console.log(report);
  if (!process.env.URL)
    fs.writeFileSync(
      "evidence/realm" + (offline ? "-offline" : "") + ".json",
      JSON.stringify(report, null, 2),
    );
} finally {
  if (errors.length) console.log(errors.slice(0, 4));
  await browser.close();
}
