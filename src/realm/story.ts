import { blank, decode, type Save } from "../game/progress";
import { routes, indexOfRoute } from "../game/routes";
import { V } from "../game/movement";
import { REALISM_CONFIG as cfg } from "../realism";
import { names } from "./kingdom";
import { customs, residentsPerWard } from "./customs";
import type { Journey } from "./journey";

// Each page belongs to an existing expedition. Givers live at a tower or at
// a particular stall. Targets refer to durable world state, never respawns.
export const acts = [
  "The missing note",
  "A stolen sky",
  "The keeper’s lie",
  "Nine voices",
];
type Task =
  "drone" | "sentinel" | "beasts" | "guardian" | "seal" | "patrol" | "relay";
type Page = {
  city: number;
  giver: number;
  task: Task;
  site: number;
  line: string;
  discovery: string;
};
function page(
  city: number,
  giver: number,
  task: Task,
  site: number,
  line: string,
  discovery: string,
): Page {
  return { city, giver, task, site, line, discovery };
}
export const pages = [
  page(
    4,
    80,
    "drone",
    0,
    "Last night the bells rang eight times. There are nine islands. My sister Ily keeps the missing bell, and her scout just fired on me. Break its lock on the western roof. Its memory will take you to her relay.",
    "A voice cuts through the static. “Idris, the water is running uphill.” The recording ends with the sound of a foghorn.",
  ),
  page(
    0,
    80,
    "beasts",
    0,
    "I pulled a strip of Ily’s coat out of my beacon. A fog ray guards the inlet. Clear it, then follow the water through Ribbon Falls.",
    "A chain of white roots climbs the waterfall. Someone has spliced the roots into a power line.",
  ),
  page(
    3,
    84,
    "patrol",
    0,
    "I sold Ily seeds for her rooftop garden. The patrol has been clipping the roots every night. Take down its drone behind the palace, then follow the scouts into the canopy.",
    "The roots are carrying a distress call. A second signal is drowning it out, a heartbeat beneath the gardens.",
  ),
  page(
    3,
    80,
    "seal",
    1,
    "Press your hand to the seal above the eastern grove. I planted that tree with my mother. I know what its heartbeat should sound like.",
    "A memory blooms in the seal. Ily is alive. She is closing the gates herself.",
  ),
  page(
    5,
    80,
    "guardian",
    0,
    "She begged me to stop the ferries. I thought she had lost her nerve. Then the court guard attacked a boat full of children. Clear the court and open the orchard pass.",
    "The gatekeeper carried a cargo tag for nine empty engines. The signature is Ily’s.",
  ),
  page(
    2,
    80,
    "beasts",
    0,
    "A patrol ship left with those engines under cover of a swarm. Clear the scarabs from my streets. The ship’s recorder will tell us where it went.",
    "The recorder plays Ily’s order in her own voice. “Move every engine to the Crown before dawn.”",
  ),
  page(
    2,
    85,
    "seal",
    2,
    "I loaded that ship. The crates were warm and I heard people singing inside. Get the seal on the southwest roof. It has the crane codes.",
    "Inside the crane housing you find nine tuning forks. Each one answers to a different island.",
  ),
  page(
    7,
    80,
    "patrol",
    0,
    "That singing was a furnace alarm. The patrol behind my kiln has sealed the vents. Destroy it, then get the workers out of Smelter Row.",
    "The workers heard Ily arguing with the admiral. One of them hid a duplicate manifest in Dawnmarket.",
  ),
  page(
    5,
    84,
    "beasts",
    0,
    "Look at this ink. It turns red in a viper’s breath. Clear the nest by the south road and I’ll show you the hidden freight line.",
    "Two manifests, one signature. The admiral copied Ily’s orders and added a tenth destination. The Leviathan.",
  ),
  page(
    7,
    85,
    "guardian",
    0,
    "The admiral’s guard is holding the square. Break through, then bring down the blockade. Every minute it stands costs us another metre of sky.",
    "The air clears. Below the clouds a great metal spine coils around the islands’ anchor chains.",
  ),
  page(
    1,
    80,
    "beasts",
    0,
    "The Leviathan once held the islands steady in storms. Someone has turned its hunger for lightning against us. Drive off the moths and open the storm conduits.",
    "Through the conduit you hear a familiar voice counting the seconds between thunderclaps.",
  ),
  page(
    0,
    84,
    "sentinel",
    3,
    "Ily used that count to guide ships through the fog. A sentinel is jamming her signal on the southeast roof. Silence it and follow the paired dives.",
    "This time the message is clear. “I locked the bells so it couldn’t hear us.”",
  ),
  page(
    6,
    80,
    "beasts",
    0,
    "The beast hunts by sound. My drakes can hear it too. Put them to rest before we reconnect the conductors in the rift.",
    "The last conductor lights up a path down to the keel. There is a single set of footprints in the ash.",
  ),
  page(
    7,
    80,
    "beasts",
    0,
    "I know those boot marks. She went below with a cracked wing. Clear the hounds, then take the updraft back out. Bring her home.",
    "You find Ily in the turbine room. She has been holding the regulator closed for three days. You carry her back to Rosewater.",
  ),
  page(
    8,
    84,
    "beasts",
    0,
    "Ily is sleeping. She left a drawing of two shields under her cup. Clear the wisps around the baths and slip through the eye of the storm.",
    "The shields fall. Beneath them lies a brass plaque. The islands were built to share their power. The Crown has been taking it all.",
  ),
  page(
    8,
    80,
    "seal",
    0,
    "We can give the power back. Ily taught me the first note. Find its seal on the northwest roof, then unbar the ivory causeway.",
    "The palace opens. Eight voices answer the first note. The ninth is a child humming in High Aurel.",
  ),
  page(
    4,
    85,
    "seal",
    4,
    "That child is my son. He hears the old sun tower in his dreams. Take the palace seal up to the light and wake the stairs.",
    "Sunlight through the tower turns the stolen power into nine beams. Three are still trapped in glass.",
  ),
  page(
    1,
    84,
    "drone",
    2,
    "Three bells can free the beams. The drone above the southwest roof knows their pitch. Follow its signal to the choir.",
    "The bells sing together. Beneath the noise you hear the admiral calling for help. His own guard has turned on him.",
  ),
  page(
    6,
    85,
    "guardian",
    0,
    "I could leave him to his machines. Ily wouldn’t. Free our court, then break the royal guard’s hold on the throne.",
    "The admiral hands over the last fork. “I wanted one city that could never fall.” Outside, his city is falling with the rest.",
  ),
  page(
    4,
    80,
    "relay",
    4,
    "My sister is here. She can ring the ninth bell, but you must free the anchors first. Meet her signal on the palace terrace. Break the siphons. Leave the heart alive.",
    "Ily pulls the rope. Nine bells ring, one after another. The Leviathan unwinds and lifts the islands into the morning. For the first time in years the ferries leave without an escort.",
  ),
];
export type Story = {
  index: number;
  taken: boolean;
  away: boolean;
  tracking: boolean;
  route: Save;
};
export function restoreStory(input: unknown, old?: Save): Story {
  const value = input as Partial<Story> | undefined;
  const route =
    decode(JSON.stringify(value?.route)) ??
    (old && !old.won ? structuredClone(old) : blank());
  const index = indexOfRoute(route);
  const migrated = !value && !!old && !old.won;
  const completed = route.flags.includes("cleared") || route.won;
  const book = {
    index,
    taken: migrated || value?.taken === true,
    away: migrated || value?.away === true,
    tracking: value?.tracking !== false,
    route,
  };
  if (completed) finishPage(book);
  if (!book.taken) book.away = false;
  return book;
}
export function finishPage(b: Story) {
  if (!pages[b.index] || !(b.route.flags.includes("cleared") || b.route.won))
    return false;
  b.index++;
  b.taken = b.away = false;
  b.tracking = true;
  const next = routes[b.index];
  if (next)
    b.route = {
      ...b.route,
      region: next.region,
      slot: next.slot,
      unlocked: b.index,
      cp: 0,
      flags: [],
      won: false,
    };
  return true;
}
export function contact(g: Journey, page: Page) {
  return g.people[page.city * residentsPerWard + page.giver];
}
export function jobTitle(g: Journey, page: Page) {
  const n = contact(g, page);
  return n.name + " · " + n.job;
}
export function landing(g: Journey, q: Page) {
  const d = g.map.districts[q.city];
  // The beacon is always on solid ground, even if the last foe died in flight.
  if (q.task === "guardian") return new V(d.x, 0, d.z + 22);
  if (q.task === "patrol") return new V(d.x, 0, d.z - 91);
  if (q.task === "beasts") return new V(d.x, 0, d.z + 70);
  return d.seals[q.site].clone().add(new V(0, -1.9, 0));
}
export function objective(g: Journey) {
  const b = g.data.story,
    q = pages[b.index];
  if (!q) return;
  const d = g.map.districts[q.city],
    npc = contact(g, q),
    ward = customs[q.city],
    here = g.district.id === q.city;
  const step = (
    kind: "meet" | "hunt" | "seal" | "depart",
    point: V,
    label: string,
  ) => {
    const distance = point.distanceTo(g.r.p);
    return {
      kind,
      point,
      label,
      distance,
      city: q.city,
      here,
      close:
        here &&
        distance <
          (kind === "meet" ? cfg.life.talkRange : cfg.life.beaconRange) &&
        (kind !== "meet" || g.canSpeak(point)),
    };
  };
  if (g.route)
    return step(
      "depart",
      g.route.goal,
      g.current ? "Ride the current" : g.route.objective[1],
    );
  if (!b.taken) {
    const point = here
      ? npc.p
      : q.giver === 80
        ? d.gate.p
        : new V(d.x, 0, d.z + 44);
    return step(
      "meet",
      point,
      "Meet " + npc.name + (q.giver === 80 ? " at the gate" : " in the market"),
    );
  }
  if (!b.away) {
    if (q.task === "seal" && !g.data.seals.includes(q.city * 5 + q.site))
      return step("seal", d.seals[q.site], "Recover the sky seal");
    const targets = g.mobs[q.city];
    const mob =
      q.task === "beasts"
        ? targets.find((m) => m.hp > 0 && m.species)
        : q.task === "drone" || q.task === "sentinel"
          ? targets[q.site]
          : q.task === "guardian"
            ? targets[5]
            : q.task === "patrol"
              ? targets[4]
              : undefined;
    if (mob && mob.hp > 0) {
      const left = targets.filter((m) => m.species && m.hp > 0).length;
      return step(
        "hunt",
        here ? mob.p : mob.base.p.clone().add(mob.start),
        "Defeat " +
          (mob.species
            ? ward.beast + (ward.count > 1 ? " · " + left + " left" : "")
            : mob.kind),
      );
    }
  }
  return step(
    "depart",
    landing(g, q),
    (b.away ? "Rejoin " : "Ride current · ") + routes[b.index].name,
  );
}
export function chapterTitle(b: Story) {
  return acts[Math.floor(b.index / 5)] ?? "The bells of home";
}
export function questLabel(g: Journey) {
  const o = objective(g);
  return o ? names[o.city] + " · " + o.label : "All nine bells restored";
}

