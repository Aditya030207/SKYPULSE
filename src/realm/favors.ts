import { REALISM_CONFIG as cfg } from "../realism";
import { customs, residentsPerWard } from "./customs";
import type { Journey } from "./journey";
import { names, type Citizen } from "./kingdom";
import { trades } from "./life";

// One job per trade and city. The target is a reference into the persistent
// world, so clearing a roof before meeting its client still counts.
export function favor(g: Journey) {
  const { errand: id } = g.data;
  if (id < 0) return;
  const n = g.people[id],
    city = n.home,
    d = g.map.districts[city],
    here = g.district.id === city;
  const roster = g.mobs[city],
    job = n.role;
  const foe =
    job === 1
      ? roster[3]
      : job === 3
        ? roster[4]
        : job === 5
          ? roster.find((m) => m.species && m.hp > 0)
          : undefined;
  const hasSeal = job === 2 || job === 4;
  const site = job === 2 ? 1 : 2;
  const seal = hasSeal && !g.data.seals.includes(city * 5 + site);
  const target = foe && foe.hp > 0 ? foe : undefined;
  const receiver =
    g.people[
      city * residentsPerWard + (id % residentsPerWard === 84 ? 85 : 84)
    ];
  const ready = !target && !seal;
  const point = target
    ? here
      ? target.p
      : target.base.p.clone().add(target.start)
    : seal
      ? d.seals[site]
      : here
        ? receiver.p
        : d.ground.p
            .clone()
            .setZ(d.z + 44)
            .setX(d.x + (receiver.id % residentsPerWard === 84 ? -10 : 10));
  const label = target
    ? job === 5
      ? "Clear the " + customs[city].beast + " patrol"
      : "Disable the " + target.kind
    : seal
      ? "Recover the " + (job === 2 ? "eastern" : "southwest") + " seal"
      : "Meet " + receiver.name + " at the market stall";
  const close =
    ready &&
    here &&
    point.distanceTo(g.r.p) < cfg.life.talkRange &&
    g.canSpeak(point);
  const item = trades[city][0].toLowerCase();
  const request = [
    "Carry this " + item + " to the market.",
    "The sentinel shattered our last window. Bring down its shield and clear the roof.",
    "My herbs are wilting. Wake the seal above the eastern garden.",
    "A drone has the north avenue under fire. Clear the way for the porters.",
    "The southwest seal holds our records. Can you retrieve them?",
    "The ferry can’t dock with creatures on the loose. Clear the streets.",
  ][job];
  return {
    id,
    slot: city * 6 + job,
    client: n,
    receiver,
    point,
    ready,
    request,
    label,
    close,
    here,
    city,
    description: n.name + " · " + names[city] + " · " + label,
  };
}
export function takeFavor(g: Journey, n: Citizen) {
  const slot = n.home * 6 + n.role;
  if (g.data.errand !== -1 || g.data.favors.includes(slot)) return;
  g.data.errand = n.id;
  g.save();
  const job = favor(g)!;
  return (
    (job.ready && n.role !== 0
      ? "The route is clear. Please pass the news on."
      : job.request) +
    " " +
    job.label +
    ". Open J for directions."
  );
}
export function deliverFavor(g: Journey) {
  const f = favor(g);
  if (!f?.close) return false;
  g.speaking = f.receiver;
  g.dialogue = 3;
  g.data.errand = -1;
  g.data.favors.push(f.slot);
  g.reward(
    cfg.life.favorXP,
    f.receiver.name + " · Thank you for helping " + f.client.name,
  );
  g.sound("gem", g.r.p);
  return true;
}
