import { clamp } from "../worldKit";

// All that is heard in LAI CITY is worked out on the spot: the engine, steps
// and bumps, the sea, and a radio with three stations that compose as they go.

export type Noise =
  | "step"
  | "jump"
  | "land"
  | "door"
  | "crash"
  | "horn"
  | "yelp"
  | "pick"
  | "good"
  | "bad"
  | "ring"
  | "shutter"
  | "win"
  | "tick"
  | "woof"
  | "boom"
  | "taiko"
  | "gong"
  | "pop"
  | "shake";
export type Station = { id: string; name: string; bpm: number };
export const stations: readonly Station[] = [
  { id: "sunset", name: "LAI FM 98.1 · SUNSET DRIVE", bpm: 100 },
  { id: "java", name: "JAVA CAFÉ 92.4 · LO-FI", bpm: 76 },
  { id: "mile", name: "LAST MILE 106.7 · PIANO", bpm: 66 },
];
export type Sound = ReturnType<typeof makeSound>;

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

// What the garbage truck plays in Taiwan: the beginning of Beethoven's "Für
// Elise", as notes and eighths of a beat
const ELISE = [
  [76, 1],
  [75, 1],
  [76, 1],
  [75, 1],
  [76, 1],
  [71, 1],
  [74, 1],
  [72, 1],
  [69, 3],
  [60, 1],
  [64, 1],
  [69, 1],
  [71, 3],
  [64, 1],
  [68, 1],
  [71, 1],
  [72, 3],
  [64, 1],
  [76, 1],
  [75, 1],
  [76, 1],
  [75, 1],
  [76, 1],
  [71, 1],
  [74, 1],
  [72, 1],
  [69, 3],
  [60, 1],
  [64, 1],
  [69, 1],
  [71, 3],
  [64, 1],
  [72, 1],
  [71, 1],
  [69, 4],
  [0, 3],
];

