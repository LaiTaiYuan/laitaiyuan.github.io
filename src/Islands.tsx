import { english, withNames } from "./foreign";
import { gap, language, source, t } from "./i18n";
import { Rows } from "./Rows";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { track } from "./analytics";
import { useFullStage } from "./fullStage";
import { brandLogo } from "./data/brandMark";
import { allEggsLine, islandEggs, playLines } from "./data/islandPlay";
import type { EggId, PlayAct, PlayId } from "./data/islandPlay";
import {
  islandRoutes,
  islandSpotCount,
  islands,
  youIsland,
} from "./data/islands";
import type { IslandId } from "./data/islands";
import type { IslandEvents, IslandWorld } from "./islandWorld";
import { useDaypart } from "./motion";
import type { Daypart } from "./motion";
import type { PhoneTab } from "./IslandPhone";
import { Chevron } from "./Universe";

const base = import.meta.env.BASE_URL;
// The residents' phone: puns do not survive translation, so it is there in
// Chinese only (data/islandPhone.ts).
const hasPhone = language.id === "zh-Hant";
const IslandPhone = lazy(() => import("./IslandPhone"));
const dayparts: readonly { id: Daypart; short: string; label: string }[] = [
  { id: "morning", short: t("晨"), label: t("清晨") },
  { id: "day", short: t("日"), label: t("白天") },
  { id: "evening", short: t("昏"), label: t("黃昏") },
  { id: "night", short: t("夜"), label: t("夜晚") },
];
// Two letters fit a round button; where the words are longer, the sky itself
// is on them
const drawn = dayparts.some(({ short }) => [...short].length > 2);
const skies: Record<Daypart, string> = {
  morning: "M3 19h18M7 19a5 5 0 0 1 10 0M12 10V3.5M9.2 6.2 12 3.5l2.8 2.7",
  day: "M12 7.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7",
  evening: "M3 19h18M7 19a5 5 0 0 1 10 0M12 3.5V10M9.2 7.3 12 10l2.8-2.7",
  night: "M20 14.6A8.4 8.4 0 1 1 9.4 4a6.7 6.7 0 0 0 10.6 10.6Z",
};
const carryLine = t("要放哪裡？點一下那個地方，或用方向鍵帶著走。");
const walkLine = t("用方向鍵可以移動地圖，上了島就帶小獅子走動");
// Every landmark in turn, island by island: the tour of the arrows below.
const stops = islands.flatMap((island) =>
  island.spots.map((spot, look) => ({ island: island.id, look, spot })),
);
const konami = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

type Handlers = Pick<
  IslandEvents,
  "pick" | "look" | "play" | "turned" | "hand" | "over" | "zoomed" | "bottle"
>;

// Loads the three.js world (src/islandWorld.ts) once the section is near, and
// runs it only while the section is on screen. Until then, and wherever WebGL
// is missing or software-only, the static map stays.
function useIslandWorld(handlers: Handlers) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<IslandWorld | null>(null);
  const handlersRef = useRef(handlers);
  const [live, setLive] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (
      !stage ||
      !canvas ||
      !("IntersectionObserver" in window) ||
      !("ResizeObserver" in window)
    )
      return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let world: IslandWorld | null = null;
    let visible = false;
    let cancelled = false;
    const drop = () => {
      world?.destroy();
      world = null;
      worldRef.current = null;
      setLive(false);
    };
    const start = () =>
      import("./islandWorld").then(
        ({ createIslandWorld }) => {
          if (cancelled) return;
          world = createIslandWorld(
            stage,
            canvas,
            {
              pick: (id, look) => handlersRef.current.pick(id, look),
              look: (index) => handlersRef.current.look(index),
              play: (id, act, eggs) => handlersRef.current.play(id, act, eggs),
              turned: (on) => handlersRef.current.turned(on),
              hand: (pet) => handlersRef.current.hand(pet),
              over: (id) => handlersRef.current.over(id),
              zoomed: (more, less) => handlersRef.current.zoomed(more, less),
              bottle: () => handlersRef.current.bottle(),
              reveal: () => setRevealed(true),
              lost: drop,
            },
            still,
            hasPhone,
          );
          if (!world) return;
          worldRef.current = world;
          setLive(true);
          world.run(visible);
        },
        () => {}, // the chunk did not load: keep the static map
      );
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        start();
      },
      { rootMargin: "120% 0px" },
    );
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      world?.run(visible);
    });
    near.observe(stage);
    seen.observe(stage);
    return () => {
      cancelled = true;
      near.disconnect();
      seen.disconnect();
      drop();
    };
  }, []);

  return { stageRef, canvasRef, worldRef, live, revealed };
}

