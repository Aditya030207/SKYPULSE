import { expect, it } from "vitest";
import { Journey, restore } from "../src/realm/journey";
import {
  contact,
  pages,
  restoreStory,
  landing,
  transmissions,
} from "../src/realm/story";
import { favor, takeFavor, deliverFavor } from "../src/realm/favors";
import { routes, indexOfRoute } from "../src/game/routes";
import { blank } from "../src/game/progress";
import { keys } from "../src/game/movement";
import { REALISM_CONFIG } from "../src/realism";
import { residentsPerWard } from "../src/realm/customs";
it("connects every giver to a reachable objective and expedition, exactly once", ({
  onTestFinished,
}) => {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  expect(pages.length).toEqual(routes.length);
  expect(transmissions).toHaveLength(pages.length);
  expect(new Set(pages.map((p) => p.city)).size).toEqual(9);
  const b = g.data.story;
  for (const [i, q] of pages.entries()) {
    expect(b.index).toBe(i);
    expect(indexOfRoute(b.route)).toBe(i);
    g.travel(q.city, q.giver !== 80);
    expect(g.mission?.kind).toBe("meet");
    const who = contact(g, q);
    expect(who.p.distanceTo(g.r.p)).toBeLessThan(15);
    g.r.p.copy(who.p);
    g.interact();
    expect(g.prompt).toBe("offer");
    g.prompt = undefined;
    b.taken = true;
    let kills = 0;
    while (g.mission?.kind === "hunt" && kills++ < 4) {
      const enemy = g.mobs[q.city].find((m) => m.p === g.mission!.point)!;
      expect(enemy).toBeDefined();
      g.fight.hit(enemy, 9999);
    }
    if (q.task === "seal") {
      expect(g.mission?.kind).toBe("seal");
      g.r.p.copy(landing(g, q));
      g.r.ground = undefined;
      g.tick(keys());
    }
    expect(g.mission?.kind).toBe("depart");
    g.r.p.copy(g.mission!.point);
    g.r.ground = undefined;
    g.tick(keys());
    expect(g.r.p.distanceTo(landing(g, q))).toBeLessThan(0.3);
    g.interact();
    expect(g.prompt).toBe("depart");
    b.away = true;
    expect(restoreStory(b)).toEqual(b);
    expect(g.complete()).toBe(false);
    const xp = g.data.profile.xp;
    if (i === pages.length - 1) b.route.won = true;
    else b.route.flags.push("cleared");
    expect(g.complete()).toBe(true);
    expect(g.complete()).toBe(false);
    expect(g.data.profile.xp - xp).toEqual(REALISM_CONFIG.life.reward);
    expect(restoreStory(b)).toEqual(b);
  }
  expect(g.mission).toBeUndefined();
  expect(b.index).toBe(20);
});
it("keeps old checkpoint keys, ignores stale story counters and preserves the finale", () => {
  const s = {
    ...blank(),
    region: 1,
    cp: 3,
    flags: ["board"],
    skills: ["Cable"],
  };
  const b = restore(null, JSON.stringify(s)).story;
  expect(b.route.cp).toBe(3);
  expect(b.away).toBe(true);
  expect(b.route.skills).toEqual(s.skills);
  expect(restoreStory({ ...b, index: 234 }).index).toEqual(indexOfRoute(s));
  expect(restoreStory(undefined, { ...s, won: true }).index).toBe(0);
  expect(
    restoreStory({ ...b, route: { ...s, flags: ["cleared"] } }).index,
  ).toBe(indexOfRoute(s) + 1);
});
it("does not require re-killing a drone after free roam", ({
  onTestFinished,
}) => {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  g.data.story.tracking = false;
  expect(g.mission).toBeUndefined();
  g.fight.hit(g.mobs[4][0], 9999);
  g.data.story.tracking = g.data.story.taken = true;
  expect(g.mission?.kind).toBe("depart");
  expect(g.data.profile.defeated).toContain("m40");
});
it("supports six local jobs in each city with one payout per trade, across reloads", ({
  onTestFinished,
}) => {
  const g = new Journey();
  onTestFinished(() => g.r.physics.dispose());
  for (let i = 0; i < 9; i++) {
    g.travel(i, true);
    for (let k = 0; k < 6; k++) {
      const n = g.people[residentsPerWard * i + k];
      expect(takeFavor(g, n)).toBeTruthy();
      const job = favor(g)!;
      expect(restore(JSON.stringify({ version: 1, ...g.data })).errand).toBe(
        n.id,
      );
      expect(deliverFavor(g)).toBe(false);
      if (n.role === 4 || n.role === 2)
        g.data.seals.push(i * 5 + (n.role === 2 ? 1 : 2));
      for (let j = 0; !favor(g)!.ready && j < 4; j++) {
        const enemy = g.mobs[i].find((m) => m.p === favor(g)!.point)!;
        g.fight.hit(enemy, 9999);
      }
      expect(favor(g)!.ready).toBe(true);
      g.r.p.copy(job.receiver.p);
      expect(deliverFavor(g)).toBe(true);
      expect(deliverFavor(g)).toBe(false);
      expect(takeFavor(g, n)).toBeUndefined();
      g.r.p.copy(g.district.ground.p);
    }
  }
  expect(g.data.favors).toHaveLength(54);
});