export function makeSound() {
  let audio: AudioContext | null = null;
  let out: GainNode;
  let music: GainNode;
  let effects: GainNode;
  let hiss: AudioBuffer;
  let motor: {
    a: OscillatorNode;
    b: OscillatorNode;
    filter: BiquadFilterNode;
    gain: GainNode;
  } | null = null;
  let sea: GainNode;
  let pour: { gain: GainNode; filter: BiquadFilterNode };
  let on = true;
  let station = -1;
  let next = 0;
  let beat = 0;
  let timer = 0;
  let stepped = 0;
  const truck = { next: 0, note: 0 };
  const ears = { x: 0, z: 0, yaw: 0 };

  // Only ever called from a press of something
  const wake = () => {
    if (audio) {
      if (audio.state === "suspended") void audio.resume();
      return;
    }
    if (!window.AudioContext) return;
    audio = new AudioContext();
    const squash = audio.createDynamicsCompressor();
    out = audio.createGain();
    out.gain.value = on ? 0.8 : 0;
    out.connect(squash).connect(audio.destination);
    music = audio.createGain();
    music.gain.value = 0.34;
    music.connect(out);
    effects = audio.createGain();
    effects.gain.value = 0.7;
    effects.connect(out);
    hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Waves, or the hum of the town
    const wash = audio.createBufferSource();
    wash.buffer = hiss;
    wash.loop = true;
    const low = audio.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 480;
    sea = audio.createGain();
    sea.gain.value = 0.02;
    wash.connect(low).connect(sea).connect(effects);
    // Rain on the street, or on a roof
    const gain = audio.createGain();
    gain.gain.value = 0;
    const thin = audio.createBiquadFilter();
    thin.type = "highpass";
    thin.frequency.value = 380;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 7000;
    wash.connect(thin).connect(filter).connect(gain).connect(effects);
    pour = { gain, filter };
    wash.start();
    timer = window.setInterval(compose, 90);
  };

  const tone = (
    to: AudioNode,
    note: number,
    at: number,
    long: number,
    loud: number,
    type: OscillatorNode["type"],
    bright = 2400,
    attack = 0.01,
    bend = 0,
  ) => {
    if (!audio) return;
    const voice = audio.createOscillator();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(hz(note), at);
    if (bend)
      voice.frequency.exponentialRampToValueAtTime(hz(note + bend), at + long);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(bright, at);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(120, bright * 0.35),
      at + long,
    );
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    voice.connect(filter).connect(gain).connect(to);
    voice.start(at);
    voice.stop(at + long + 0.05);
  };
  const burst = (
    to: AudioNode,
    at: number,
    long: number,
    loud: number,
    pitch: number,
    type: BiquadFilterNode["type"] = "bandpass",
    wide = 0.8,
  ) => {
    if (!audio) return;
    const source = audio.createBufferSource();
    source.buffer = hiss;
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = pitch;
    filter.Q.value = wide;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(filter).connect(gain).connect(to);
    source.start(at, Math.random());
    source.stop(at + long);
  };
  const kick = (at: number, loud = 0.9) =>
    tone(music, 45, at, 0.22, loud, "sine", 900, 0.004, -20);

  // A few bars ahead at a time: chords go round, the melody makes itself up
  const chords = [
    [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [48, 55, 64, 67],
      [55, 59, 62, 69],
    ],
    [
      [50, 57, 60, 65],
      [55, 59, 65, 69],
      [48, 55, 59, 64],
      [57, 60, 64, 67],
    ],
    [
      [48, 55, 60, 64],
      [55, 59, 62, 67],
      [57, 60, 64, 69],
      [53, 57, 60, 65],
    ],
  ];
  const compose = () => {
    if (!audio || station < 0 || !on || audio.state !== "running") return;
    if (next < audio.currentTime) next = audio.currentTime + 0.06;
    const { bpm } = stations[station];
    const half = 60 / bpm / 2;
    while (next < audio.currentTime + 0.35) {
      const chord = chords[station][Math.floor(beat / 8) % 4];
      const k = beat % 8;
      const swing = station === 1 && k % 2 ? half * 0.22 : 0;
      const at = next + swing;
      if (station === 0) {
        if (k % 2 === 0) kick(at, 0.85);
        if (k === 2 || k === 6) burst(music, at, 0.2, 0.5, 1900);
        burst(music, at + half / 2, 0.05, 0.16, 8000, "highpass");
        tone(music, chord[0] - 12, at, half * 0.95, 0.34, "sawtooth", 520);
        if (k === 0)
          for (const note of chord)
            for (const off of [-0.06, 0.06])
              tone(
                music,
                note + 12 + off,
                at,
                half * 8,
                0.05,
                "sawtooth",
                1700,
                0.3,
              );
        if (Math.random() < 0.55)
          tone(
            music,
            chord[Math.floor(Math.random() * 4)] + 24,
            at,
            half * 1.6,
            0.1,
            "square",
            2800,
          );
      } else if (station === 1) {
        if (k === 0 || k === 5) kick(at, 0.7);
        if (k === 4) burst(music, at, 0.16, 0.34, 1500);
        if (k % 2) burst(music, at, 0.04, 0.09, 7000, "highpass");
        if (k === 0 || k === 3)
          for (const note of chord)
            tone(
              music,
              note + 12,
              at + Math.random() * 0.02,
              half * 3.4,
              0.11,
              "triangle",
              1300,
              0.02,
            );
        if (k === 0)
          tone(music, chord[0] - 12, at, half * 3, 0.36, "sine", 500);
        if (Math.random() < 0.3)
          tone(
            music,
            chord[1 + Math.floor(Math.random() * 3)] + 24,
            at,
            half * 2.4,
            0.1,
            "sine",
            2400,
          );
      } else {
        tone(
          music,
          chord[[0, 2, 1, 3, 2, 1, 3, 2][k]] + (k > 3 ? 12 : 0),
          at,
          half * 4,
          0.24,
          "triangle",
          2200,
          0.006,
        );
        if (k === 0)
          tone(music, chord[0] - 12, at, half * 8, 0.26, "triangle", 900, 0.01);
        if (k % 4 === 2 && Math.random() < 0.7)
          tone(
            music,
            chord[Math.floor(Math.random() * 4)] + 24,
            at,
            half * 5,
            0.13,
            "sine",
            3000,
          );
      }
      next += half;
      beat++;
    }
  };

  const play = (what: Noise, loud = 1, from?: { x: number; z: number }) => {
    if (!audio || !on) return;
    if (from)
      loud *= clamp(1 - Math.hypot(from.x - ears.x, from.z - ears.z) / 60);
    if (loud < 0.02) return;
    const t = audio.currentTime;
    const to = effects;
    switch (what) {
      case "step":
        return burst(to, t, 0.07, 0.16 * loud, 420 + Math.random() * 260);
      case "jump":
        return tone(to, 60, t, 0.18, 0.12, "sine", 1800, 0.01, 7);
      case "land":
        return (
          burst(to, t, 0.24, 0.6, 180, "lowpass"),
          tone(to, 40, t, 0.2, 0.4, "sine", 600, 0.004, -8)
        );
      case "door":
        return (
          burst(to, t, 0.12, 0.5, 260, "lowpass"),
          burst(to, t + 0.02, 0.05, 0.3, 1500)
        );
      case "crash":
        return (
          burst(to, t, 0.4, 0.9 * loud, 700, "lowpass"),
          burst(to, t + 0.02, 0.5, 0.35 * loud, 3200)
        );
      case "horn":
        return (
          tone(to, 65, t, 0.45, 0.18 * loud, "square", 1500),
          tone(to, 69, t, 0.45, 0.18 * loud, "square", 1500)
        );
      case "yelp":
        return tone(to, 76, t, 0.22, 0.2, "triangle", 3000, 0.01, 9);
      case "pick":
        return (
          tone(to, 79, t, 0.16, 0.2, "triangle", 5000),
          tone(to, 86, t + 0.07, 0.3, 0.2, "triangle", 5000)
        );
      case "ring":
        return [72, 76, 79, 84].forEach((note, k) =>
          tone(to, note, t + k * 0.05, 0.5, 0.15, "triangle", 5000),
        );
      case "good":
        return (
          tone(to, 72, t, 0.14, 0.18, "triangle", 4000),
          tone(to, 79, t + 0.1, 0.34, 0.2, "triangle", 4000)
        );
      case "bad":
        return (
          tone(to, 52, t, 0.22, 0.2, "sawtooth", 900),
          tone(to, 48, t + 0.14, 0.34, 0.2, "sawtooth", 800)
        );
      case "shutter":
        return (
          burst(to, t, 0.03, 0.6, 3800),
          burst(to, t + 0.09, 0.05, 0.5, 2600)
        );
      case "tick":
        return tone(to, 84, t, 0.06, 0.12, "square", 4000);
      case "woof":
        return [0, 0.2].forEach((late, k) => {
          tone(to, 57 - k, t + late, 0.13, 0.34 * loud, "sawtooth", 1300, 0.012, -9); // prettier-ignore
          burst(to, t + late, 0.09, 0.2 * loud, 700);
        });
      case "boom":
        return (
          tone(to, 34, t, 0.7, 0.5 * loud, "sine", 500, 0.006, -10),
          burst(to, t, 0.5, 0.42 * loud, 320, "lowpass"),
          burst(to, t + 0.55, 0.7, 0.07 * loud, 5200, "highpass")
        );
      case "taiko":
        return (
          tone(to, 41, t, 0.3, 0.6 * loud, "sine", 700, 0.004, -9),
          burst(to, t, 0.06, 0.24 * loud, 900)
        );
      case "gong":
        return [63, 70.4, 77.7].forEach((note, k) =>
          tone(to, note, t, 0.9 - k * 0.2, 0.16 * loud, "square", 5200, 0.003),
        );
      case "pop":
        return (
          burst(to, t, 0.05, 0.8 * loud, 1700),
          tone(to, 74, t, 0.07, 0.3 * loud, "triangle", 5000, 0.002, -16)
        );
      case "shake":
        return [0, 1, 2, 3, 4, 5, 6].forEach(
          (k) =>
          burst(to, t + k * 0.14, 0.12, 0.16 * loud * Math.sin(((k + 1) / 8) * Math.PI), k % 2 ? 2600 : 3400), // prettier-ignore
        );
      case "win": {
        // A phrase of its own for a mission done
        const line = [60, 64, 67, 72, 71, 74, 79];
        line.forEach((note, k) =>
          tone(
            to,
            note,
            t + k * 0.13,
            k === 6 ? 1.7 : 0.4,
            0.2,
            "triangle",
            5200,
          ),
        );
        [48, 55, 60, 64].forEach((note) =>
          tone(to, note, t + 0.78, 2, 0.13, "sawtooth", 1500, 0.05),
        );
      }
    }
  };

  return {
    wake,
    play,
    // One of the notes on stage
    note(pitch: number, loud = 0.24) {
      if (audio && on)
        tone(
          effects,
          pitch,
          audio.currentTime,
          0.7,
          loud,
          "triangle",
          5200,
          0.005,
        );
    },
    drum(loud = 0.7) {
      if (!audio || !on) return;
      kick(audio.currentTime, loud);
      burst(effects, audio.currentTime, 0.05, 0.08, 7000, "highpass");
    },
    // The truck that everybody runs after, how loud it is from here
    truck(loud: number) {
      if (!audio || !on || audio.state !== "running" || loud < 0.03) return;
      const now = audio.currentTime;
      if (truck.next < now - 1) truck.next = now;
      while (truck.next < now + 0.2) {
        const [note, long] = ELISE[truck.note++ % ELISE.length];
        const last = long * 0.17;
        if (note)
          for (const [up, power] of [
            [0, 0.1],
            [12, 0.035],
          ])
            tone(effects, note + up, truck.next, last + 0.18, power * loud, "square", 2600, 0.008); // prettier-ignore
        truck.next += last;
      }
    },
    steps(speed: number, dt: number) {
      stepped += dt * (2.6 + speed * 1.42);
      if (stepped > Math.PI) {
        stepped -= Math.PI;
        play("step", 0.4 + speed * 0.1);
      }
    },
    engine(running: boolean) {
      if (!audio) return;
      if (running && !motor) {
        const a = audio.createOscillator();
        const b = audio.createOscillator();
        a.type = b.type = "sawtooth";
        const filter = audio.createBiquadFilter();
        filter.type = "lowpass";
        const gain = audio.createGain();
        gain.gain.value = 0;
        a.connect(filter);
        b.connect(filter);
        filter.connect(gain).connect(effects);
        a.start();
        b.start();
        motor = { a, b, filter, gain };
      } else if (!running && motor) {
        const { a, b, gain } = motor;
        gain.gain.setTargetAtTime(0, audio.currentTime, 0.1);
        a.stop(audio.currentTime + 0.6);
        b.stop(audio.currentTime + 0.6);
        motor = null;
      }
    },
    // How fast, 0 to 1, through five gears
    pitch(speed: number, gas: boolean) {
      if (!audio || !motor) return;
      const gear = Math.min(4, Math.floor(speed * 5));
      const within = speed * 5 - gear;
      const f = 42 + within * 46 + gear * 7;
      const t = audio.currentTime;
      motor.a.frequency.setTargetAtTime(f, t, 0.05);
      motor.b.frequency.setTargetAtTime(f * 1.502, t, 0.05);
      motor.filter.frequency.setTargetAtTime(
        220 + within * 500 + (gas ? 380 : 0),
        t,
        0.08,
      );
      motor.gain.gain.setTargetAtTime(
        (gas ? 0.15 : 0.08) + speed * 0.05,
        t,
        0.1,
      );
    },
    ear(x: number, z: number, yaw: number) {
      Object.assign(ears, { x, z, yaw });
      if (audio)
        sea.gain.setTargetAtTime(
          0.018 + 0.2 * clamp(1 - (x + 262) / 70) + (x > 230 ? 0.09 : 0),
          audio.currentTime,
          0.5,
        );
    },
    // How hard it rains, and whether there is a roof over his ears
    rain(hard: number, under: boolean) {
      if (!audio) return;
      const now = audio.currentTime;
      pour.gain.gain.setTargetAtTime(0.11 * hard * (under ? 0.8 : 1), now, 0.3);
      pour.filter.frequency.setTargetAtTime(under ? 1500 : 7000, now, 0.2);
    },
    // The further away, the later and the softer
    thunder(far: number) {
      if (!audio || !on || audio.state !== "running") return;
      const at = audio.currentTime + 0.7 + far * 2.4;
      const loud = 0.75 - 0.5 * far;
      for (const [late, long, power] of [
        [0, 1.1, 0.8],
        [0.35, 2.2, 1],
        [1.3, 2.8, 0.6],
      ])
        burst(effects, at + late, long, loud * power, 150 - 60 * far, "lowpass", 0.6); // prettier-ignore
    },
    tune(to: number) {
      station = to;
      beat = 0;
      next = 0;
      if (audio && to >= 0) burst(effects, audio.currentTime, 0.25, 0.25, 2600);
    },
    get station() {
      return station;
    },
    quiet(less: boolean) {
      if (audio)
        music.gain.setTargetAtTime(less ? 0.1 : 0.34, audio.currentTime, 0.3);
    },
    get on() {
      return on;
    },
    set(to: boolean) {
      on = to;
      if (audio)
        out.gain.setTargetAtTime(on ? 0.8 : 0, audio.currentTime, 0.05);
    },
    hold(paused: boolean) {
      if (audio) void (paused ? audio.suspend() : audio.resume());
    },
    close() {
      window.clearInterval(timer);
      void audio?.close();
      audio = null;
    },
  };
}
