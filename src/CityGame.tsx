import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type {
  CSSProperties,
  KeyboardEvent as KeyPress,
  PointerEvent as Press,
  ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { track } from "./analytics";
import { makeGame } from "./city/missions";
import type { Game, Hud } from "./city/missions";
import { blockAt, landmarks, LINES, MILE, MILE_END } from "./city/plan";
import { makeSound, stations } from "./city/sound";
import type { Quality, Worn } from "./city/pace";
import { makeWorld } from "./city/world";
import type { World } from "./city/world";
import { eggs, missions } from "./data/city";
import type { EggId, MissionId } from "./data/city";
import { english, langOf, withNames } from "./foreign";
import { gap, t } from "./i18n";
import { Link } from "./Link";
import { OutMark } from "./Marks";
import { Dotted } from "./Rows";
import { isHeld } from "./still";

// LAI CITY on the screen: loads the city (src/city/world.ts), passes on keys,
// sticks and buttons, and shows what the missions say (src/city/missions.ts).
// Everything can be done with the keyboard, without its letters as well, and
// with single presses: the lion finds his own way when asked to, and the view
// turns to where one points. scripts/city/access.mjs plays it that way.

type Kept = {
  done: MissionId[];
  stars: number[];
  eggs: EggId[];
  quality?: Quality;
  sound?: boolean;
  letters?: boolean; // do letters on the keyboard do anything?
  patient?: boolean; // no clocks (src/city/missions.ts)
  worn?: Worn; // how fine the pictures were that this machine had time for
};
const store = "lai-city";
function kept(): Kept {
  try {
    const all = JSON.parse(
      window.localStorage.getItem(store) ?? "{}",
    ) as Partial<Kept>;
    return {
      ...all,
      done: (all.done ?? []).filter((id) =>
        missions.some((mission) => mission.id === id),
      ),
      stars: all.stars ?? [],
      eggs: (all.eggs ?? []).filter((id) => eggs.some((egg) => egg.id === id)),
    };
  } catch {
    return { done: [], stars: [], eggs: [] };
  }
}
const keep = (part: Partial<Kept>) => {
  try {
    window.localStorage.setItem(store, JSON.stringify({ ...kept(), ...part }));
  } catch {
    // It lasts until the page is closed.
  }
};
// Asked for a finger, not for a mouse: a computer that is worked on from afar
// has neither
const fingers = () => window.matchMedia("(pointer: coarse)").matches;
// Where to begin; what this machine has time for is found out by painting a few
// pictures (weigh in src/city/pace.ts)
const suits = (): Quality =>
  fingers() || window.innerWidth < 1000 ? "low" : "high";
// Large enough for the finer pictures to be worth it, if it can (pace.ts)
const isTablet = () =>
  fingers() && Math.min(window.innerWidth, window.innerHeight) >= 600;

const cap = "↑ ↓ ← →";

const Icon = ({ d, fill }: { d: string; fill?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    fill={fill ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth={fill ? 0 : 2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const icons = {
  menu: "M4 6h16M4 12h16M4 18h16",
  auto: "M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  jump: "M12 19V6M6 11l6-6 6 6",
  run: "M5 6l6 6-6 6M12 6l6 6-6 6",
  brake: "M12 5v13M6 13l6 6 6-6",
  tick: "M5 13l4 4L19 7",
  cross: "M6 6l12 12M18 6L6 18",
  radio:
    "M9 18V6l10-2v11M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3ZM19 15a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z",
};

// Something that is on or off, and says so without its colour as well
function Switch({
  on,
  flip,
  name,
  children,
}: {
  on: boolean;
  flip(): void;
  name: string;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <button
      type="button"
      className="city-switch"
      role="switch"
      aria-checked={on}
      aria-labelledby={id}
      aria-describedby={children ? `${id}-more` : undefined}
      onClick={flip}
    >
      <span>
        <b id={id}>{name}</b>
        {children && <small id={`${id}-more`}>{children}</small>}
      </span>
      <i aria-hidden="true">{on && <Icon d={icons.tick} />}</i>
    </button>
  );
}

// --- The map in the corner ------------------------------------------------------
function drawMap(canvas: HTMLCanvasElement, world: World, game: Game) {
  const c = canvas.getContext("2d")!;
  const size = canvas.width;
  const who = world.at();
  const scale = (size / 150) * (world.me.ride ? 0.72 : 1);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#143243";
  c.fillRect(0, 0, size, size);
  c.translate(size / 2, size * 0.6);
  c.rotate(world.view.yaw - Math.PI);
  c.scale(scale, scale);
  c.translate(-who.x, -who.z);
  c.fillStyle = "#c8a878";
  c.fillRect(-268, -226, 34, 452);
  c.fillStyle = "#4d5563";
  c.fillRect(-236, -226, 462, 452);
  c.fillRect(217, MILE - 8, MILE_END - 217, 16);
  c.fillStyle = "#2b303a";
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++)
      c.fillRect(blockAt(i) - 34, blockAt(j) - 34, 68, 68);
  c.fillStyle = "#3c6a4a";
  for (const [i, j] of [landmarks.park, landmarks.campus])
    c.fillRect(blockAt(i) - 30, blockAt(j) - 30, 60, 60);
  c.strokeStyle = "#e9edf4";
  c.lineWidth = 0.8;
  c.setLineDash([5, 6]);
  c.beginPath();
  for (const line of LINES) {
    c.moveTo(line, -210);
    c.lineTo(line, 210);
    c.moveTo(-210, line);
    c.lineTo(210, line);
  }
  c.stroke();
  c.setLineDash([]);
  if (world.target) {
    c.strokeStyle = "#ffb020";
    c.lineWidth = 4;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(who.x, who.z);
    for (const { x, z } of world.way) c.lineTo(x, z);
    c.stroke();
  }
  const dot = (x: number, z: number, tint: string, r: number, full = true) => {
    // Those off the map wait at its edge
    const a = world.view.yaw - Math.PI;
    let [dx, dz] = [x - who.x, z - who.z];
    const far = Math.hypot(dx, dz);
    const reach = 66 / (world.me.ride ? 0.72 : 1);
    if (far > reach) {
      if (tint !== "#ffb020") return;
      [dx, dz] = [(dx / far) * reach, (dz / far) * reach];
    }
    c.save();
    c.translate(who.x + dx, who.z + dz);
    c.rotate(-a);
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.fillStyle = full ? tint : "#0b1020";
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = full ? "#0b1020" : tint;
    c.stroke();
    c.restore();
  };
  if (!game.hud.mission)
    for (const { mission, x, z } of game.open)
      dot(x, z, "#7db8ff", 3.6, !game.hud.done.includes(mission.id));
  if (world.target) dot(world.target.x, world.target.z, "#ffb020", 5);
  // The lion himself, pointing where he goes
  c.translate(who.x, who.z);
  c.rotate(Math.PI - who.heading);
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(5, 6);
  c.lineTo(0, 3);
  c.lineTo(-5, 6);
  c.closePath();
  c.fillStyle = "#fff";
  c.fill();
  c.lineWidth = 1.6;
  c.strokeStyle = "#0b1020";
  c.stroke();
}

// --- The notes on stage -----------------------------------------------------------
const lanes = [
  { key: "←", tint: "#ff7ab8" },
  { key: "↓", tint: "#5fe4ff" },
  { key: "→", tint: "#ffd84a" },
];
function Beats({
  beats,
  hit,
  patient,
}: {
  beats: NonNullable<Hud["beats"]>;
  hit(lane: number): boolean;
  patient: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [due, setDue] = useState(-1); // the song waits for this one
  useEffect(() => {
    let frame = 0;
    const move = () => {
      frame = requestAnimationFrame(move);
      const { current } = track;
      if (!current) return;
      const tall = current.clientHeight;
      beats.list.forEach((beat, k) => {
        const { style } = current.children[k + 1] as HTMLElement;
        const y = 1 - (beat.at - beats.now) / 2.2;
        const there = y > -0.05 && y < 1.16 && beat.hit !== "good";
        // Those that are not on their way need no work
        if (!there && style.opacity === "0") return;
        style.opacity = there ? "1" : "0";
        style.transform = `translate3d(0, ${(y * (tall - 34)).toFixed(1)}px, 0)`;
      });
      const next = patient && beats.list.find((beat) => !beat.hit);
      setDue(next && next.at - beats.now < 0.02 ? next.lane : -1);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [beats, patient]);
  const name = (lane: number) =>
    `${lanes[lane].key} ${t("第 {0} 軌", lane + 1)}`;
  return (
    <div className="city-beats">
      <p className="toolbox-sr-only" role="status">
        {due < 0 ? "" : name(due)}
      </p>
      <div className="city-beats-track" ref={track} aria-hidden="true">
        <span className="city-beats-line" />
        {beats.list.map((beat) => (
          <i
            key={beat.at}
            style={
              {
                "--lane": beat.lane,
                "--tint": lanes[beat.lane].tint,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="city-beats-keys">
        {lanes.map(({ key, tint }, lane) => (
          <button
            type="button"
            key={key}
            className={due === lane ? "is-due" : ""}
            style={{ "--tint": tint } as CSSProperties}
            aria-label={name(lane)}
            onPointerDown={(event) => {
              event.preventDefault();
              hit(lane);
            }}
            onClick={(event) => event.detail === 0 && hit(lane)}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- The stick for a thumb ----------------------------------------------------------
function Stick({ move }: { move(x: number, y: number): void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const set = (event: Press<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    let x = ((event.clientX - box.left) / box.width) * 2 - 1;
    let y = ((event.clientY - box.top) / box.height) * 2 - 1;
    const far = Math.hypot(x, y);
    if (far > 1) [x, y] = [x / far, y / far];
    if (knob.current)
      knob.current.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
    move(x, -y);
  };
  const end = () => {
    if (knob.current) knob.current.style.transform = "";
    move(0, 0);
  };
  return (
    <div
      className="city-stick"
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        set(event);
      }}
      onPointerMove={(event) =>
        event.currentTarget.hasPointerCapture(event.pointerId) && set(event)
      }
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span ref={knob} />
    </div>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} out>
    {children}
    <OutMark />
  </Link>
);

export default function CityGame({
  first,
  close,
}: {
  first: MissionId | null;
  close(): void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLButtonElement>(null);
  const [play, setPlay] = useState<{ world: World; game: Game } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [broken, setBroken] = useState(false);
  const [curtain, setCurtain] = useState(true); // over the city while it loads
  const [menu, setMenu] = useState(false);
  const [auto, setAuto] = useState(false);
  const [run, setRun] = useState(false);
  const [driving, setDriving] = useState(false);
  const [aimed, setAimed] = useState(false); // there is somewhere to go
  const [quality, setQuality] = useState<Quality>(
    () => kept().quality ?? suits(),
  );
  const [again, setAgain] = useState(false); // built once more, plainer
  const [sounds, setSounds] = useState(() => kept().sound ?? true);
  const [letters, setLetters] = useState(() => kept().letters ?? true);
  const [patient, setPatient] = useState(() => kept().patient ?? false);
  const [offer, setOffer] = useState(""); // what the big button does, for screen readers
  const [station, setStation] = useState(0);
  const [hour, setHour] = useState(-1); // chosen in the menu
  const [touch] = useState(fingers);
  const begun = useRef(first);
  const speaker = useRef<ReturnType<typeof makeSound> | null>(null);
  const stick = useRef({ x: 0, y: 0 });

  // The page behind stands still, for screen readers and the Tab key as well
  useEffect(() => {
    const root = document.getElementById("root");
    const back = document.activeElement as HTMLElement | null;
    root?.setAttribute("inert", "");
    document.documentElement.classList.add("city-open");
    shell.current?.focus();
    return () => {
      root?.removeAttribute("inert");
      document.documentElement.classList.remove("city-open");
      back?.focus();
    };
  }, []);

  // Build the city
  useEffect(() => {
    let gone = false;
    let end = () => {};
    setPlay(null);
    setHud(null);
    setLoaded(0);
    setCurtain(true);
    const sound = makeSound();
    sound.set(kept().sound ?? true);
    sound.wake();
    sound.tune(0);
    speaker.current = sound;
    setStation(0);
    const canvas = document.createElement("canvas");
    view.current!.replaceChildren(canvas);
    // Rather a plainer city than a black one, and the stories in words if this
    // machine shows neither
    const lighter = () => {
      if (gone) return;
      keep({ worn: undefined });
      if (!again) {
        setQuality("low");
        return setAgain(true);
      }
      end();
      end = () => {};
      setPlay(null);
      setHud(null);
      setBroken(true);
    };
    makeWorld(canvas, {
      lost: lighter,
      quality: again ? "low" : (kept().quality ?? suits()),
      grows: !again && !kept().quality && isTablet(),
      worn: again ? undefined : kept().worn,
      sound,
      hour: 0,
      still:
        isHeld() ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      progress: (part) => {
        performance.mark(`city ${part}`); // for scripts/city/measure.mjs
        if (!gone) setLoaded(part);
      },
    })
      .then((world) => {
        if (gone) return world.dispose();
        const { done, stars, eggs, patient } = kept();
        const game = makeGame(
          world,
          { done, stars, eggs },
          (now) => keep({ done: now.done, stars: now.stars, eggs: now.eggs }),
          patient,
        );
        const stop = game.listen(() => setHud(game.hud));
        const map = mapRef.current;
        let since = 1;
        let [rode, led, aims] = [false, false, false];
        world.listeners.tick.add((dt) => {
          since += dt;
          if (map && since > 0.07) {
            since = 0;
            drawMap(map, world, game);
          }
          const rides = Boolean(world.me.ride);
          if (rides !== rode) setDriving((rode = rides));
          if (world.auto !== led) setAuto((led = world.auto));
          if (Boolean(world.target) !== aims) setAimed((aims = !aims));
        });
        const id = begun.current ?? (done.length ? null : "studio");
        if (id) void game.start(id, "first");
        else {
          game.roam();
          world.setHour(
            missions.find((mission) => mission.id === game.next()?.id)?.hour ??
              1,
            true,
          );
        }
        end = () => {
          if (world.pace.worn) keep({ worn: world.pace.worn });
          stop();
          game.dispose();
          world.stop();
          world.dispose();
        };
        world.step(0.016);
        world.rehearse();
        performance.mark("city rehearsed");
        world.pace.weigh(world.draw);
        performance.mark("city weighed");
        if (world.light() < 3) return lighter();
        setHud(game.hud);
        setPlay({ world, game });
        world.start();
        if (import.meta.env.DEV) Object.assign(window, { world, game });
      })
      .catch((error) => {
        console.error(error);
        if (!gone) setBroken(true);
      });
    return () => {
      gone = true;
      end();
      sound.close();
    };
  }, [again]);

  const { world, game } = play ?? {};
  const open = menu || Boolean(hud?.card || hud?.failed);

  // The curtain rises once the city is there, and is taken away after that
  useEffect(() => {
    if (!world) return;
    const timer = window.setTimeout(() => setCurtain(false), 700);
    return () => window.clearTimeout(timer);
  }, [world]);

  // The menu stops the city; so does going to another window
  useEffect(() => {
    if (!world) return;
    if (menu) {
      setHour(Math.round(world.hour));
      // It may have found out by itself that there is time for the finer ones
      if (world.pace.look.glow) setQuality("high");
      if (world.pace.worn) keep({ worn: world.pace.worn });
      world.stop();
    } else world.start();
    speaker.current?.hold(menu);
  }, [menu, world]);
  useEffect(() => {
    const away = () => document.hidden && setMenu(true);
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, []);
  // Whoever reads or tabs starts at the top of what just opened
  const showing = menu
    ? "menu"
    : hud?.card
      ? hud.card.mission.id
      : hud?.failed
        ? "failed"
        : "";
  useEffect(() => {
    if (showing) sheet.current?.focus();
    else (world ? view : shell).current?.focus();
  }, [showing, world]);
  // A button that has done its work is gone, and with it the place where
  // somebody was: back to the city, or on to the next question
  const answered = hud?.quiz?.answered != null;
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (at === document.body) (sheet.current ?? view.current)?.focus();
    else if (answered && at?.closest(".city-quiz")) big.current?.focus();
  });
  // Cars come and go while he walks: only what stays is worth a word
  const button = hud?.button ?? "";
  useEffect(() => {
    const timer = window.setTimeout(() => setOffer(button), 600);
    return () => window.clearTimeout(timer);
  }, [button]);

  // --- Keys ------------------------------------------------------------------------------------
  const flip = useCallback(() => {
    if (!world) return;
    world.setAuto(!world.auto);
    setAuto(world.auto);
  }, [world]);
  const tune = useCallback((to: number) => {
    setStation(to);
    speaker.current?.tune(to);
  }, []);
  useEffect(() => {
    if (!world || !game) return;
    const down = new Set<string>();
    const { input, view } = world;
    const has = (...codes: string[]) =>
      Number(codes.some((code) => down.has(code)));
    const lead = () => {
      const x = has("ArrowRight", "KeyD") - has("ArrowLeft", "KeyA");
      const y = has("ArrowUp", "KeyW") - has("ArrowDown", "KeyS");
      input.x = view.photo ? 0 : x || stick.current.x;
      input.y = view.photo ? 0 : y || stick.current.y;
      input.brake = Boolean(has("Space")) && Boolean(world.me.ride);
      if (down.size || Math.hypot(stick.current.x, stick.current.y) > 0)
        input.run =
          Boolean(has("ShiftLeft", "ShiftRight")) ||
          Math.hypot(stick.current.x, stick.current.y) > 0.92 ||
          running.current;
    };
    const tick = (dt: number) => {
      let x = has("KeyX", "End") - has("KeyZ", "Home");
      let y = has("PageDown") - has("PageUp");
      if (view.photo) {
        x +=
          has("ArrowRight", "KeyD") -
          has("ArrowLeft", "KeyA") +
          stick.current.x;
        y +=
          has("ArrowDown", "KeyS") - has("ArrowUp", "KeyW") - stick.current.y;
      }
      if (x || y) world.look(x * dt * 1.7, y * dt * 1.1);
      lead();
    };
    world.listeners.tick.add(tick);
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { code } = event;
      // Whoever speaks to the computer types letters without meaning to
      if (/^Key/.test(code) && !lettersRef.current) return;
      if (code === "Escape" || code === "KeyM") {
        event.preventDefault();
        if (!hudRef.current?.card && !hudRef.current?.failed)
          setMenu((now) => !now);
        return;
      }
      // Buttons and links keep their own keys
      const own =
        event.target instanceof Element &&
        event.target.closest("a, button, input, select, summary");
      if (openRef.current || (own && (code === "Space" || code === "Enter")))
        return;
      if (/^(Arrow|Page|Home|End|Space)/.test(code)) event.preventDefault();
      const { beats, quiz } = game.hud;
      if (beats && !event.repeat) {
        const lane = ["ArrowLeft", "ArrowDown", "ArrowRight"].indexOf(code);
        if (lane >= 0) game.hit(lane);
      }
      if (quiz && quiz.answered === null && !event.repeat) {
        // The way they stand on the screen
        const yes = code === "KeyO" || code === "ArrowLeft";
        if (yes || code === "KeyX" || code === "ArrowRight")
          return game.answer(yes);
      }
      if (!event.repeat) {
        if (code === "KeyE" || code === "Enter") game.act();
        if (code === "KeyG") flip();
        if (code === "KeyR") tuneNext.current();
        if (code === "Space") {
          if (world.me.held) game.act();
          else if (!world.me.ride) input.jump = true;
        }
      }
      down.add(code);
    };
    const lift = (event: KeyboardEvent) => down.delete(event.code);
    const clear = () => down.clear();
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", lift);
    window.addEventListener("blur", clear);
    return () => {
      world.listeners.tick.delete(tick);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", lift);
      window.removeEventListener("blur", clear);
    };
  }, [world, game, flip]);
  // Long words, large letters, a small screen: where the map or the task would
  // lie under what he says, the map goes first, and then the words of the task
  const panel = useRef<HTMLDivElement>(null);
  const crowd = [
    ...[hud?.toast, hud?.line, hud?.button, hud?.goal, hud?.mission],
    ...[hud?.quiz?.text, hud?.quiz?.answered, !!hud?.beats, hud?.photo],
    ...[hud?.photos.length, hud?.count?.[1], play, open, touch],
  ].join("|");
  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    const boxes = (css: string) =>
      [...node.querySelectorAll(css)]
        .map((part) => part.getBoundingClientRect())
        .filter(({ width }) => width > 0);
    const fit = () => {
      node.classList.remove("is-tight", "is-tighter");
      const low = boxes(
        ".city-says > *, .city-acts > *, .city-pads, .city-stick, .city-roll",
      );
      const meets = (css: string) =>
        boxes(css).some((a) =>
          low.some(
            (b) =>
              a.left < b.right &&
              b.left < a.right &&
              a.top < b.bottom &&
              b.top < a.bottom,
          ),
        );
      if (meets(".city-map")) node.classList.add("is-tight");
      if (meets(".city-goal")) node.classList.add("is-tighter");
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node);
    return () => watch.disconnect();
  }, [crowd]);
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const openRef = useRef(open);
  openRef.current = open;
  const running = useRef(run);
  running.current = run;
  const lettersRef = useRef(letters);
  lettersRef.current = letters;
  const tuneNext = useRef(() => {});
  tuneNext.current = () =>
    tune(station >= stations.length - 1 ? -1 : station + 1);

  // Tab goes round inside the game
  const round = (event: KeyPress) => {
    if (event.key !== "Tab") return;
    const all = [
      ...(shell.current?.querySelectorAll<HTMLElement>(
        "[tabindex='0'], a[href], button:not(:disabled), summary",
      ) ?? []),
    ].filter(
      (item) =>
        item.offsetParent !== null &&
        (!openRef.current || sheet.current?.contains(item)),
    );
    if (!all.length) return event.preventDefault();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = event.shiftKey
      ? at <= 0
        ? all.length - 1
        : at - 1
      : (at + 1) % all.length;
    event.preventDefault();
    all[next].focus();
  };

  // Dragging looks around; so does a press on what one wants to see
  const drag = useRef<{ id: number; x: number; y: number; on: boolean }>(null);
  const looking = {
    onPointerDown: (event: Press) => {
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        on: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      view.current?.focus();
    },
    onPointerMove: (event: Press) => {
      const from = drag.current;
      if (!from || from.id !== event.pointerId || !world) return;
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
      // A finger is never quite still
      from.on ||= Math.hypot(dx, dy) > (event.pointerType === "mouse" ? 3 : 8);
      if (!from.on) return;
      const pace = event.pointerType === "touch" ? 0.0062 : 0.0042;
      world.look(
        dx * pace * (world.view.photo ? -0.7 : 1),
        dy * pace * (world.view.photo ? -0.7 : 0.8),
      );
      Object.assign(from, { x: event.clientX, y: event.clientY });
    },
    onPointerUp: (event: Press) => {
      if (drag.current && !drag.current.on) {
        const { left, top, width, height } =
          event.currentTarget.getBoundingClientRect();
        world?.lookAt(
          ((event.clientX - left) / width) * 2 - 1,
          1 - ((event.clientY - top) / height) * 2,
        );
      }
      drag.current = null;
    },
    onPointerCancel: () => (drag.current = null),
  };

  const mission = missions.find(({ id }) => id === hud?.mission);
  const found = (id: EggId) => Boolean(hud?.eggs.includes(id));
  const go = (id: MissionId) => {
    setMenu(false);
    track(
      `city/start/${id}`,
      `LAI CITY：${missions.find((item) => item.id === id)!.title}`,
    );
    void game?.start(id);
  };
  const takeTime = (time: boolean) => {
    setPatient(time);
    keep({ patient: time });
    game?.take(time);
  };
  const next = hud?.card
    ? (missions[missions.indexOf(hud.card.mission) + 1] ?? null)
    : null;
  const after =
    next && !hud?.done.includes(next.id)
      ? next
      : (missions.find(({ id }) => !hud?.done.includes(id)) ?? null);

  return createPortal(
    <div
      className={[
        "city-game",
        touch ? "is-touch" : "is-keys",
        hud?.photo ? "is-photo" : "",
        open ? "is-open" : "",
      ].join(" ")}
      role="dialog"
      aria-modal="true"
      aria-label="LAI CITY"
      ref={shell}
      tabIndex={-1}
      onKeyDown={round}
    >
      <div
        className="city-view"
        ref={view}
        role="application"
        aria-label={t("LAI CITY 的街上")}
        aria-describedby="city-how"
        tabIndex={0}
        inert={open}
        {...looking}
      />
      <div className="city-here" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <p id="city-how" hidden>
        {t("用方向鍵走路，Enter 按大按鈕，Esc 開選單；選單裡有全部的按鍵。")}
      </p>
      {/* For screen readers: what is new, each in its own turn. The seconds only
          when few are left */}
      <div className="toolbox-sr-only">
        {[
          hud?.goal &&
            `${mission ? "" : t("下一關：") + (gap ?? "")}${hud.goal}`,
          hud?.count && t("進度 {0} / {1}", ...hud.count),
          offer === button && button && t("大按鈕：{0}", button),
          hud?.clock != null &&
            hud.clock <= 30 &&
            t("剩下 {0} 秒", hud.clock > 10 ? 30 : 10),
        ].map((news, k) => (
          <p key={k} role="status">
            {!play || open ? "" : news}
          </p>
        ))}
      </div>
      <div
        className={hud?.fade ? "city-fade is-on" : "city-fade"}
        aria-hidden="true"
      />

      {(curtain || broken) && (
        <div
          className={play ? "city-loading is-over" : "city-loading"}
          aria-hidden={Boolean(play)}
        >
          {broken ? (
            <>
              <p role="alert">
                {t(
                  "這台裝置開不了 3D 城市。沒關係，每一關的故事都寫在網頁上。",
                )}
              </p>
              <button type="button" className="city-key" onClick={close}>
                {t("回到網頁")}
              </button>
            </>
          ) : (
            <>
              <p className="city-loading-name" lang={english}>
                LAI CITY
              </p>
              <p role="status" id="city-leaving">
                {t("獅子正在出門…")}
              </p>
              <span
                className="city-bar"
                role="progressbar"
                aria-labelledby="city-leaving"
                aria-valuenow={Math.round(loaded * 100)}
              >
                <i style={{ transform: `scaleX(${Math.max(0.04, loaded)})` }} />
              </span>
            </>
          )}
        </div>
      )}

      {/* What is seen while playing */}
      <div className="city-hud" ref={panel} hidden={!play || open}>
        {hud?.photo && (
          <div className="city-frame" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
        <div className="city-top">
          <div className="city-side">
            <div className="city-goal">
              {mission && <div className="city-goal-name">{mission.title}</div>}
              {hud?.goal && (
                <div>
                  {!mission && <span>{t("下一關：")}</span>}
                  {!mission && gap}
                  {hud.goal}
                </div>
              )}
              {(hud?.count || hud?.clock != null) && (
                <div className="city-count">
                  {hud.count && (
                    <span>
                      <b>{hud.count[0]}</b> / {hud.count[1]}
                    </span>
                  )}
                  {hud.clock != null && (
                    <span className={hud.clock < 11 ? "is-late" : ""}>
                      {t("{0} 秒", hud.clock)}
                    </span>
                  )}
                </div>
              )}
              {hud?.meter != null && (
                <div className="city-meter">
                  <span id="city-calm">{t("平穩度")}</span>
                  <span
                    className="city-bar"
                    role="meter"
                    aria-labelledby="city-calm"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(hud.meter * 100)}
                    aria-valuetext={`${Math.round(hud.meter * 100)}%`}
                  >
                    <i style={{ transform: `scaleX(${hud.meter})` }} />
                  </span>
                </div>
              )}
            </div>
            <canvas
              ref={mapRef}
              className="city-map"
              width="300"
              height="300"
              aria-hidden="true"
            />
          </div>
          <div className="city-tools">
            {aimed && !hud?.photo && !hud?.quiz && (
              <button type="button" aria-pressed={auto} onClick={flip}>
                <Icon d={icons.auto} />
                <span>{t("自動前往")}</span>
              </button>
            )}
            {mission && (
              <button type="button" onClick={() => game?.skip()}>
                <Icon d={icons.run} />
                <span>{t("跳過，看故事")}</span>
              </button>
            )}
            <button type="button" onClick={() => setMenu(true)}>
              <Icon d={icons.menu} />
              <span>{t("選單")}</span>
            </button>
          </div>
        </div>

        {hud?.beats && game && (
          <Beats beats={hud.beats} hit={game.hit} patient={patient} />
        )}
        {/* Beside and above each other in one grid (see .city-low): whatever
            comes up, however long its words are, covers nothing else. None of it
            is a paragraph: whoever sets more space below those (WCAG 1.4.12)
            would lose what is above */}
        <div className="city-low">
          <div className="city-says" aria-live="polite">
            {hud?.toast && (
              <div className="city-toast">{withNames(hud.toast)}</div>
            )}
            {hud?.quiz && (
              <div className="city-quiz">
                <div className="city-ask">{hud.quiz.text}</div>
                <div className="city-answers">
                  {[true, false].map((yes) => (
                    <button
                      type="button"
                      key={String(yes)}
                      className={
                        hud.quiz?.answered === yes
                          ? hud.quiz.right === yes
                            ? "is-right"
                            : "is-wrong"
                          : ""
                      }
                      aria-label={yes ? t("O，對") : t("X，不對")}
                      aria-disabled={answered}
                      aria-pressed={
                        answered ? hud.quiz?.answered === yes : undefined
                      }
                      onClick={() => !answered && game?.answer(yes)}
                    >
                      {yes ? "O" : "X"}
                    </button>
                  ))}
                </div>
                {answered && (
                  <div className="city-verdict">
                    {hud.quiz.answered === hud.quiz.right ? (
                      <>
                        <Icon d={icons.tick} />
                        {t("答對了！")}
                      </>
                    ) : (
                      <>
                        <Icon d={icons.cross} />
                        {t("答錯了。")}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
            {hud?.line && <div className="city-line">{hud.line}</div>}
          </div>

          {hud?.photo && hud.photos.length > 0 && (
            <div className="city-roll" aria-hidden="true">
              {hud.photos.map((src) => (
                <img key={src} src={src} alt="" />
              ))}
            </div>
          )}
          {touch && !hud?.beats && !hud?.quiz && (
            <Stick
              move={(x, y) => {
                stick.current = { x, y };
              }}
            />
          )}
          <div className="city-acts">
            {hud?.button && (
              <button
                type="button"
                className="city-key"
                ref={big}
                onClick={() => game?.act()}
              >
                {!touch && <kbd>{letters ? "E" : "Enter"}</kbd>}
                {hud.button}
              </button>
            )}
          </div>
          {touch && !hud?.beats && !hud?.quiz && !hud?.photo && (
            <div className="city-pads">
              {!driving && (
                <button
                  type="button"
                  aria-label={t("跑步")}
                  aria-pressed={run}
                  onClick={() => setRun(!run)}
                >
                  <Icon d={icons.run} />
                </button>
              )}
              {driving ? (
                <button
                  type="button"
                  aria-label={t("煞車")}
                  onPointerDown={() => world && (world.input.jump = true)}
                  onPointerUp={() => world && (world.input.jump = false)}
                  onPointerCancel={() => world && (world.input.jump = false)}
                  onClick={(event) => {
                    if (event.detail || !world) return;
                    world.input.jump = true;
                    window.setTimeout(() => (world.input.jump = false), 600);
                  }}
                >
                  <Icon d={icons.brake} />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={t("跳")}
                  onClick={() => world && (world.input.jump = true)}
                >
                  <Icon d={icons.jump} />
                </button>
              )}
            </div>
          )}
          {!touch && (
            <div className="city-keys" aria-hidden="true">
              {[
                [letters ? "WASD" : cap, driving ? t("開車") : t("走路")],
                ...(driving
                  ? [["Space", t("煞車")]]
                  : [
                      ["Shift", t("跑步")],
                      ["Space", t("跳")],
                    ]),
                [letters ? "Z X" : "Home End", t("轉鏡頭")],
                ...(letters
                  ? [
                      ["G", t("自動前往")],
                      ["R", t("電台")],
                      ["M", t("選單")],
                    ]
                  : [["Esc", t("選單")]]),
              ].map(([key, what]) => (
                <span key={key}>
                  <kbd>{key}</kbd> {what}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* A mission done: the story behind it */}
      {hud?.card && !menu && (
        <div
          className="city-sheet city-card"
          ref={sheet}
          tabIndex={-1}
          role="group"
          aria-labelledby="city-card-title"
        >
          <p className="city-passed">
            <Icon d={icons.tick} />
            {t("過關！")}
            <span>
              {hud.done.length} / {missions.length}
            </span>
          </p>
          <p className="city-card-mission">{hud.card.mission.title}</p>
          <h2
            id="city-card-title"
            lang={
              langOf(hud.card.mission.deed.title) === "en" ? english : undefined
            }
          >
            <Dotted>{hud.card.mission.deed.title}</Dotted>
          </h2>
          {hud.card.photos.length > 0 && (
            <nav className="city-strip" aria-label={hud.card.mission.title}>
              {hud.card.photos.map((src, k) => (
                <Link key={k} href={src} download={`lai-city-${k + 1}.jpg`}>
                  <img src={src} alt={t("下載第 {0} 張照片", k + 1)} />
                </Link>
              ))}
            </nav>
          )}
          <p>{hud.card.mission.deed.text}</p>
          {hud.card.mission.deed.tags && (
            <ul className="city-tags">
              {hud.card.mission.deed.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
          {hud.card.mission.deed.note && (
            <p className="city-note">{hud.card.mission.deed.note}</p>
          )}
          <p className="city-links">
            {hud.card.mission.deed.links.map(({ text, href }) => (
              <Out key={href} href={href}>
                {withNames(text.trim())}
              </Out>
            ))}
          </p>
          {!after && (
            <p className="city-all">
              {t("你已經走完整座城市，謝謝你認識我。")}
            </p>
          )}
          <div className="city-choices">
            {after && (
              <button
                type="button"
                className="city-key"
                onClick={() => go(after.id)}
              >
                {t("下一關：")}
                {gap}
                {after.title}
              </button>
            )}
            <button
              type="button"
              className="city-key is-quiet"
              onClick={() => game?.roam()}
            >
              {t("在城市裡逛逛")}
            </button>
          </div>
        </div>
      )}

      {hud?.failed && !menu && (
        <div
          className="city-sheet city-card"
          ref={sheet}
          tabIndex={-1}
          role="group"
          aria-labelledby="city-failed"
        >
          <p className="city-card-mission">{mission?.title}</p>
          <h2 id="city-failed">{hud.failed}</h2>
          <div className="city-choices">
            <button
              type="button"
              className="city-key"
              onClick={() => mission && go(mission.id)}
            >
              {t("再試一次")}
            </button>
            {hud.rushed && !patient && (
              <button
                type="button"
                className="city-key is-quiet"
                onClick={() => {
                  takeTime(true);
                  if (mission) go(mission.id);
                }}
              >
                {t("再試一次，不限時間")}
              </button>
            )}
            <button
              type="button"
              className="city-key is-quiet"
              onClick={() => game?.skip()}
            >
              {t("跳過，看故事")}
            </button>
          </div>
        </div>
      )}

      {menu && (
        <div
          className="city-sheet city-menu"
          ref={sheet}
          tabIndex={-1}
          role="group"
          aria-labelledby="city-menu-title"
        >
          <div className="city-menu-head">
            <h2 id="city-menu-title" lang={english}>
              LAI CITY
            </h2>
            <button
              type="button"
              className="city-key"
              onClick={() => setMenu(false)}
            >
              {t("繼續玩")}
            </button>
          </div>
          <p className="city-menu-sum">
            {t(
              "過了 {0} 關 · 找到 {1} 顆隱藏星星 · {2} 個彩蛋",
              hud?.done.length ?? 0,
              hud?.stars.length ?? 0,
              hud?.eggs.length ?? 0,
            )}
          </p>
          <h3>{t("直接前往任何一關")}</h3>
          <ol className="city-list">
            {missions.map((item, k) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={item.id === hud?.mission ? "true" : undefined}
                  onClick={() => go(item.id)}
                >
                  <span
                    className={
                      hud?.done.includes(item.id)
                        ? "city-no is-done"
                        : "city-no"
                    }
                  >
                    {hud?.done.includes(item.id) ? (
                      <Icon d={icons.tick} />
                    ) : (
                      k + 1
                    )}
                  </span>
                  <span>
                    {item.title}
                    {hud?.done.includes(item.id) && (
                      <span className="toolbox-sr-only">{t("（過關了）")}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <h3 id="city-hours">{t("現在幾點")}</h3>
          <div
            className="city-options"
            role="group"
            aria-labelledby="city-hours"
          >
            {[t("午後"), t("黃昏"), t("晚上"), t("清晨")].map((name, k) => (
              <button
                type="button"
                key={name}
                aria-pressed={hour === k}
                onClick={() => {
                  setHour(k);
                  world?.setHour(k, true);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <h3>{t("電台")}</h3>
          <div className="city-options" role="group" aria-label={t("電台")}>
            {stations.map(({ id, name }, k) => (
              <button
                type="button"
                key={id}
                aria-pressed={station === k}
                onClick={() => tune(k)}
                lang={english}
              >
                {name}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={station < 0}
              onClick={() => tune(-1)}
            >
              {t("不聽電台")}
            </button>
          </div>
          <h3 id="city-looks">{t("聲音與畫面")}</h3>
          <Switch
            name={t("聲音")}
            on={sounds}
            flip={() => {
              setSounds(!sounds);
              keep({ sound: !sounds });
              speaker.current?.set(!sounds);
            }}
          />
          <div
            className="city-options"
            role="group"
            aria-labelledby="city-looks"
          >
            {(["high", "low"] as const).map((kind) => (
              <button
                type="button"
                key={kind}
                aria-pressed={quality === kind}
                onClick={() => {
                  if (kind === quality || !world) return;
                  keep({ quality: kind, worn: undefined });
                  setQuality(kind);
                  world.pace.use(kind);
                  world.pace.weigh(world.draw);
                }}
              >
                {kind === "high" ? t("精緻畫面") : t("流暢畫面")}
              </button>
            ))}
          </div>
          <h3>{t("怎麼玩都可以")}</h3>
          <Switch
            name={t("不限時間")}
            on={patient}
            flip={() => takeTime(!patient)}
          >
            {t("不倒數，字幕留到下一句，舞台上的音符會等你。")}
          </Switch>
          <Switch
            name={t("字母鍵")}
            on={letters}
            flip={() => {
              setLetters(!letters);
              keep({ letters: !letters });
            }}
          >
            {t(
              "用語音打字會誤觸的話，就關掉：只剩方向鍵、Enter、空白鍵、Shift 和 Esc。",
            )}
          </Switch>
          <details className="city-fold">
            <summary>{t("全部的按鍵")}</summary>
            <p>{t("點一下畫面，鏡頭就轉過去；按住拖曳也可以。")}</p>
            <dl className="city-keylist">
              {(
                [
                  [t("走路、開車、取景"), cap, "W A S D"],
                  [t("跑步"), "Shift"],
                  [t("跳、煞車、拍照"), "Space"],
                  [t("按大按鈕"), "Enter", "E"],
                  [t("轉鏡頭"), "Home End", "Z X"],
                  [t("抬頭、低頭"), "Page Up", "Page Down"],
                  [t("換下一個按鈕"), "Tab"],
                  [t("自動前往"), "G"],
                  [t("換電台"), "R"],
                  [t("回答 O 或 X"), "← →", "O X"],
                  [t("選單"), "Esc", "M"],
                ] as const
              )
                .map(([what, ...keys]) => ({
                  what,
                  keys: keys.filter(
                    (key) => letters || !/^[A-Z]( [A-Z])*$/.test(key),
                  ),
                }))
                .filter(({ keys }) => keys.length)
                .map(({ what, keys }) => (
                  <div key={what}>
                    <dt>
                      {keys.map((key) => (
                        <kbd key={key}>{key}</kbd>
                      ))}
                    </dt>
                    <dd>{what}</dd>
                  </div>
                ))}
            </dl>
          </details>
          <details className="city-fold city-eggs">
            <summary>
              {t("彩蛋收集冊")}
              <span>
                {hud?.eggs.length ?? 0} / {eggs.length}
              </span>
            </summary>
            <p>{t("路上藏著很多台灣人才懂的小東西，走近一點就會發現。")}</p>
            <ul>
              {[...eggs]
                .sort((a, b) => Number(found(b.id)) - Number(found(a.id)))
                .map(({ id, area, title, text }) => (
                  <li key={id} className={found(id) ? "is-found" : ""}>
                    <b>{found(id) ? title : "？"}</b>
                    <span>{found(id) ? text : t("還沒找到，在{0}", area)}</span>
                  </li>
                ))}
            </ul>
          </details>
          <div className="city-choices">
            <button type="button" className="city-key is-quiet" onClick={close}>
              {t("離開城市，回到網頁")}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
