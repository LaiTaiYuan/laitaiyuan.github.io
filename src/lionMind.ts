// What the homepage lion is up to, apart from how it is drawn: where it looks,
// how the head follows the eyes, the groove, the hop when it is poked and the
// jaw while it talks. Both lions share it, the 3D one (src/studioModel.ts) and
// the drawing that stands in without WebGL (src/lionHead.ts).

const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export type LionPose = {
  yaw: number; // -1..1, a full turn of the head either way
  pitch: number;
  roll: number; // degrees
  jaw: number; // 0..1
  lift: number; // pixels of the illustration, down is positive
  eyes: [number, number]; // -1..1
  pupil: number; // 1 at rest
};
// The face on screen: its middle, and how far off is "far to the side"
export type LionFace = { x: number; y: number; w: number; h: number };
export type LionMind = {
  pose: LionPose;
  // It adds up its own time, which stands while motion is on hold (still.ts)
  update(dt: number, face: () => LionFace): void;
  // Watch a point on screen for a while.
  look(x: number, y: number, seconds: number): void;
  rest(): void;
  poke(): void;
  dizzy(): void;
  talk(seconds: number): void;
};

type Look = { yaw: number; pitch: number; eyes: [number, number] };
// Where the lion glances when nobody is pointing: back at the viewer most of
// the time, now and then up at its bulb, down at the laptop or over at the
// monitor, or it nods along to whatever is playing in its headphones.
const VIEWER: Look = { yaw: 0, pitch: 0, eyes: [0, 0] };
const GLANCES: Look[] = [
  { yaw: 0.8, pitch: -0.85, eyes: [1, -1] }, // bulb
  { yaw: -0.45, pitch: 0.95, eyes: [-0.4, 1] }, // laptop
  { yaw: -1, pitch: 0.15, eyes: [-1, 0.15] }, // monitor
];
const TILT = 3; // degrees of tilt at a full turn
const GROOVE = 3.6; // six beats
const BPM = 100;
const DIZZY = 1.5;

type Spring = { x: number; v: number };
function step(s: Spring, target: number, k: number, zeta: number, dt: number) {
  s.v += (k * (target - s.x) - 2 * Math.sqrt(k) * zeta * s.v) * dt;
  s.x += s.v * dt;
}
// 0 → 1 → 0 over `length` seconds with `fade`-second edges.
const envelope = (t: number, length: number, fade: number) =>
  clamp(Math.min(t / fade, (length - t) / fade), 0, 1);

export function createLionMind(): LionMind {
  const pose: LionPose = {
    yaw: 0,
    pitch: 0,
    roll: 0,
    jaw: 0,
    lift: 0,
    eyes: [0, 0],
    pupil: 1,
  };
  const yaw: Spring = { x: 0, v: 0 };
  const pitch: Spring = { x: 0, v: 0 };
  const roll: Spring = { x: 0, v: 0 };
  const hop: Spring = { x: 0, v: 0 };
  const eyeX: Spring = { x: 0, v: 0 };
  const eyeY: Spring = { x: 0, v: 0 };
  const pupil: Spring = { x: 1, v: 0 };
  let t = 0; // seconds it has lived
  let pointX = 0;
  let pointY = 0;
  let watchUntil = 0;
  let idle = VIEWER;
  let idleUntil = -1; // set on the first update
  let grooveFrom = -Infinity;
  let dizzyFrom = -Infinity;
  let talkFrom = -Infinity;
  let talkUntil = -Infinity;

  function nextIdle() {
    if (idle !== VIEWER && Math.random() < 0.8) {
      idle = VIEWER;
    } else if (Math.random() < 0.25) {
      idle = VIEWER;
      grooveFrom = t;
      idleUntil = t + GROOVE + 0.6;
      return;
    } else {
      idle = GLANCES[Math.floor(Math.random() * GLANCES.length)];
    }
    idleUntil =
      t +
      (idle === VIEWER ? 2.4 + Math.random() * 1.8 : 1.2 + Math.random() * 0.9);
  }

  return {
    pose,
    update(dt, face) {
      t += dt;
      let yawTo: number;
      let pitchTo: number;
      let eyeXTo: number;
      let eyeYTo: number;
      if (t < watchUntil) {
        const { x, y, w, h } = face();
        const nx = (pointX - x) / w;
        const ny = (pointY - y) / h;
        yawTo = Math.tanh(nx);
        pitchTo = Math.tanh(ny) * 0.85;
        eyeXTo = clamp(nx * 1.8, -1, 1);
        eyeYTo = clamp(ny * 1.8, -1, 1);
      } else {
        if (idleUntil < 0) idleUntil = t + 2.5;
        if (t >= idleUntil) nextIdle();
        yawTo = idle.yaw;
        pitchTo = idle.pitch;
        [eyeXTo, eyeYTo] = idle.eyes;
      }
      const dizzy = t - dizzyFrom;
      if (dizzy < DIZZY) {
        // Eyes roll round and round.
        eyeXTo = Math.cos(dizzy * TAU * 1.6);
        eyeYTo = 0.8 * Math.sin(dizzy * TAU * 1.6);
      }
      // Eyes snap first, the head follows and the tilt trails behind it.
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        step(eyeX, eyeXTo, 420, 0.9, h);
        step(eyeY, eyeYTo, 420, 0.9, h);
        step(yaw, yawTo, 60, 0.72, h);
        step(pitch, pitchTo, 60, 0.72, h);
        step(roll, yawTo * TILT, 34, 0.6, h);
        step(hop, 0, 140, 0.32, h);
        step(pupil, 1, 90, 0.4, h);
      }
      // Breathing, grooving, wobbling and talking ride on top of the springs.
      const breath = Math.sin((t * TAU) / 4.6);
      let tilt = roll.x + 0.35 * breath;
      let nod = pitch.x;
      let turnBy = yaw.x;
      const groove = t - grooveFrom;
      if (groove < GROOVE) {
        const beat = (groove * BPM) / 60;
        const fade = envelope(groove, GROOVE, 0.4);
        nod += fade * 0.4 * (0.5 - 0.5 * Math.cos(beat * TAU));
        tilt += fade * 2.2 * Math.sin(beat * Math.PI);
      }
      if (dizzy < DIZZY) {
        const fade = envelope(dizzy, DIZZY, 0.25);
        tilt += fade * 4 * Math.sin(dizzy * TAU * 2.2);
        turnBy += fade * 0.3 * Math.sin(dizzy * TAU * 1.1);
      }
      const talking = t - talkFrom;
      pose.jaw =
        t < talkUntil
          ? envelope(talking, talkUntil - talkFrom, 0.12) *
            (0.5 - 0.5 * Math.cos(talking * TAU * 4.5))
          : 0;
      pose.yaw = turnBy;
      pose.pitch = nod;
      pose.roll = tilt;
      pose.lift = hop.x - 1.4 * (0.5 + 0.5 * breath);
      pose.eyes[0] = eyeX.x;
      pose.eyes[1] = eyeY.x;
      pose.pupil = pupil.x;
    },
    look(x, y, seconds) {
      pointX = x;
      pointY = y;
      watchUntil = t + seconds;
    },
    rest() {
      watchUntil = 0;
      idleUntil = 0;
    },
    poke() {
      hop.v -= 230;
      roll.v += (Math.random() < 0.5 ? -1 : 1) * 45;
      pupil.x = 0.7;
    },
    dizzy() {
      dizzyFrom = t;
    },
    talk(seconds) {
      talkFrom = t;
      talkUntil = talkFrom + seconds;
    },
  };
}