// The archipelago drawn flat: what shows before the 3D world loads, without
// JavaScript, under WebGL that is missing or software-only.
function IslandMap({
  focus,
  pick,
}: {
  focus: IslandId | null;
  pick: (id: IslandId) => void;
}) {
  const { x, y, width, height } = brandLogo.i;
  const shape = (id: IslandId) => ({
    className: focus === id ? "isl-map-land is-focus" : "isl-map-land",
    onClick: () => pick(id),
  });
  return (
    <svg className="isl-map" viewBox="0 8 222 224" aria-hidden="true">
      <defs>
        <pattern
          id="isl-halftone"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <circle cx="3" cy="3" r="1.3" />
        </pattern>
      </defs>
      <rect
        className="isl-map-sea"
        x="-400"
        y="-200"
        width="1022"
        height="640"
      />
      <rect
        x="-400"
        y="-200"
        width="1022"
        height="640"
        fill="url(#isl-halftone)"
      />
      <g {...shape("l")}>
        <polygon points={brandLogo.l} />
      </g>
      <g {...shape("a")}>
        <polygon points={brandLogo.aLeft} />
        <polygon className="isl-map-light" points={brandLogo.aRight} />
        <path className="isl-map-star" d={brandLogo.star} />
      </g>
      <g {...shape("i")}>
        <rect x={x} y={y} width={width} height={height} />
      </g>
      <g {...shape("you")}>
        <circle
          className="isl-map-blank"
          cx={youIsland.center[0]}
          cy={youIsland.center[1]}
          r={youIsland.radius}
        />
      </g>
      {islands.map((island) =>
        island.spots.map((spot, index) => (
          <circle
            key={`${island.id}-${index}`}
            className="isl-map-spot"
            cx={spot.at[0]}
            cy={spot.at[1]}
            r="3.2"
          />
        )),
      )}
    </svg>
  );
}

// The eggs found in this browser, kept between visits where storage works.
const eggStore = "lai-islands-eggs";
const storage = {
  get() {
    try {
      return window.localStorage.getItem(eggStore);
    } catch {
      return null;
    }
  },
  set(value: string) {
    try {
      window.localStorage.setItem(eggStore, value);
    } catch {
      // Private mode or blocked storage: the eggs are there to find again.
    }
  },
};

type Said = { key: number; name: string; line: string };

