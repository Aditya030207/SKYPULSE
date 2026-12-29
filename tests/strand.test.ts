import { it, expect } from "vitest";
import { Strand } from "../src/art/strand";
import { V } from "../src/game/movement";

it("holds segment lengths without kinks through gusts, slow frames and a reset", () => {
  const strand = new Strand(22, 1.22, 2.1, false);
  let minimum = 1;
  for (let i = 0; i < 280; i++) {
    const wind = new V(
      Math.sin(i * 0.1) * 1.5,
      i < 80 ? -0.95 : 0.54,
      i < 80 ? 0.55 : 1.5,
    );
    const p = strand.step(
      i % 8 === 0 ? 0.087 : 1 / 60,
      wind,
      i / 60,
      0.69,
      i === 0 || i === 120,
    );
    expect(p[0].lengthSq()).toBe(0);
    for (let j = 1; j < p.length; j++) {
      const seg = p[j].clone().sub(p[j - 1]);
      expect(seg.length()).toBeCloseTo(1.22 / 22, 6);
      if (j > 1)
        minimum = Math.min(
          minimum,
          seg.normalize().dot(
            p[j - 1]
              .clone()
              .sub(p[j - 2])
              .normalize(),
          ),
        );
    }
  }
  expect(minimum).toBeGreaterThan(0.79);
});
