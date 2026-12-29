import { clamp } from "../game/movement";
import { REALISM_CONFIG } from "../realism";

const A = REALISM_CONFIG.audio;
export function acoustics(speed: number, metres: number, tension: number) {
  const v = clamp(speed / A.fullSpeed, 0, 1),
    height = clamp(metres / A.height, 0, 1);
  const blend = (lo: number, hi: number, t: number) => lo + (hi - lo) * t;
  return {
    airHz: blend(A.windLow, A.windHigh, v) + height * A.altitudeBoost,
    air: A.windFloor + A.windGain * v * v,
    cityHz: blend(A.cityHigh, A.cityLow, height),
    rumble: A.cityGain * blend(1, A.cityFloor, height),
    cableHz: blend(A.tensionLow, A.tensionHigh, v),
    strain: A.tensionGain * clamp(tension, 0, 1) * v,
  };
}

// Filtered noise beds share one short buffer. The game mixer owns the context
// and controls the ambient/effects buses, including pause and mute.
export class TraversalAudio {
  private noise: AudioBuffer;
  private air;
  private city;
  private cable;
  constructor(private ctx: BaseAudioContext) {
    this.noise = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * A.loopSeconds),
      ctx.sampleRate,
    );
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.air = this.bed("bandpass", A.windQ);
    this.city = this.bed("lowpass", A.rumbleQ);
    this.cable = this.bed("bandpass", A.tensionQ);
  }
  private bed(type: BiquadFilterType, q: number) {
    const c = this.ctx,
      src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain();
    src.buffer = this.noise;
    src.loop = true;
    filter.type = type;
    filter.Q.value = q;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(0, Math.random() * this.noise.duration);
    return (hz: number, amp: number) => {
      filter.frequency.setTargetAtTime(hz, c.currentTime, A.response);
      gain.gain.setTargetAtTime(amp, c.currentTime, A.response);
    };
  }
  update(
    speed: number,
    height: number,
    tension: number,
    ambient: number,
    effects: number,
  ) {
    const state = acoustics(speed, height, tension);
    this.air(state.airHz, state.air * ambient);
    this.city(state.cityHz, state.rumble * ambient);
    this.cable(state.cableHz, state.strain * effects);
  }
  cue(id: "hook" | "latch", gain: number, pan: number, range: number) {
    const c = this.ctx,
      t = c.currentTime;
    const panner = c.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(c.destination);
    const envelope = (volume: number, duration: number) => {
      const amp = c.createGain();
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(
        (volume * gain) / (1 + range * A.distance),
        t + A.attack,
      );
      amp.gain.exponentialRampToValueAtTime(0.00001, t + duration);
      amp.connect(panner);
      return amp;
    };
    if (id === "hook") {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter();
      src.buffer = this.noise;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(A.fireHigh, t);
      filter.frequency.exponentialRampToValueAtTime(A.fireLow, t + A.fireTime);
      src.connect(filter).connect(envelope(A.fireGain, A.fireTime));
      src.start(t);
      src.stop(t + A.fireTime);
    } else {
      // Inharmonic, rapidly decaying resonances of the metal catch.
      A.latchHz.forEach((hz, i) => {
        const osc = c.createOscillator(),
          duration = A.latchTime / (i + 1);
        osc.frequency.value = hz;
        osc.connect(envelope(A.latchGain / (i + 1), duration));
        osc.start(t);
        osc.stop(t + duration);
      });
    }
  }
}