// What the islands say back (data/islandPlay.ts): the lion's bubble, the note
// when an easter egg turns up, and the eggs this browser has found.
function useIslandPlay() {
  const [say, setSay] = useState<Said | null>(null);
  const [toast, setToast] = useState<{ key: number; text: string } | null>(
    null,
  );
  const [found, setFound] = useState<ReadonlySet<EggId>>(() => new Set());
  const [heard, setHeard] = useState("");
  const foundRef = useRef(found);
  const told = useRef(new Map<string, number>());
  const count = useRef(0);
  const hints = useRef(0);
  // Until when a button speaks for the islands, so that screen readers hear
  // the answer too (the bubble itself is decoration), and what comes of it a
  // moment later: an animal lands.
  const aloud = useRef(0);

  useEffect(() => {
    const saved = storage.get();
    if (!saved) return;
    try {
      const ids: unknown = JSON.parse(saved);
      if (!Array.isArray(ids)) return;
      const next = new Set(
        islandEggs.map((egg) => egg.id).filter((id) => ids.includes(id)),
      );
      foundRef.current = next;
      setFound(next);
    } catch {
      // Unreadable: start the hunt over.
    }
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const speak = useCallback((name: string, line: string) => {
    count.current += 1;
    setSay({ key: count.current, name, line });
    if (performance.now() < aloud.current)
      setHeard(t("{0}：{1}{2}", name, line, count.current % 2 ? " " : ""));
  }, []);
  const play = useCallback(
    (id: PlayId, act: PlayAct, eggs?: readonly EggId[]) => {
      const fresh = eggs?.find((egg) => !foundRef.current.has(egg));
      const egg = islandEggs.find((item) => item.id === fresh);
      if (egg) {
        const next = new Set(foundRef.current).add(egg.id);
        foundRef.current = next;
        setFound(next);
        storage.set(JSON.stringify([...next]));
        track(`island/egg/${egg.id}`, `彩蛋：${source(egg.name)}`);
        if (next.size === islandEggs.length)
          track("island/egg/all", "彩蛋全部找到");
        speak(t("彩蛋：{0}", egg.name), egg.line);
        setToast({
          key: count.current,
          text:
            next.size === islandEggs.length
              ? allEggsLine
              : t(
                  "找到彩蛋 {0}/{1}：{2}",
                  next.size,
                  islandEggs.length,
                  egg.name,
                ),
        });
        return;
      }
      const entry = playLines[id];
      track(`island/play/${id}`, `玩：${source(entry.name)}`);
      const lines = entry[act] ?? entry.poke;
      const key = `${id}.${act}`;
      const turn = told.current.get(key) ?? 0;
      told.current.set(key, turn + 1);
      speak(entry.name, lines[turn % lines.length]);
    },
    [speak],
  );
  // The counter's hint: the next egg still hidden, in turn.
  const hint = useCallback(() => {
    const left = islandEggs.filter((egg) => !foundRef.current.has(egg.id));
    if (!left.length) {
      speak(t("彩蛋"), allEggsLine);
      return;
    }
    speak(t("提示"), left[hints.current % left.length].hint);
    hints.current += 1;
  }, [speak]);
  const out = useCallback((act: () => void) => {
    aloud.current = performance.now() + 2500;
    act();
  }, []);
  // What was said stays until something else is said or done (WCAG 2.2.1)
  const hush = useCallback(() => setSay(null), []);
  return { say, toast, found, heard, play, hint, out, hush };
}

export function IslandsSection() {
  const [focus, setFocus] = useState<IslandId | null>(null);
  const [spot, setSpot] = useState<number | null>(null);
  // The landmark the camera has flown up to, within the focused island.
  const [look, setLook] = useState<number | null>(null);
  // The visitor has turned the view away from its framing.
  const [turned, setTurned] = useState(false);
  // The animal last touched: the hand button picks it up and puts it down.
  const [pet, setPet] = useState<Parameters<IslandEvents["hand"]>[0]>(null);
  const [chosenTime, setChosenTime] = useState<Daypart | null>(null);
  const taipei = useDaypart();
  const time = chosenTime ?? taipei;
  const choose = useCallback((id: IslandId | null, at?: number) => {
    setFocus(id);
    setSpot(null);
    setLook(at ?? null);
  }, []);
  // What the mouse is over, and whether the view can go closer or back out.
  const [over, setOver] = useState<PlayId | null>(null);
  const [zoom, setZoom] = useState({ more: true, less: false });
  // The lion has been sent somewhere: the bubble need not say how any more.
  const [walked, setWalked] = useState(false);
  const fun = useIslandPlay();
  const { play, hush } = fun;
  // 賴導's take (the director's chair, three claps in a row): the stage goes
  // widescreen for a moment.
  const [take, setTake] = useState(0);
  useEffect(() => {
    if (!take) return;
    const timer = window.setTimeout(() => setTake(0), 3600);
    return () => window.clearTimeout(timer);
  }, [take]);
  // The residents' phone, and the bottles with a pun in them out at sea
  const [phone, setPhone] = useState<PhoneTab | null>(null);
  const [bottle, setBottle] = useState(0);
  const phoneButton = useRef<HTMLButtonElement>(null);
  const openPhone = (tab: PhoneTab) => {
    setPhone(tab);
    hush();
    track(`island/phone/${tab}`, "打開島民機");
  };
  const closePhone = () => {
    setPhone(null);
    // It is reachable again only once the phone is gone
    requestAnimationFrame(() =>
      phoneButton.current?.focus({ preventScroll: true }),
    );
  };
  const world = useIslandWorld({
    pick: choose,
    look: setLook,
    play: (id, act, eggs) => {
      if (eggs?.includes("director-take")) setTake((count) => count + 1);
      if (act === "walk") setWalked(true);
      play(id, act, eggs);
    },
    turned: (on) => {
      setTurned(on);
      if (on) hush();
    },
    hand: setPet,
    over: setOver,
    zoomed: (more, less) => setZoom({ more, less }),
    bottle: () => {
      setBottle((count) => count + 1);
      openPhone("puns");
    },
  });
  const { worldRef, live, stageRef } = world;
  const { full, enter, leave: shrink } = useFullStage(stageRef);
  // The room the stage leaves in the page while it has the screen
  const [room, setRoom] = useState(0);
  useEffect(() => {
    worldRef.current?.full(full);
  }, [full, live, worldRef]);
  // The world went away (the graphics card did): so does the way back
  useEffect(() => {
    if (full && !live) shrink();
  }, [full, live, shrink]);

  // ↑↑↓↓←→←→BA while the islands are on screen: everyone parties.
  useEffect(() => {
    let at = 0;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      at = key === konami[at] ? at + 1 : key === konami[0] ? 1 : 0;
      if (at < konami.length) return;
      at = 0;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return;
      worldRef.current?.party();
      play("konami", "poke", ["konami"]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [play, stageRef, worldRef]);

  useEffect(() => {
    worldRef.current?.focus(focus);
  }, [focus, live, worldRef]);
  useEffect(() => {
    worldRef.current?.light(time);
  }, [time, live, worldRef]);
  useEffect(() => {
    worldRef.current?.spot(spot);
  }, [spot, live, worldRef]);
  useEffect(() => {
    worldRef.current?.look(look);
  }, [look, focus, live, worldRef]);

  const hudRef = useRef<HTMLDivElement>(null);
  const current = islands.find((island) => island.id === focus);
  const looking = look === null ? undefined : current?.spots[look];
  // Which islands, and which stories on them, people open.
  useEffect(() => {
    hush();
  }, [focus, look, hush]);
  useEffect(() => {
    if (current)
      track(`island/visit/${current.id}`, `上島：${source(current.name)}`);
  }, [current]);
  useEffect(() => {
    if (current && looking)
      track(`island/look/${current.id}${look}`, `看：${source(looking.name)}`);
  }, [current, look, looking]);
  const carry = (event: KeyboardEvent) => {
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!step || !pet?.held) return;
    event.preventDefault();
    worldRef.current?.carry(step[0] * 0.04, step[1] * 0.04);
  };
  // The tour: from landmark to landmark, and at the end back up into the air.
  const stop = focus
    ? stops.findIndex(
        ({ island, look: at }) => island === focus && at === (look ?? 0),
      )
    : -1;
  const visit = (way: 1 | -1) => {
    const next = focus && look === null && way === 1 ? stop : stop + way;
    const to = stops[next];
    choose(to?.island ?? null, to?.look);
  };
  const last = look !== null && stop === stops.length - 1;
  // While the tour's buttons have the focus, the arrow keys lead the lion on,
  // or move the map from above.
  const stroll = (event: KeyboardEvent) => {
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!step || !live) return;
    event.preventDefault();
    worldRef.current?.stroll(step[0], step[1]);
  };
  const toggleLook = (index: number) =>
    setLook((value) => (value === index ? null : index));
  const onKeyDown = (event: KeyboardEvent) => {
    // Over the whole screen, Escape closes that first (fullStage.ts)
    if (event.key !== "Escape" || full) return;
    if (look !== null) setLook(null);
    else if (focus) choose(null);
  };
  // Some buttons over the stage come and go (「放下」, 「回到原位」, the way
  // back). One that goes while it has the focus hands it to the one before it,
  // so that the keyboard stays where it was and Escape keeps working.
  const at = useRef<{ button: HTMLElement; place: number } | null>(null);
  const place = (button: HTMLElement) => {
    const all = hudRef.current?.querySelectorAll<HTMLElement>("button") ?? [];
    at.current = { button, place: [...all].indexOf(button) };
  };
  const leave = ({ target }: FocusEvent) =>
    window.setTimeout(() => {
      if (target.isConnected && at.current?.button === target)
        at.current = null;
    });
  useEffect(() => {
    if (!at.current) return;
    if (at.current.button.isConnected) {
      place(at.current.button);
      return;
    }
    const before = Math.max(0, at.current.place - 1);
    at.current = null;
    if (document.activeElement === document.body)
      hudRef.current
        ?.querySelectorAll<HTMLElement>("button")
        .item(before)
        ?.focus({ preventScroll: true });
  });

  return (
    <section
      className="lp-section lp-islands"
      id="islands"
      aria-labelledby="islands-title"
      data-sky="#0a7fb0 #0a47d8"
      onKeyDown={onKeyDown}
    >
      <div className="lp-container">
        <div className="lp-section-heading">
          <div data-reveal="flip">
            <p className="lp-eyebrow" lang={english}>
              LAI ISLANDS
            </p>
            <h2 id="islands-title">
              <Rows>
                {t("這片群島，")}
                <>
                  {t("藏著一個")}
                  <span className="lp-underline">{t("名字。")}</span>
                </>
              </Rows>
            </h2>
          </div>
          <p data-reveal="">
            {t("每座島是一段故事：寫程式的、做 AI 的、唱歌的，")}
            {gap}
            <br />
            {t("還有一座留給你。等鏡頭從海面飛上天空，")}
            {gap}
            <br />
            {t("再點一座島，走進它的風景。可以拖著整張地圖走、")}
            {gap}
            <br />
            {t("抱起島上的動物，還藏著 {0} 個彩蛋。", islandEggs.length)}
          </p>
        </div>
        <div className="isl-board" data-live={live ? "" : undefined}>
          <div
            className="isl-stage"
            ref={world.stageRef}
            data-own-gl=""
            data-live={live ? "" : undefined}
            data-focus={focus ?? undefined}
            data-spot={spot ?? undefined}
            data-look={look ?? undefined}
            data-time={time}
            data-full={full ? "" : undefined}
          >
            <IslandMap focus={focus} pick={choose} />
            <canvas
              className="isl-canvas"
              ref={world.canvasRef}
              aria-hidden="true"
            />
            <div className="isl-tags" aria-hidden="true">
              {islands.map((island) => (
                <button
                  type="button"
                  tabIndex={-1}
                  key={island.id}
                  className="isl-tag"
                  data-isl-tag=""
                  data-island={island.id}
                  onClick={() => choose(island.id)}
                >
                  <span>
                    <b>{island.letter}</b>
                    <span>
                      {island.name}
                      {island.pun && (
                        <span className="isl-pun">({island.pun})</span>
                      )}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div className="isl-pins" aria-hidden="true">
              {islands.map((island) =>
                island.spots.map((item, index) => (
                  <button
                    type="button"
                    tabIndex={-1}
                    key={`${island.id}-${index}`}
                    className="isl-pin"
                    data-isl-pin=""
                    data-island={island.id}
                    data-spot={index}
                    onClick={() => focus === island.id && toggleLook(index)}
                  >
                    <span>{index + 1}</span>
                  </button>
                )),
              )}
            </div>
            {/* The name of what the mouse is over; the world puts it there */}
            <span className="isl-name-tag" data-isl-name="" aria-hidden="true">
              {over && <span key={over}>{playLines[over].name}</span>}
            </span>
            {take > 0 && (
              <div key={take} className="isl-film" aria-hidden="true">
                <span />
                <span>{t("賴導 作品")}</span>
              </div>
            )}
            <div
              className="isl-hud"
              ref={hudRef}
              inert={phone !== null}
              onFocus={(event) => place(event.target)}
              onBlur={leave}
            >
              <div className="isl-hud-main">
                {focus && (
                  <button
                    type="button"
                    className="isl-back"
                    onClick={() => (looking ? setLook(null) : choose(null))}
                  >
                    <span aria-hidden="true">←</span>{" "}
                    {looking
                      ? t("回到{0}", current?.name ?? "")
                      : t("回到群島")}
                  </button>
                )}
                {live && (
                  <button
                    type="button"
                    className="isl-back isl-poke"
                    onClick={() => fun.out(() => worldRef.current?.poke())}
                  >
                    <span aria-hidden="true">👆</span>
                    {t(" 戳一下")}
                  </button>
                )}
                {/* What dragging does, for those who do not drag */}
                {pet && (
                  <button
                    type="button"
                    className="isl-back"
                    aria-describedby="isl-carry"
                    aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                    onClick={() => fun.out(() => worldRef.current?.hold())}
                    onKeyDown={carry}
                  >
                    <span aria-hidden="true">🤲</span>{" "}
                    {pet.held
                      ? t("放下")
                      : t("抱起{0}", playLines[pet.id].name)}
                  </button>
                )}
                <span id="isl-carry" hidden>
                  {carryLine}
                </span>
                {live && (
                  <span className="isl-turns">
                    <button
                      type="button"
                      className="isl-back"
                      aria-label={t("向左轉")}
                      onClick={() => worldRef.current?.turn(-1)}
                    >
                      <Chevron />
                    </button>
                    <button
                      type="button"
                      className="isl-back"
                      aria-label={t("向右轉")}
                      onClick={() => worldRef.current?.turn(1)}
                    >
                      <Chevron />
                    </button>
                    {(
                      [
                        [1, t("放大"), zoom.more, "M12 5v14M5 12h14"],
                        [-1, t("縮小"), zoom.less, "M5 12h14"],
                      ] as const
                    ).map(([way, label, able, d]) => (
                      <button
                        type="button"
                        key={way}
                        className="isl-back isl-zooms"
                        aria-label={label}
                        aria-disabled={!able}
                        onClick={() => worldRef.current?.zoom(way)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <path d={d} />
                        </svg>
                      </button>
                    ))}
                  </span>
                )}
                {turned && (
                  <button
                    type="button"
                    className="isl-back isl-straighten"
                    onClick={() => worldRef.current?.straighten()}
                  >
                    <span aria-hidden="true">↺</span>
                    {t(" 回到原位")}
                  </button>
                )}
              </div>
              <div className="isl-hud-side">
                <div
                  className="isl-time"
                  role="group"
                  aria-label={t("群島的時間")}
                >
                  {dayparts.map((part) => (
                    <button
                      type="button"
                      key={part.id}
                      aria-pressed={time === part.id}
                      aria-label={
                        drawn || part.label.includes(part.short)
                          ? part.label
                          : `${part.short} (${part.label})`
                      }
                      title={part.label}
                      onClick={() =>
                        setChosenTime(part.id === taipei ? null : part.id)
                      }
                    >
                      {drawn ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d={skies[part.id]} />
                        </svg>
                      ) : (
                        part.short
                      )}
                    </button>
                  ))}
                </div>
                <div className="isl-corner">
                  {hasPhone && live && (
                    <button
                      type="button"
                      className="isl-eggs isl-phone-open"
                      ref={phoneButton}
                      aria-haspopup="dialog"
                      onClick={() => openPhone("feed")}
                    >
                      <span aria-hidden="true">📱</span>
                      <span className="isl-phone-name">島民機</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="isl-eggs"
                    aria-label={t(
                      "彩蛋：找到 {0} 個，共 {1} 個。聽一個提示",
                      fun.found.size,
                      islandEggs.length,
                    )}
                    title={t("彩蛋提示")}
                    data-track="island/hint"
                    data-track-title="聽彩蛋提示"
                    onClick={() => fun.out(fun.hint)}
                  >
                    <span aria-hidden="true">🥚</span>
                    <span>
                      <b>{fun.found.size}</b>/{islandEggs.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="isl-back isl-full"
                    aria-label={full ? t("離開全螢幕") : t("全螢幕")}
                    title={full ? t("離開全螢幕") : t("全螢幕")}
                    data-track="island/full"
                    data-track-title="群島全螢幕"
                    onClick={() => {
                      if (full) return shrink();
                      setRoom(stageRef.current?.offsetHeight ?? 0);
                      void enter();
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path
                        d={
                          full
                            ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
                            : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
                        }
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <p className="isl-toast" role="status">
              {fun.toast && (
                <span key={fun.toast.key}>
                  <span aria-hidden="true">🥚 </span>
                  {fun.toast.text}
                </span>
              )}
            </p>
            <p className="toolbox-sr-only" aria-live="polite">
              {fun.heard}
            </p>
            <p
              className="isl-lion"
              data-said={fun.say || pet?.held ? "" : undefined}
              aria-hidden="true"
            >
              <img
                src={`${base}images/lion/head.webp`}
                alt=""
                width="303"
                height="384"
                loading="lazy"
                decoding="async"
              />
              <span
                key={
                  fun.say
                    ? `say-${fun.say.key}`
                    : pet?.held
                      ? "held"
                      : (looking?.name ??
                        current?.id ??
                        (world.revealed ? "up" : "low"))
                }
              >
                {fun.say ? (
                  <>
                    <strong>{fun.say.name}</strong>
                    {fun.say.line}
                  </>
                ) : pet?.held ? (
                  carryLine
                ) : looking ? (
                  <>
                    <strong>{looking.name}</strong>
                    {current?.lion}
                  </>
                ) : current ? (
                  walked ? (
                    current.lion
                  ) : (
                    <>
                      <strong>{current.lion}</strong>
                      {t("點地面，小獅子就走過去")}
                    </>
                  )
                ) : world.revealed ? (
                  <>
                    <strong>{t("從上面看，是 LAI 😎")}</strong>
                    {t("點島飛過去，拖著地圖到處逛")}
                  </>
                ) : (
                  t("抓好，要起飛囉 ✈️")
                )}
              </span>
            </p>
            <div
              className="isl-tour"
              role="group"
              inert={phone !== null}
              aria-label={t("一站一站逛")}
              onKeyDown={stroll}
            >
              {/* The guide beside the stage is out of sight then */}
              {full && looking && (
                <div className="isl-story">
                  <p>{withNames(looking.text)}</p>
                  <a
                    href={looking.link.href}
                    {...(looking.link.external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    onClick={(event) => {
                      if (!looking.link.href.startsWith("#")) return;
                      event.preventDefault();
                      shrink(looking.link.href);
                    }}
                  >
                    {looking.link.label}
                    {looking.link.external && (
                      <span className="toolbox-sr-only">
                        {t("（另開分頁）")}
                      </span>
                    )}{" "}
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              )}
              {focus && (
                <button
                  type="button"
                  className="isl-tour-back"
                  aria-label={t("上一站")}
                  onClick={() => visit(-1)}
                >
                  <Chevron />
                </button>
              )}
              <span className="isl-tour-name" aria-live="polite">
                {looking ? (
                  <>
                    <small>
                      {stop + 1}/{stops.length}
                    </small>{" "}
                    {looking.name}
                  </>
                ) : (
                  current?.name
                )}
              </span>
              <button
                type="button"
                className="isl-tour-next"
                aria-describedby="isl-walk"
                data-track="island/tour"
                data-track-title="群島下一站"
                onClick={() => visit(1)}
              >
                <span>
                  {last ? t("回到天空") : focus ? t("下一站") : t("一站一站逛")}
                </span>
                <Chevron />
              </button>
              <span id="isl-walk" hidden>
                {walkLine}
              </span>
            </div>
            {phone && (
              <Suspense fallback={null}>
                <IslandPhone
                  tab={phone}
                  bottle={bottle}
                  setTab={setPhone}
                  close={closePhone}
                  go={({ island, look: at }) => {
                    closePhone();
                    choose(island, at);
                  }}
                  mood={(kind) => worldRef.current?.mood(kind)}
                />
              </Suspense>
            )}
          </div>

          {full && <div style={{ height: room }} />}

          <div className="isl-index">
            <p className="isl-index-head">
              <b>{t("島嶼導覽")}</b>
              {t("{0} 座島 ／ {1} 個地標", islands.length, islandSpotCount)}
            </p>
            <ol className="isl-list">
              {islands.map((island) => {
                const open = focus === island.id;
                return (
                  <li
                    key={island.id}
                    className={open ? "isl-entry is-open" : "isl-entry"}
                    data-island={island.id}
                  >
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`isl-${island.id}`}
                        onClick={() => choose(open ? null : island.id)}
                      >
                        <span className="isl-letter" aria-hidden="true">
                          {island.letter}
                        </span>
                        <span className="isl-name">
                          <span>
                            {island.id === "you"
                              ? island.name
                              : withNames(`${island.letter}・${island.name}`)}
                            {island.pun && (
                              <span className="isl-pun">({island.pun})</span>
                            )}
                          </span>
                          <small>{t("{0} 個地標", island.spots.length)}</small>
                        </span>
                      </button>
                    </h3>
                    <div className="isl-detail" id={`isl-${island.id}`}>
                      <p className="isl-line">{withNames(island.line)}</p>
                      <ol className="isl-spots">
                        {island.spots.map((item, index) => (
                          <li
                            key={item.name}
                            className={
                              open && look === index ? "is-looking" : undefined
                            }
                            onPointerEnter={() => open && setSpot(index)}
                            onPointerLeave={() => setSpot(null)}
                            onFocus={() => open && setSpot(index)}
                            onBlur={() => setSpot(null)}
                          >
                            <b className="isl-num" aria-hidden="true">
                              {index + 1}
                            </b>
                            <div>
                              <h4>
                                <button
                                  type="button"
                                  aria-pressed={open && look === index}
                                  onClick={() => open && toggleLook(index)}
                                >
                                  {item.name}
                                  <span className="isl-zoom" aria-hidden="true">
                                    {t("近看")}
                                  </span>
                                  {gap}
                                  <span className="toolbox-sr-only">
                                    {t("，在群島上近看")}
                                  </span>
                                </button>
                              </h4>
                              <p>{withNames(item.text)}</p>
                              <a
                                href={item.link.href}
                                {...(item.link.external
                                  ? {
                                      target: "_blank",
                                      rel: "noopener noreferrer",
                                    }
                                  : {})}
                              >
                                {item.link.label}
                                {item.link.external && (
                                  <span className="toolbox-sr-only">
                                    {t("（另開分頁）")}
                                  </span>
                                )}{" "}
                                <span aria-hidden="true">→</span>
                              </a>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="isl-routes">
              <p>{t("島上的動物在搬什麼？")}</p>
              <ul>
                {islandRoutes.map((route) => (
                  <li key={route.id} data-route={route.id}>
                    <b aria-hidden="true">{route.verb}</b>
                    <span>
                      <strong>{route.animal}</strong>
                      {withNames(route.text)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
