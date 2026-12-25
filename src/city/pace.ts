import type { WebGLRenderer } from "three";
import { clamp } from "../worldKit";

// What keeps LAI CITY smooth. It finds out how long this machine works on one
// picture before the curtain rises, picks how fine the picture may be, and
// goes on watching: whoever falls behind gets fewer pixels, not fewer frames.

export type Quality = "low" | "high";
export type Look = {
  ratio: number; // pixels of the picture for every one of the page
  mirror: boolean; // the wet street mirrors the town
  glow: boolean; // bright light spills over (glow.ts)
  hair: number; // shells of the mane
  reach: number; // how far away small things are still there
};

// From the finest to the plainest, for a screen with this many dots a pixel
const ladder = (quality: Quality, dots: number): Look[] => {
  const fine = quality === "high";
  const top = Math.min(dots, fine ? 2 : 1.5);
  const ratios = [top, 1.5, 1.25, 1, 0.85, 0.7, 0.6].filter(
    (ratio, i) => !i || ratio < top - 0.04,
  );
  const plain = (ratio: number): Look => ({
    ratio,
    mirror: false,
    glow: false,
    hair: ratio < 0.8 ? 6 : 8,
    reach: 80,
  });
  if (!fine) return ratios.map(plain);
  const good = ratios.filter((ratio) => ratio >= Math.min(1, top));
  return [
    ...good.map((ratio, i) => ({
      ratio,
      mirror: true,
      glow: true,
      hair: i ? 12 : 16,
      reach: 125,
    })),
    ...ratios.slice(good.length - 1).map(plain),
  ];
};
// How much of the work is left with it: some is the same however few the pixels
const weight = ({ ratio, mirror }: Look) =>
  (0.3 + 0.7 * ratio * ratio) * (mirror ? 1 : 0.75);

const at = (list: number[], share: number) =>
  [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * share)];

// The longest a picture may stay up while there are faster screens to fill
const LONG = 18.5;

