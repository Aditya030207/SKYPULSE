import { REALISM_CONFIG } from "../realism";
import { residentsPerWard } from "./customs";
import type { Citizen, District } from "./kingdom";

const L = REALISM_CONFIG.life;
export const trades = [
  [
    "Signal oil",
    "How far can that lamp throw?",
    "To the third pier, even in fog.",
  ],
  [
    "Star chart",
    "Which star points home?",
    "The blue one, just above the abbey.",
  ],
  ["Clock spring", "Can you fix this gear?", "Two teeth gone. Try this one."],
  [
    "Root cutting",
    "Does this one need sunlight?",
    "Just mist. Leave the roots bare.",
  ],
  [
    "Sealed letter",
    "A letter for the bell tower?",
    "Take it straight to the keeper.",
  ],
  ["Silk spool", "How do you get that red?", "Madder root and a little ash."],
  [
    "Quartz prism",
    "Can you cut it along the seam?",
    "Hold it up. See the violet line?",
  ],
  [
    "Fire brick",
    "Is it cool enough to carry?",
    "Use the tongs. The core is warm.",
  ],
  ["Lotus bulb", "When will it bloom?", "On the first night it rains."],
] as const;
const chatter = [
  ["Did you hear the bell last night?", "I heard the echo twice."],
  ["The ferry’s late again.", "I’ll walk with you to the bridge."],
  ["Which way to the roof gardens?", "Up the steps past the lanterns."],
  ["Still on the night watch?", "Until the last ship comes in."],
  ["That storm missed us by a hair.", "My windows are still rattling."],
  ["Have you seen the runner?", "Look up. There, above the towers!"],
  ["Back before dusk?", "Save me a seat by the fountain."],
  ["I kept your place in the queue.", "I owe you one."],
];
const work = [
  ["Lift the wick a little.", "Now I can see the far pier."],
  ["Mark the orbit here.", "That puts the eclipse at dawn."],
  ["Hold the wheel steady.", "One more tap. There!"],
  ["Water the young shoots first.", "These roots are starting to take."],
  ["Watch the east gate.", "I’ll check the west."],
  ["Pull the seam tight.", "That’s the last sail."],
  ["Steady the prism.", "I can see the fault now."],
  ["Pass the hammer.", "Mind the flying sparks."],
  ["A little more water.", "Look, a new leaf!"],
];
export type Routine = "trade" | "craft" | "chat" | "courier";
export class Activity {
  direction = 0;
  receiver = false;
  partner = -1;
  kind: Routine = "chat";
  line = "";
  listening = false;
  speaking = false;
  reach = 0;
  gesture = 0;
  carry = false;
  busy = false;
  tool = false;
  working = 0;
  phase = 0;
  clear() {
    this.partner = -1;
    this.line = "";
    this.reach = this.gesture = this.working = this.phase = 0;
    this.busy = this.speaking = this.listening = this.carry = this.tool = false;
  }
}
type Pair = {
  a: Citizen;
  b: Citizen;
  kind: Routine;
  x: number;
  z: number;
  dx: number;
  dz: number;
  travel: number;
  clock: number;
  round: number;
};
const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const facing = (a: Citizen, b: Citizen) =>
  Math.atan2(a.p.x - b.p.x, a.p.z - b.p.z);
