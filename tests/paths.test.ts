import { it, expect } from "vitest";
import { crowd, walk, buildKingdom } from "../src/realm/kingdom";
import { residentsPerWard } from "../src/realm/customs";
it("keeps residents out of the masonry along sampled routes", () => {
  const map = buildKingdom(),
    hits = new Set<string>();
  for (const n of crowd()) {
    const d = map.districts[n.home];
    for (let t = 0; t < 780; t += 2.1) {
      walk(n, d, t);
      if (n.id % residentsPerWard !== 80 && n.p.y !== 0)
        hits.add("above street");
      for (const { base: b, top } of d.houses) {
        const h = n.p.y === b.p.y ? top : b;
        if (
          h &&
          n.p.y < h.p.y &&
          Math.abs(h.p.x - n.p.x) < h.w + 0.2 &&
          Math.abs(h.p.z - n.p.z) < h.d + 0.2
        ) {
          hits.add(
            [
              n.id % residentsPerWard < 21
                ? "central"
                : n.id % residentsPerWard < 80
                  ? "streets"
                  : n.id % residentsPerWard < 98
                    ? "market"
                    : n.id % residentsPerWard < 112
                      ? "boulevard"
                      : "avenue",
              h.p.x - d.x,
              h.p.z - d.z,
            ].join(","),
          );
        }
      }
    }
  }
  expect([...hits]).toEqual([]);
});
