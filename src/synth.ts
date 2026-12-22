// Plucked notes synthesised on the fly, for the stacking game and the keys on
// the 3D desk. The audio context is only made when the first note is asked
// for, which is always inside a tap or a key press.
export type Voice =
  | "toy"
  | "zither"
  | "lute"
  | "bell"
  | "gamelan"
  | "marimba"
  | "reed"
  | "flute"
  | "neon";
const voices: Record<
  Voice,
  {
    type: OscillatorNode["type"];
    partials: [number, number, number][];
    attack?: number;
    bend?: number;
    vibrato?: number;
  }
> = {
  toy: {
    type: "triangle",
    partials: [
      [1, 0.7, 0.7],
      [2, 0.15, 0.4],
    ],
  },
  // Koto, guzheng, gayageum, đàn tranh: a hard pluck that sings on
  zither: {
    type: "triangle",
    partials: [
      [1, 0.6, 1.5],
      [2, 0.28, 0.9],
      [3, 0.14, 0.5],
      [5, 0.05, 0.25],
    ],
    attack: 0.004,
    bend: 1.03,
  },
  // Guitar, oud, balalaika
  lute: {
    type: "sawtooth",
    partials: [
      [1, 0.26, 0.8],
      [2, 0.08, 0.4],
    ],
    attack: 0.004,
  },
  // Music box, church bells
  bell: {
    type: "sine",
    partials: [
      [1, 0.5, 1.8],
      [2.76, 0.2, 0.9],
      [5.4, 0.1, 0.5],
    ],
    attack: 0.003,
  },
  // Bronze keys that beat against each other
  gamelan: {
    type: "sine",
    partials: [
      [1, 0.45, 2.4],
      [1.012, 0.35, 2.2],
      [2.74, 0.18, 1.1],
      [5.3, 0.06, 0.4],
    ],
    attack: 0.004,
  },
  // Wooden bars: ranat, marimba
  marimba: {
    type: "sine",
    partials: [
      [1, 0.8, 0.5],
      [3.9, 0.22, 0.14],
    ],
    attack: 0.003,
  },
  // Accordion
  reed: {
    type: "square",
    partials: [
      [1, 0.13, 0.55],
      [1.008, 0.12, 0.55],
      [2, 0.05, 0.5],
    ],
    attack: 0.05,
  },
  flute: {
    type: "sine",
    partials: [
      [1, 0.6, 0.6],
      [2, 0.12, 0.5],
    ],
    attack: 0.06,
    vibrato: 5.4,
  },
  neon: {
    type: "sawtooth",
    partials: [
      [1, 0.16, 0.42],
      [1.006, 0.16, 0.42],
      [0.5, 0.12, 0.42],
    ],
    attack: 0.01,
  },
};

export function createSynth(volume = 0.2) {
  let audio: AudioContext | null = null;
  let out: GainNode | null = null;
  const ready = () => {
    if (!audio) {
      const Context =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Context) return null;
      audio = new Context();
      out = audio.createGain();
      out.gain.value = volume;
      out.connect(audio.destination);
    }
    if (audio.state === "suspended") void audio.resume();
    return audio;
  };
  // An instrument is a few partials, how fast they start and how long they
  // ring: [times the pitch, loudness, seconds]
  function play(voice: Voice, frequency: number, delay = 0) {
    const context = ready();
    if (!context || !out) return;
    const { type, partials, attack = 0.008, bend, vibrato } = voices[voice];
    const start = context.currentTime + delay;
    for (const [times, peak, length] of partials) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      const pitch = frequency * times;
      oscillator.frequency.setValueAtTime(pitch * (bend ?? 1), start);
      if (bend)
        oscillator.frequency.exponentialRampToValueAtTime(pitch, start + 0.09);
      if (vibrato) {
        const wave = context.createOscillator();
        const deep = context.createGain();
        wave.frequency.value = vibrato;
        deep.gain.value = pitch * 0.008;
        wave.connect(deep).connect(oscillator.frequency);
        wave.start(start);
        wave.stop(start + length);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain).connect(out);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
    }
  }
  return {
    ready,
    play,
    // A skin (low, a falling tone) or a shaker (high, noise)
    drum(pitch: number, delay = 0, length = 0.18, noisy = false) {
      const context = ready();
      if (!context || !out) return;
      const start = context.currentTime + delay;
      const gain = context.createGain();
      gain.gain.setValueAtTime(noisy ? 0.35 : 0.9, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      gain.connect(out);
      if (noisy) {
        const size = Math.ceil(context.sampleRate * length);
        const buffer = context.createBuffer(1, size, context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
        const source = context.createBufferSource();
        const filter = context.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.value = pitch;
        source.buffer = buffer;
        source.connect(filter).connect(gain);
        source.start(start);
        return;
      }
      const oscillator = context.createOscillator();
      oscillator.frequency.setValueAtTime(pitch * 2.2, start);
      oscillator.frequency.exponentialRampToValueAtTime(pitch, start + 0.05);
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
    },
    note(
      frequency: number,
      delay: number,
      length: number,
      type: "sine" | "triangle",
      peak: number,
    ) {
      const context = ready();
      if (!context || !out) return;
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain).connect(out);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
    },
    close() {
      void audio?.close();
      audio = null;
    },
  };
}