// A single shared clock owns both actors and the item. The resident receiving
// the parcel can't leave until the seller has actually handed it over.
export class StreetLife {
  private wards: Pair[][] = [];
  private last = -1;
  private current = -1;
  constructor(people: Citizen[]) {
    for (let id = 0; id < 9; id++) {
      const roster: Pair[] = [];
      const pair = (
        one: number,
        two: number,
        kind: Routine,
        x: number,
        z: number,
        dx: number,
        dz: number,
        travel: number,
        start: number,
      ) => {
        const a = people[id * residentsPerWard + one],
          b = people[id * residentsPerWard + two];
        roster.push({
          a,
          b,
          kind,
          x,
          z,
          dx,
          dz,
          travel,
          clock: start,
          round: 0,
        });
      };
      for (let i = 0; i < 10; i++) {
        const sign = i % 2 ? 1 : -1;
        pair(
          84 + i,
          10 + i,
          "trade",
          sign * (10 + Math.floor(i / 2) * 5.7),
          44,
          0,
          -1,
          5.1 + (i % 3) * 0.48,
          (i * 2.23 + 2.2) % 14,
        );
      }
      pair(0, 1, "chat", -4.2, 34, 1, 0, 3.15, 1.1);
      pair(2, 3, "courier", 5.7, 35.8, -1, 0, 3.85, 3.5);
      pair(4, 5, "craft", 12.1, 37.7, 1, 0, 0, 2.9);
      pair(6, 7, "craft", -12.1, 37.7, -1, 0, 0, 6.4);
      pair(8, 9, "chat", 3, 25, 1, 0, 2.6, 5.2);
      // Smaller workshops off the main court, on pedestrian strips alongside
      // the 44 m street grid. Never put a workstation on a rooftop.
      for (let j = 0; j < 10; j++) {
        const x = (j % 2 ? 1 : -1) * (j < 6 ? 44 : 132);
        pair(
          22 + j * 2,
          23 + j * 2,
          j % 3 === 0 ? "craft" : j % 3 === 1 ? "courier" : "chat",
          x + (j % 2 ? 3 : -3),
          [-112, -112, -64, -64, 65, 65, -23, -23, 108, 108][j],
          0,
          1,
          j % 3 === 0 ? 0 : 6.4,
          (id * 3 + j * 1.39) % 12,
        );
      }
      this.wards.push(roster);
    }
  }
  update(d: District, time: number, talking?: Citizen) {
    const elapsed = this.current === d.id ? Math.max(0, time - this.last) : 0;
    this.last = time;
    this.current = d.id;
    for (const p of this.wards[d.id]) {
      const { a, b, kind, travel, dx, dz } = p,
        H = a.activity,
        G = b.activity;
      H.clear();
      G.clear();
      H.receiver = false;
      G.receiver = true;
      H.kind = G.kind = kind;
      H.partner = b.id;
      G.partner = a.id;
      const span = L.transaction + (2 * travel) / L.pace;
      const paused =
        talking === a ||
        talking === b ||
        a.motion.brace > 0.22 ||
        b.motion.brace > 0.22;
      if (!paused) p.clock += elapsed;
      if (p.clock >= span) {
        p.round += Math.floor(p.clock / span);
        p.clock %= span;
      }
      const t = p.clock,
        away = t - L.transaction,
        dist =
          away <= 0 ? 0 : Math.min(away * L.pace, 2 * travel - away * L.pace);
      a.p.set(d.x + p.x, 0, d.z + p.z);
      b.p.set(a.p.x + dx * (L.reach + dist), 0, a.p.z + dz * (L.reach + dist));
      a.rotation = H.direction = facing(a, b);
      b.rotation = G.direction = facing(b, a);
      a.stride = b.stride = null;
      if (dist > 0.001 && !paused) {
        b.stride = away * L.pace;
        if (away * L.pace < travel) b.rotation += Math.PI;
      }
      H.phase = G.phase = t;
      const hand = kind === "trade" || kind === "courier";
      if (hand) {
        H.carry = t >= L.greeting && t < L.handover;
        G.carry = t >= L.handover && t < L.transaction + travel / L.pace;
      }
      H.tool = kind === "craft";
      if (paused || t >= L.transaction) continue;
      H.busy = G.busy = true;
      const exchange =
        ease((t - L.greeting) / 1.65) * ease((L.handover + 1.95 - t) / 1.43);
      if (hand) H.reach = G.reach = exchange;
      if (kind === "craft") H.working = exchange;
      const speaker = t < 3.32 ? G : H,
        listener = speaker === G ? H : G;
      const index = (d.id + a.id + p.round) % chatter.length;
      const lines =
        kind === "craft"
          ? work[d.id]
          : kind === "trade"
            ? trades[d.id].slice(1)
            : kind === "courier"
              ? ["For the next ferry?", "I’ll get it there."]
              : chatter[index];
      if (t > 0.48 && t < 6.68) {
        speaker.line = lines[speaker === H ? 1 : 0];
        speaker.speaking = listener.listening = true;
        speaker.gesture =
          (0.57 + 0.4 * Math.sin((t - 0.48) * 4)) *
          ease((t - 0.48) * 3) *
          ease((6.68 - t) * 3);
      }
    }
  }
}