export function makePace(
  renderer: WebGLRenderer,
  quality: Quality,
  wear: (look: Look) => void,
  grows = false,
) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
  } | null;
  let looks = ladder(quality, window.devicePixelRatio);
  let now = 0; // which of them it wears
  // A tablet may be as quick as a computer, or not at all. It begins plainly,
  // and is tried with the mirror and the glow between two missions (rest)
  if (grows) {
    const fine = ladder("high", Math.min(window.devicePixelRatio, 1.5));
    const more = fine.filter(({ glow }) => glow).slice(0, 2);
    looks = [...more, ...looks];
    now = more.length;
  }
  let beat = 1000 / 60; // milliseconds from one refresh of the screen to the next
  let every = 1; // refreshes that a picture stays up
  let last = 0;
  let owed = 0; // milliseconds gone by since the last picture
  let gaps: number[] = [];
  let card: number[] = []; // milliseconds the graphics chip took
  let frames = 0;
  let late = 0;
  let heavy = 0; // times in a row that it was too much
  let calm = 0; // times in a row that it was not
  let asked: WebGLQuery | null = null;
  let waited = 0;
  let timing = false;
  const tooMuch = new Map<Look, number>(); // how often each of them was
  const note = (look: Look) => tooMuch.set(look, (tooMuch.get(look) ?? 0) + 1);
  const trials: [Look, number[]][] = []; // what every try took (measure.mjs)

  const put = (next: number) => {
    now = next;
    frames = late = heavy = calm = 0;
    card = [];
    wear(looks[now]);
  };

  // --- How fast the screen is: listened to while the city is being built ----------
  const hear = (gap: number) => {
    if (gap < 3 || gap > 40) return;
    gaps.push(gap);
    if (gaps.length > 90) gaps = gaps.slice(-60);
    if (gaps.length < 12) return;
    const pulse = at(gaps, 0.25);
    // A screen does not slow down because the pictures come late
    if (pulse < beat * 1.15) beat += (pulse - beat) * 0.2;
  };
  let listening = 0;
  const listen = (time: number) => {
    listening = requestAnimationFrame(listen);
    if (last) hear(time - last);
    last = time;
  };
  listening = requestAnimationFrame(listen);

  const down = () => {
    if (beat * (every + 1) < LONG) {
      every++;
      frames = late = heavy = 0;
      card = [];
    } else if (now < looks.length - 1) {
      note(looks[now]);
      put(now + 1);
    } else if (beat * every < 30) {
      // An even thirty rather than an uneven fifty
      every = Math.max(every + 1, Math.round(33 / beat));
      frames = late = heavy = 0;
    }
  };
  const judge = () => {
    const slips = late / frames;
    const load = card.length > 4 ? at(card, 0.8) / (beat * every) : null;
    if (
      load === null ? slips > 0.2 : load > 0.95 || (slips > 0.12 && load > 0.6)
    )
      heavy++;
    else heavy = 0;
    calm = slips < 0.03 && (load ?? 0) < 0.8 ? calm + 1 : 0;
    frames = late = 0;
    card = [];
    if (heavy > 1 || (load ?? 0) > 1.3) down();
  };

  // --- How long a picture takes -----------------------------------------------------
  const dot = new Uint8Array(4);
  const paint = (draw: () => void, count: number) => {
    const from = performance.now();
    for (let k = 0; k < count; k++) draw();
    // Asking for a point of the last one waits for all of them
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    return (performance.now() - from) / count;
  };
  // Not all of the time there is: the rest is for the browser, and for places
  // with more to see than this one
  const room = () => Math.max(beat * Math.floor(LONG / beat), beat) * 0.62;
  // Batch after batch, until it is fast enough or stays the same. A chip that
  // had little to do runs at half its speed or less, and only shows what it can
  // do once it has been kept busy for a while: so a no takes longer than a yes
  const cost = (draw: () => void, wake = 600) => {
    const from = performance.now();
    // On a fast screen it is worth knowing whether every refresh gets a picture
    const enough = beat * 2 < LONG ? beat / 1.7 : room();
    let least = paint(draw, 1);
    const all = [least];
    // The very first may still have to fetch what it paints with
    for (let k = 0; k < 2 && least >= 60; k++) {
      all.push(paint(draw, 1));
      least = Math.min(...all);
    }
    for (let same = 0; same < 2 && least > enough && least < 60; ) {
      const took = paint(draw, clamp(Math.round(200 / least), 3, 12));
      const early = performance.now() - from < wake;
      same = early || took < least * 0.96 ? 0 : same + 1;
      least = Math.min(least, took);
      all.push(took);
    }
    trials.push([looks[now], all]);
    return least;
  };

  return {
    trials,
    get look() {
      return looks[now];
    },
    get rate() {
      return 1000 / (beat * every);
    },
    // A new choice of the visitor's, or another screen
    use(next: Quality) {
      quality = next;
      looks = ladder(quality, window.devicePixelRatio);
      tooMuch.clear();
      put(0);
    },
    // Finds the finest look this machine has time for, by painting
    weigh(draw: () => void) {
      let took = cost(draw);
      while (took > room() && now < looks.length - 1) {
        const from = weight(looks[now]);
        let next = now + 1;
        while (
          next < looks.length - 1 &&
          (took * weight(looks[next])) / from > room()
        )
          next++;
        put(next);
        took = cost(draw, 120);
      }
      every = 1;
      while (beat * every < took * 1.7 && beat * (every + 1) < LONG) every++;
      if (took > 45) every = Math.max(every, Math.round(33 / beat));
      return took;
    },
    // Nobody sees the picture just now: the moment for a finer one, if the last
    // seconds went smoothly and there is time for it. Finding out takes up to a
    // second, so one that was too much waits for a longer calm (the machine may
    // only have been busy with something else), and not more than twice
    rest(draw: () => void) {
      const finer = looks[now - 1];
      const failed = tooMuch.get(finer) ?? 0;
      if (!finer || failed > 2 || calm < (failed ? 60 : 10)) return;
      put(now - 1);
      if (cost(draw) < room()) return;
      note(finer);
      put(now + 1);
    },
    begin() {
      cancelAnimationFrame(listening);
      last = owed = 0;
      frames = late = 0;
      card = [];
    },
    // At every refresh of the screen: how many seconds the city moves on, or 0
    // if the picture stays as it is
    tick(time: number) {
      const gap = last ? time - last : beat * every;
      last = time;
      hear(gap);
      if (gap > 250) {
        // Another window, or the machine was asleep
        owed = 0;
        return (beat * every) / 1000;
      }
      owed += gap;
      const beats = Math.round(owed / beat);
      if (beats < every) return 0;
      // In whole refreshes, so that everything moves evenly
      const even = beats * beat;
      const passed = Math.abs(owed - even) < beat * 0.4 ? even : owed;
      owed = 0;
      frames++;
      if (beats > every) late++;
      if (frames >= 40) judge();
      return Math.min(passed, 100) / 1000;
    },
    // Around the drawing of every fifth picture (they take turns: one renews the
    // shadows, the next the mirror)
    before() {
      if (!timer) return;
      if (asked) {
        if (gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) {
          if (!gl.getParameter(timer.GPU_DISJOINT_EXT))
            card.push(gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6);
        } else if (++waited < 60) return;
        gl.deleteQuery(asked);
        asked = null;
      }
      if (frames % 5) return;
      asked = gl.createQuery();
      waited = 0;
      if (!asked) return;
      gl.beginQuery(timer.TIME_ELAPSED_EXT, asked);
      timing = true;
    },
    after() {
      if (timing && timer) gl.endQuery(timer.TIME_ELAPSED_EXT);
      timing = false;
    },
    dispose() {
      cancelAnimationFrame(listening);
    },
  };
}
