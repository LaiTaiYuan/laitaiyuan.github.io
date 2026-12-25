import { useCallback, useEffect, useRef, useState } from "react";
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
import type { Quality } from "./city/pace";
import { makeWorld } from "./city/world";
import type { World } from "./city/world";
import { eggs, missions } from "./data/city";
import type { EggId, MissionId } from "./data/city";
import { english, langOf, withNames } from "./foreign";
import { gap, t } from "./i18n";
import { OutMark } from "./Marks";
import { Dotted } from "./Rows";
import { isHeld } from "./still";

// LAI CITY on the screen: loads the city (src/city/world.ts), passes on keys,
// sticks and buttons, and shows what the missions say (src/city/missions.ts).
// Everything can be done with the keyboard, and with single presses: the lion
// finds his own way when asked to.

type Kept = {
  done: MissionId[];
  stars: number[];
  eggs: EggId[];
  quality?: Quality;
  sound?: boolean;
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
// Where to begin; what this machine has time for is found out by painting a few
// pictures (weigh in src/city/pace.ts). Asked for a finger, not for a mouse: a
// computer that is worked on from afar has neither
const suits = (): Quality =>
  window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 1000
    ? "low"
    : "high";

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
  radio:
    "M9 18V6l10-2v11M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3ZM19 15a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z",
};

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
  const dot = (
    x: number,
    z: number,
    tint: string,
    r: number,
    rim = "#0b1020",
  ) => {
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
    c.fillStyle = tint;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = rim;
    c.stroke();
    c.restore();
  };
  if (!game.hud.mission)
    for (const { mission, x, z } of game.open)
      dot(
        x,
        z,
        game.hud.done.includes(mission.id) ? "#8b98b0" : "#7db8ff",
        3.6,
      );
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
}: {
  beats: NonNullable<Hud["beats"]>;
  hit(lane: number): boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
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
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [beats]);
  return (
    <div className="city-beats">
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
            style={{ "--tint": tint } as CSSProperties}
            aria-label={t("第 {0} 軌", lane + 1)}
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
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <OutMark />
    <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
  </a>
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
  const [play, setPlay] = useState<{ world: World; game: Game } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [broken, setBroken] = useState(false);
  const [curtain, setCurtain] = useState(true); // over the city while it loads
  const [menu, setMenu] = useState(false);
  const [auto, setAuto] = useState(false);
  const [run, setRun] = useState(false);
  const [driving, setDriving] = useState(false);
  const [quality, setQuality] = useState<Quality>(
    () => kept().quality ?? suits(),
  );
  const [again, setAgain] = useState(false); // built once more, plainer
  const [sounds, setSounds] = useState(() => kept().sound ?? true);
  const [station, setStation] = useState(0);
  const [hour, setHour] = useState(-1); // chosen in the menu
  const [touch] = useState(
    () => window.matchMedia("(pointer: coarse)").matches,
  );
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
      sound,
      hour: 0,
      still:
        isHeld() ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      progress: (part) => !gone && setLoaded(part),
    })
      .then((world) => {
        if (gone) return world.dispose();
        const { done, stars, eggs } = kept();
        const game = makeGame(world, { done, stars, eggs }, (now) =>
          keep({ done: now.done, stars: now.stars, eggs: now.eggs }),
        );
        const stop = game.listen(() => setHud(game.hud));
        const map = mapRef.current;
        let since = 1;
        let [rode, led] = [false, false];
        world.listeners.tick.add((dt) => {
          since += dt;
          if (map && since > 0.07) {
            since = 0;
            drawMap(map, world, game);
          }
          const rides = Boolean(world.me.ride);
          if (rides !== rode) setDriving((rode = rides));
          if (world.auto !== led) setAuto((led = world.auto));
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
          stop();
          game.dispose();
          world.stop();
          world.dispose();
        };
        world.step(0.016);
        world.rehearse();
        world.pace.weigh(world.draw);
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
    if (menu) setHour(Math.round(world.hour));
    if (menu) world.stop();
    else world.start();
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
    else shell.current?.focus();
  }, [showing]);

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
    const lead = () => {
      const has = (...codes: string[]) =>
        Number(codes.some((code) => down.has(code)));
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
      const turn = Number(down.has("KeyX")) - Number(down.has("KeyZ"));
      let [x, y] = [turn, 0];
      if (view.photo) {
        x +=
          Number(down.has("ArrowRight") || down.has("KeyD")) -
          Number(down.has("ArrowLeft") || down.has("KeyA")) +
          stick.current.x;
        y +=
          Number(down.has("ArrowDown") || down.has("KeyS")) -
          Number(down.has("ArrowUp") || down.has("KeyW")) -
          stick.current.y;
      }
      if (x || y) world.look(x * dt * 1.7, y * dt * 1.1);
      lead();
    };
    world.listeners.tick.add(tick);
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { code } = event;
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
      if (/^Arrow|Space/.test(code)) event.preventDefault();
      const { beats, quiz } = game.hud;
      if (beats && !event.repeat) {
        const lane = ["ArrowLeft", "ArrowDown", "ArrowRight"].indexOf(code);
        if (lane >= 0) game.hit(lane);
      }
      if (
        quiz &&
        quiz.answered === null &&
        (code === "KeyO" || code === "KeyX")
      )
        return game.answer(code === "KeyO");
      if (!event.repeat) {
        if (code === "KeyE" || code === "Enter") game.act();
        if (code === "KeyG") flip();
        if (code === "KeyR") tuneNext.current();
        if (code === "Space" && !world.me.ride) {
          if (game.hud.photo || game.hud.button === t("放下")) game.act();
          else input.jump = true;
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
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const openRef = useRef(open);
  openRef.current = open;
  const running = useRef(run);
  running.current = run;
  const tuneNext = useRef(() => {});
  tuneNext.current = () =>
    tune(station >= stations.length - 1 ? -1 : station + 1);

  // Tab goes round inside the game
  const round = (event: KeyPress) => {
    if (event.key !== "Tab") return;
    const all = [
      ...(shell.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not(:disabled), summary",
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

  // Dragging looks around
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const looking = {
    onPointerDown: (event: Press) => {
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      shell.current?.focus();
    },
    onPointerMove: (event: Press) => {
      const from = drag.current;
      if (!from || from.id !== event.pointerId || !world) return;
      const pace = event.pointerType === "touch" ? 0.0062 : 0.0042;
      world.look(
        (event.clientX - from.x) * pace * (world.view.photo ? -0.7 : 1),
        (event.clientY - from.y) * pace * (world.view.photo ? -0.7 : 0.8),
      );
      Object.assign(from, { x: event.clientX, y: event.clientY });
    },
    onPointerUp: () => (drag.current = null),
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
      <div className="city-view" ref={view} aria-hidden="true" {...looking} />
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
              <p role="status">{t("獅子正在出門…")}</p>
              <span className="city-bar" aria-hidden="true">
                <i style={{ transform: `scaleX(${Math.max(0.04, loaded)})` }} />
              </span>
            </>
          )}
        </div>
      )}

      {/* What is seen while playing */}
      <div className="city-hud" hidden={!play || open}>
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
              {mission && <p className="city-goal-name">{mission.title}</p>}
              {hud?.goal && (
                <p role="status">
                  {!mission && <span>{t("下一關：")}</span>}
                  {!mission && gap}
                  {hud.goal}
                </p>
              )}
              {(hud?.count || hud?.clock != null) && (
                <p className="city-count">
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
                </p>
              )}
              {hud?.meter != null && (
                <p className="city-meter">
                  <span>{t("平穩度")}</span>
                  <span className="city-bar">
                    <i style={{ transform: `scaleX(${hud.meter})` }} />
                  </span>
                </p>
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
            {world?.target && !hud?.photo && !hud?.quiz && (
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

        <div className="city-says" aria-live="polite">
          {hud?.toast && <p className="city-toast">{withNames(hud.toast)}</p>}
          {hud?.quiz && (
            <div className="city-quiz">
              <p>{hud.quiz.text}</p>
              <div>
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
                    disabled={hud.quiz?.answered !== null}
                    onClick={() => game?.answer(yes)}
                  >
                    {yes ? "O" : "X"}
                  </button>
                ))}
              </div>
            </div>
          )}
          {hud?.line && <p className="city-line">{hud.line}</p>}
        </div>

        {hud?.photo && hud.photos.length > 0 && (
          <div className="city-roll" aria-hidden="true">
            {hud.photos.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        )}
        {hud?.beats && game && <Beats beats={hud.beats} hit={game.hit} />}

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
              onClick={() => game?.act()}
            >
              {!touch && <kbd>E</kbd>}
              {hud.button}
            </button>
          )}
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
        </div>
        {!touch && (
          <p className="city-keys" aria-hidden="true">
            {[
              ["WASD", driving ? t("開車") : t("走路")],
              ...(driving
                ? [["Space", t("煞車")]]
                : [
                    ["Shift", t("跑步")],
                    ["Space", t("跳")],
                  ]),
              ["G", t("自動前往")],
              ["R", t("電台")],
              ["M", t("選單")],
            ].map(([key, what]) => (
              <span key={key}>
                <kbd>{key}</kbd> {what}
              </span>
            ))}
          </p>
        )}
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
            <div className="city-strip">
              {hud.card.photos.map((src, k) => (
                <a
                  key={k}
                  href={src}
                  download={`lai-city-${k + 1}.jpg`}
                  aria-label={t("下載第 {0} 張照片", k + 1)}
                >
                  <img src={src} alt="" />
                </a>
              ))}
            </div>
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
              {t("關掉")}
            </button>
          </div>
          <h3>{t("聲音與畫面")}</h3>
          <div className="city-options">
            <button
              type="button"
              aria-pressed={sounds}
              onClick={() => {
                setSounds(!sounds);
                keep({ sound: !sounds });
                speaker.current?.set(!sounds);
              }}
            >
              {sounds ? t("聲音開") : t("聲音關")}
            </button>
            {(["high", "low"] as const).map((kind) => (
              <button
                type="button"
                key={kind}
                aria-pressed={quality === kind}
                onClick={() => {
                  if (kind === quality || !world) return;
                  keep({ quality: kind });
                  setQuality(kind);
                  world.pace.use(kind);
                  world.pace.weigh(world.draw);
                }}
              >
                {kind === "high" ? t("精緻畫面") : t("流暢畫面")}
              </button>
            ))}
          </div>
          <details className="city-eggs">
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
