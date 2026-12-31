import { expect, it } from "vitest";
import { StreetLife } from "../src/realm/life";
import { buildKingdom, crowd } from "../src/realm/kingdom";
import { residentsPerWard } from "../src/realm/customs";
import { REALISM_CONFIG } from "../src/realism";

it("grounds every actor, pairs both directions, and keeps stalls off the roofs", () => {
  const map = buildKingdom(),
    people = crowd(),
    life = new StreetLife(people);
  for (const d of map.districts) {
    const local = people.slice(
      d.id * residentsPerWard,
      (d.id + 1) * residentsPerWard,
    );
    for (let t = 0; t < 23; t++) {
      life.update(d, t);
      const active = local.filter((n) => n.activity.partner >= 0);
      expect(active.length).toBe(50);
      for (const n of active) {
        const partner = people[n.activity.partner];
        if (
          n.p.y !== 0 ||
          partner.home !== d.id ||
          partner.activity.partner !== n.id ||
          (n.activity.carry && partner.activity.carry) ||
          (n.activity.speaking && !partner.activity.listening)
        )
          throw Error("Invalid partnership " + n.id);
        const block = d.houses.find(
          ({ base: b }) =>
            Math.abs(b.p.x - n.p.x) < b.w + 0.28 &&
            Math.abs(b.p.z - n.p.z) < b.d + 0.28,
        );
        if (block)
          throw Error("Street clipping " + n.id + " at " + n.p.toArray());
      }
    }
  }
});
it("passes the item only once and suspends the exchange during dialogue or combat", () => {
  const d = buildKingdom().districts[0],
    people = crowd(),
    life = new StreetLife(people),
    seller = people[84],
    buyer = people[10];
  life.update(d, 0);
  expect(seller.activity.carry).toBe(true);
  life.update(d, 4, buyer);
  expect(seller.activity.phase).toEqual(2.2);
  expect(seller.activity.speaking).toBe(false);
  seller.motion.brace = 1;
  life.update(d, 7);
  expect(buyer.activity.carry).toBe(false);
  seller.motion.brace = 0;
  life.update(d, 9.1);
  expect(seller.activity.carry).toBe(false);
  expect(buyer.activity.carry).toBe(true);
  expect(seller.activity.reach).toBeCloseTo(1);
  life.update(d, 13);
  expect(buyer.activity.carry).toBe(true);
  expect(buyer.p.distanceTo(seller.p)).toBeGreaterThan(
    REALISM_CONFIG.life.reach,
  );
});

it("lets people trade peacefully until the runner enters the court or fires first", async ({
  onTestFinished,
}) => {
  const { Journey } = await import("../src/realm/journey");
  const { keys } = await import("../src/game/movement");
  const g = new Journey(),
    k = keys();
  onTestFinished(() => g.r.physics.dispose());
  for (let id = 0; id < 9; id++) {
    g.travel(id, true);
    const guard = g.mobs[id][5];
    for (let j = 0; j < 400; j++) g.tick(k);
    expect(g.r.hp).toBe(100);
    expect(guard.phase).toBe("idle");
    g.r.p.z -= 11;
    g.tick(k);
    expect(guard.phase).not.toBe("idle");
    g.travel(id, true);
    g.fight.hit(guard, 10);
    g.tick(k);
    expect(guard.phase).not.toBe("idle");
  }
});
