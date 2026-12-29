import { expect, it } from "vitest";
import { Game } from "../src/game/game";
import { blank } from "../src/game/progress";
import { deck, dt, keys, Runner } from "../src/game/movement";
import { Chase } from "../src/game/camera";

it("accepts a terminal tap just before landing, only on touchdown", ({
  onTestFinished,
}) => {
  const g = new Game(blank()),
    k = keys();
  onTestFinished(() => g.dispose());
  g.r.reset(g.decks[1]);
  g.r.ground = undefined;
  g.r.p.y += 0.95;
  g.r.v.y = -3;
  k.hit.add("use");
  g.tick(k);
  k.hit.clear();
  expect(g.has("relay")).toBe(false);
  for (let i = 0; i < 34; i++) g.tick(k);
  expect(g.has("relay")).toBe(true);
});

it("discards an early terminal tap on a long descent", ({ onTestFinished }) => {
  const g = new Game(blank()),
    k = keys();
  onTestFinished(() => g.dispose());
  g.r.reset(g.decks[1]);
  g.r.ground = undefined;
  g.r.p.y += 7;
  k.hit.add("use");
  g.tick(k);
  k.hit.clear();
  for (let i = 0; i < 110; i++) g.tick(k);
  expect(g.interact).toBe(true);
  expect(g.has("relay")).toBe(false);
});

it("brakes over a landing without cutting speed over a gap", ({
  onTestFinished,
}) => {
  const r = new Runner([deck(0, 0, 0, 14)]),
    k = keys();
  onTestFinished(() => r.physics.dispose());
  function glide(x: number) {
    r.p.set(x, 4, 0);
    r.v.set(0, -1, -20);
    for (let i = 0; i < 26; i++) r.tick(k, [], false);
    return r.speed;
  }
  expect(glide(0)).toBeLessThan(12);
  expect(glide(20)).toBeGreaterThan(15);
});

it("holds camera and runner on a drone during strafing and releases on grapple", ({
  onTestFinished,
}) => {
  const g = new Game(blank()),
    k = keys();
  onTestFinished(() => g.dispose());
  g.r.reset(g.decks[1]);
  k.down.add("left");
  k.hit.add("track");
  g.tick(k);
  k.hit.clear();
  for (let i = 0; i < 15; i++) g.tick(k);
  expect(g.fight.focus).toBe(g.map.mobs[0]);
  expect(k.yaw).toBeGreaterThan(0.3);
  expect(g.r.facing).toBeCloseTo(k.yaw);
  k.hit.add("grapple");
  g.tick(k);
  expect(g.track).toBe(false);
});

it("snaps the camera to a distant respawn on the first frame", ({
  onTestFinished,
}) => {
  const a = deck(0, 0, 0),
    b = deck(0, 20, -40);
  const r = new Runner([a, b]),
    k = keys(),
    c = new Chase();
  onTestFinished(() => r.physics.dispose());
  r.reset(a);
  c.follow(r, k, dt, 1);
  r.reset(b);
  c.follow(r, k, dt, 1);
  expect(c.chasePoint.z).toBeCloseTo(-40);
  expect(c.position.y).toBeGreaterThan(20);
});