// A second beat at the field gate. It responds to what the player has
// already done, including places cleared before taking a request.
export const transmissions = [
  "The drone’s last image shows Ily crossing a broken bridge. The relay beyond it is still broadcasting. Your city wings can’t draw power there until you restart the relay.",
  "A foghorn sounds inside the falls. In the sudden quiet you hear the answer coming from above the water.",
  "The patrol’s route is etched into its flight recorder. It circles the same trees every night, even in the dark.",
  "There is a pulse under your palm. Sunlight runs down the trunk and the whole garden begins to move.",
  "A ferry drifts out of the court. The deck is empty except for nine sets of chains and a trail of apple blossoms.",
  "A hook catches the rail of the last departing ship. Its engines are running, but nobody answers the radio.",
  "The crane unlocks. A steel cradle rises through the clouds carrying something that sounds like a choir.",
  "Heat pours through the open vent. Three knocks come from the other side of a furnace door. Then three more.",
  "A line of red ink runs across the page. It traces a broken rail all the way to the admiral’s freight yard.",
  "The square is quiet. Far overhead a searchlight sweeps across the blockade and the laden ships behind it.",
  "The orrery stops. Its shadow points straight into the storm. One conductor is still glowing.",
  "Two silver paths emerge beneath the fog. Each flashes in time with the numbers Ily whispered.",
  "A spark jumps from the last drake’s scales. The same violet light burns at the bottom of the rift.",
  "One boot print turns away from the others. The turbine above it still spins. Someone is keeping it alive.",
  "Ily’s sketch unfolds in the wind. For a moment the eye of the storm looks exactly like the circle on the page.",
  "The first note lifts the water from the baths. A line of white stone appears where the pool used to be.",
  "A child hums three notes. High above you the tower answers, one stair at a time.",
  "The flight log spells out three notes. When you play the first, something inside the choir tower knocks back.",
  "The court gates fold inward. The admiral is somewhere beyond the throne, calling for help on a dead channel.",
  "Ily’s voice comes through without a trace of static. “Wait for my ninth note. When you see the heart, end the drain. I’ll bring you home.”",
];
