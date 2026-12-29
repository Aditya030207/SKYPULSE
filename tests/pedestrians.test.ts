import { expect, it } from "vitest";
import { V } from "../src/game/movement";
import { expressionAt, blocksView } from "../src/realm/pedestrians";

it("protects the runner from passersby crossing the sightline", () => {
  const camera = new V(0, 1.8, 4),
    runner = new V(0, 0, 0);
  expect(blocksView(camera, runner, new V(0.25, 0, 3.7))).toBe(true);
  expect(blocksView(camera, runner, new V(0, 0, 2))).toBe(true);
  expect(blocksView(camera, runner, new V(0.91, 0, 1))).toBe(false);
  expect(blocksView(camera, runner, new V(0, 0, -1))).toBe(false);
  expect(blocksView(camera, runner, new V(0, 0, 6))).toBe(false);
});
it("keeps people underneath a high camera and on other levels", () => {
  expect(blocksView(new V(0, 8, 4), new V(0, 0, 0), new V(0, 0, 2))).toBe(
    false,
  );
  expect(blocksView(new V(0, 1, 0), new V(), new V(0, 3, 0))).toBe(false);
});
it("varies blink timing per resident and gives a talking face its own expression", () => {
  const t = 0.53 * 3.1;
  expect(expressionAt(0, t, false).blink).toBeCloseTo(1);
  expect(expressionAt(1, t, false).blink).toBe(0);
  expect(expressionAt(0, t, true).smile).toBeGreaterThan(
    expressionAt(0, t, false).smile,
  );
  for (let i = 0; i < 144; i++) expect(expressionAt(i, 0, false).blink).toBe(0);
});
