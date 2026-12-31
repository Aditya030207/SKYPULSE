import { REALISM_CONFIG } from "./realism";
import { TraversalAudio } from "./realm/acoustics";
import type { Journey } from "./realm/journey";
import type { options } from "./game/progress";
import { V, clamp, flat } from "./game/movement";
const tones: Record<string, number[]> = {
  step: [105, 44, 0.064],
  jump: [180, 520, 0.23],
  double: [260, 810, 0.27],
  dash: [460, 79, 0.23],
  hook: [178, 1260, 0.16],
  release: [845, 358, 0.2],
  impact: [270, 70, 0.1],
  damage: [103, 29, 0.31],
  break: [171, 24, 0.48],
  slash: [540, 80, 0.13],
  fire: [764, 84, 0.18],
  enemy: [215, 45, 0.29],
  gem: [730, 1510, 0.32],
  success: [427, 1270, 0.51],
  warn: [540, 740, 0.18],
  thunder: [115, 24, 0.69],
  land: [88, 46, 0.12],
  hard: [112, 36, 0.22],
  ui: [568, 881, 0.06],
};
export class Mix {
  ctx?: AudioContext;
  buffers = new Map<string, AudioBuffer>();
  channels = new Map<string, GainNode>();
  pos = new V();
  yaw = 0;
  track = "home";
  active = false;
  wind = 0;
  realm?: Journey;
  private traversal?: TraversalAudio;
  constructor(public o: typeof options) {}
  async start() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      for (const effect of ["arc", "blade", "burst"]) this.load(effect);
      this.update();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }
  private pending = new Set<string>();
  private load(name: string) {
    const c = this.ctx;
    if (!c || this.pending.has(name)) return;
    this.pending.add(name);
    fetch("./assets/" + name + ".mp3")
      .then((r) => r.arrayBuffer())
      .then((data) => c.decodeAudioData(data))
      .then((buffer) => {
        if (["arc", "blade", "burst"].includes(name)) {
          this.buffers.set(name, buffer);
          return;
        }
        const src = c.createBufferSource(),
          gain = c.createGain();
        src.buffer = buffer;
        src.loop = true;
        src.connect(gain).connect(c.destination);
        gain.gain.value = 0;
        src.start();
        this.channels.set(name, gain);
        this.update();
      })
      .catch(() => console.warn("Unavailable track", name));
  }
  update() {
    const { o, ctx } = this;
    if (!ctx) return;
    if (o.master * o.music > 0) this.load(this.track);
    const city = this.active ? this.realm : undefined;
    if (city) this.traversal ??= new TraversalAudio(ctx);
    this.traversal?.update(
      city?.speed ?? 0,
      city?.r.p.y ?? 0,
      city?.cable.tension ?? 0,
      city ? o.ambient * o.master : 0,
      city ? o.effects * o.master : 0,
    );
    for (const [name, g] of this.channels) {
      const volume =
        name === "wind"
          ? city
            ? 0
            : o.ambient * (7 + this.wind)
          : name === this.track
            ? o.music * 0.57
            : 0;
      g.gain.setTargetAtTime(
        volume * o.master * (this.active ? 1 : 0.58),
        ctx.currentTime,
        0.22,
      );
    }
  }
  play(id: string, p?: V) {
    const { ctx: c, o } = this;
    if (!c || o.master * o.effects === 0) return;
    const [a, b, d] =
        id === "fire"
          ? REALISM_CONFIG.arsenal.tones[this.realm?.fight.lastWeapon ?? 0]
          : tones[id] || [190, 54, 0.47],
      t = c.currentTime,
      amp = c.createGain(),
      osc = c.createOscillator(),
      pan = c.createStereoPanner();
    const delta = p?.clone().sub(this.pos);
    pan.pan.value = delta
      ? clamp(delta.dot(flat(this.yaw + Math.PI / 2)) / 14, -1, 1)
      : 0;
    if (this.realm && this.active && (id === "hook" || id === "latch")) {
      this.traversal?.cue(
        id,
        o.master * o.effects,
        pan.pan.value,
        delta?.length() ?? 0,
      );
      if (id === "latch") return;
    }
    osc.type = [
      "step",
      "break",
      "slash",
      "thunder",
      "damage",
      "enemy",
      "dash",
    ].includes(id)
      ? "sawtooth"
      : "triangle";
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + d);
    const v =
      (o.effects * o.master * (id === "step" ? 0.042 : 0.19)) /
      (1 + (delta?.length() ?? 0) * 0.055);
    amp.gain.setValueAtTime(0.00001, t);
    amp.gain.linearRampToValueAtTime(v, t + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.00001, t + d);
    const key =
      id === "hook"
        ? "arc"
        : id === "slash"
          ? "blade"
          : ["break", "thunder", "Storm Burst", "Pulse Strike"].includes(id)
            ? "burst"
            : "";
    const sample = this.buffers.get(key);
    if (sample) {
      const src = c.createBufferSource(),
        mix = c.createGain();
      src.buffer = sample;
      mix.gain.value = v * 3.3;
      src.playbackRate.value =
        id === "thunder" ? 0.62 : id === "break" ? 1.4 : 1;
      src.connect(mix).connect(pan).connect(c.destination);
      src.start();
      if (id !== "hook") return;
    }
    osc.connect(amp).connect(pan).connect(c.destination);
    osc.start();
    osc.stop(t + d);
  }
}
