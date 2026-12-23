import { LanguageMenu } from "./LanguageMenu";
import { FaqSection } from "./Faq";
import { english, langOf, withEnglish, withNames } from "./foreign";
import { gap, language, pageBase, source, t } from "./i18n";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { track } from "./analytics";
import lion from "./data/lionScene.json";
import { mileRests, mileSongs, mileStops, mileSubtitle } from "./data/lastMile";
import { freshlyLanded, place } from "./data/places";
import { lionMotto } from "./data/lionQuips";
import { businessCard, profile, tracks } from "./data/profile";
import { useLionHead } from "./lionHead";
import { PlayMark, TurnMark } from "./Marks";
import { MileGlyph } from "./MileGlyph";
import {
  useCursorBadge,
  useDaypart,
  useHeroParallax,
  useMagnetic,
  useReveal,
  useScrollProgress,
  useScrollSpy,
  useScrolled,
  useTilt,
} from "./motion";
import type { Daypart } from "./motion";
import { useStoryDots } from "./storyDots";
import { useStackGame } from "./stackGame";
import { BrandLogo } from "./BrandLogo";
import { BrandStorySection } from "./BrandMark";
import { Card3D } from "./Card3D";
import { CardIcon } from "./CardIcon";
import { IslandsSection } from "./Islands";
import { MotionToggle } from "./MotionToggle";
import { SiteLinks } from "./SiteLinks";
import { Dotted, Rows } from "./Rows";
import { PostcardsSection, Whereabouts } from "./World";
import { worldImage } from "./travel";
import taiwanHexes from "./data/taiwanHexes.json";
import { Exhibit, Gallery, Universe } from "./Universe";
import { useWorld } from "./universeState";
import type { Hit } from "./worldKit";

const base = import.meta.env.BASE_URL;
const links = profile.links;
const navSections = ["work", "about", "music"] as const;
const interests = [
  [t("軟體工程"), "code"],
  [t("AI 實作"), "spark"],
  [t("音樂創作"), "music"],
  [t("好工具分享"), "tools"],
] as const;
// Chapter copy is split into clauses so lines only break at punctuation.
const storyChapters = [
  {
    glyph: t("聽"),
    title: t("聽故事"),
    text: [
      t("每一段經歷、每一個正在面對的問題，"),
      t("都有值得被理解的脈絡。"),
      t("先把故事聽完，"),
      t("才知道要從哪裡開始。"),
    ],
  },
  {
    glyph: t("寫"),
    title: t("寫故事"),
    text: [
      t("把聽見的需要寫成程式，"),
      t("把感受寫進文字與旋律，"),
      t("讓想法慢慢有了能運作的形狀。"),
    ],
  },
  {
    glyph: t("創"),
    title: t("一起創造故事"),
    text: [
      t("從家庭財務到醫療現場，"),
      t("和不同的人一起，"),
      t("把技術放進真實的問題裡。"),
    ],
  },
] as const;
const storyGlyphs = storyChapters.map((chapter) => chapter.glyph);
// Leonard's stack, bottom to top, painted on the game's layers (sources in
// docs/content-sources.md); past the last one the floors are numbered.
const stackLayers = [
  t("資料庫"),
  "JAVA",
  "SPRING BOOT",
  "REST API",
  "AWS",
  t("AI 應用"),
  t("LLM 送測"),
  t("音樂創作"),
  t("聽故事"),
  t("寫故事"),
  t("好奇心"),
  t("一起創造"),
] as const;
const stackRanks = [
  { min: 30, title: t("獅子王"), line: t("比 Leonard 還會疊，太強了！") },
  { min: 20, title: t("架構師"), line: t("連雲端架構都難不倒你。") },
  { min: 12, title: t("資深工程師"), line: t("穩穩的，值得信賴。") },
  { min: 6, title: t("工程師"), line: t("系統開始有樣子了。") },
  { min: 0, title: t("實習生"), line: t("先把地基打穩，再來一次！") },
] as const;
const heroSizes = "(max-width: 760px) 100vw, (max-width: 1400px) 55vw, 720px";
const portraitSizes =
  "(max-width: 760px) 130vw, (max-width: 1400px) 58vw, 780px";
// The two lights in the sky over the hero, by the time of day in Taipei
const heroSkies: Record<Daypart, string> = {
  morning: "#a8641a #0a5bff",
  day: "#0a5bff #0a7f9a",
  evening: "#b8401a #5b2bd0",
  night: "#2a2bd0 #0a47d8",
};

// Responsive encodes produced by scripts/build-images.py and
// scripts/build-lion-scene.py; the original file stays as the <img> fallback.
function Picture({
  stem,
  widths,
  sizes,
  children,
}: {
  stem: string;
  widths: number[];
  sizes: string;
  children: ReactNode;
}) {
  const set = (ext: string) =>
    widths.map((w) => `${base}${stem}-${w}.${ext} ${w}w`).join(", ");
  return (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      {children}
    </picture>
  );
}

// Studio scene layers are cut from the lion illustration by
// scripts/build-lion-scene.py and laid back over the base at the same spot
// (see docs/lion-art.md). Boxes and pivots are percentages of the scene.
type LionLayer = keyof typeof lion.layers;

function pct(value: number, total: number) {
  return `${((value / total) * 100).toFixed(3)}%`;
}

function sceneRect(x0: number, y0: number, x1: number, y1: number) {
  return {
    left: pct(x0, lion.width),
    top: pct(y0, lion.height),
    width: pct(x1 - x0, lion.width),
    height: pct(y1 - y0, lion.height),
  } satisfies CSSProperties;
}

function sceneSpot(x: number, y: number, size: number): CSSProperties {
  return {
    left: pct(x - size / 2, lion.width),
    top: pct(y - size / 2, lion.height),
    width: pct(size, lion.width),
  };
}

function SceneLayer({
  name,
  children,
}: {
  name: LionLayer;
  children?: ReactNode;
}) {
  const box = lion.layers[name];
  return (
    <div
      className={`lp-layer lp-layer--${name}`}
      data-layer={name}
      style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%` }}
    >
      <img
        src={`${base}images/lion/${name}.webp`}
        alt=""
        decoding="async"
        fetchPriority="low"
        style={{ transformOrigin: `${box.ox}% ${box.oy}%` }}
      />
      {children}
    </div>
  );
}

function Note({ index }: { index: number }) {
  return (
    <svg
      className="lp-note"
      viewBox="0 0 24 32"
      style={{ "--i": index } as CSSProperties}
      aria-hidden="true"
    >
      <path d="M9 2v20.5a5.5 5.5 0 1 1-3-4.9V8l14-4v13.5a5.5 5.5 0 1 1-3-4.9V9.4L12 11.6" />
    </svg>
  );
}

function Sparkle({
  x,
  y,
  size,
  delay,
}: {
  x: number;
  y: number;
  size: number;
  delay: number;
}) {
  return (
    <svg
      className="lp-sparkle"
      viewBox="0 0 24 24"
      style={
        { ...sceneSpot(x, y, size), "--delay": `${delay}s` } as CSSProperties
      }
      aria-hidden="true"
    >
      <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12Z" />
    </svg>
  );
}

// The studio scene. With WebGL the canvas redraws the base with the lion's
// head turned (src/lionHead.ts) and the base image steps aside; the button
// over the lion lets anyone, keyboard included, poke it for a line.
function LionScene({
  head,
  drawing,
}: {
  head: Pick<
    ReturnType<typeof useLionHead>,
    "sceneRef" | "canvasRef" | "live" | "poke" | "greet"
  >;
  drawing: boolean; // the illustration, even where the lion is abroad
}) {
  const poke = (style?: CSSProperties) => (
    <button
      type="button"
      className="lp-lion-poke"
      style={style}
      aria-label={t("戳一下獅子，聽牠說句話")}
      data-cursor={t("戳一下 ✦")}
      data-track="lion/poke"
      onClick={head.poke}
      onPointerEnter={head.greet}
    />
  );
  // Abroad: a picture of the 3D desk there (scripts/worlds/shoot.mjs), in the
  // very place the desk itself will take
  if (language.path && !drawing)
    return (
      <div
        className="lp-hero-scene is-abroad"
        ref={head.sceneRef}
        style={{ aspectRatio: `${lion.width} / ${lion.height}` }}
      >
        <div className="lp-hero-abroad">
          <img
            src={worldImage(language.id, "-desk-1200")}
            srcSet={`${worldImage(language.id, "-desk-640")} 640w, ${worldImage(language.id, "-desk-1200")} 1200w`}
            sizes="(max-width: 760px) 160vw, 1062px"
            alt={t("戴眼鏡與耳機的獅子 Leonard，在程式與音樂工作桌前創作")}
            width="1200"
            height={language.id === "ru" ? 1195 : 904} // a whole snow globe
            fetchPriority="high"
          />
          {poke()}
        </div>
      </div>
    );
  return (
    <div
      className={head.live ? "lp-hero-scene is-gl" : "lp-hero-scene"}
      ref={head.sceneRef}
      style={{ aspectRatio: `${lion.width} / ${lion.height}` }}
    >
      <Picture stem="images/lion/base" widths={[768, 1536]} sizes={heroSizes}>
        <img
          className="lp-scene-base"
          src={`${base}images/lion/base.png`}
          alt={t("戴眼鏡與耳機的獅子 Leonard，在程式與音樂工作桌前創作")}
          width={lion.width}
          height={lion.height}
          fetchPriority="high"
        />
      </Picture>
      <canvas className="lp-scene-gl" ref={head.canvasRef} aria-hidden="true" />
      <div className="lp-scene-layers" aria-hidden="true">
        <span
          className="lp-fx lp-fx-lamp"
          style={sceneRect(150, 150, 560, 640)}
        />
        <span
          className="lp-fx lp-fx-screen"
          style={sceneRect(245, 200, 545, 420)}
        />
        <span className="lp-fx lp-fx-bulb" style={sceneSpot(1058, 195, 330)} />
        <SceneLayer name="plant-left" />
        <SceneLayer name="plant-right" />
        <SceneLayer name="tail" />
        <SceneLayer name="head">
          <div className="lp-notes">
            <Note index={0} />
            <Note index={1} />
            <Note index={2} />
          </div>
        </SceneLayer>
        <SceneLayer name="pupil-left" />
        <SceneLayer name="pupil-right" />
        <SceneLayer name="rays" />
        <SceneLayer name="bulb" />
        <Sparkle x={1150} y={128} size={30} delay={0} />
        <Sparkle x={982} y={252} size={22} delay={0.9} />
        <Sparkle x={1132} y={262} size={18} delay={1.7} />
      </div>
      {poke(sceneRect(605, 30, 985, 405))}
    </div>
  );
}

// Which lion this visitor likes better, kept between visits where storage works
const lionStore = "lion-view";
function useLionView() {
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(lionStore) === "flat") setFlat(true);
    } catch {
      // Private mode or blocked storage: the 3D one, as always.
    }
  }, []);
  const choose = useCallback((next: boolean) => {
    setFlat(next);
    try {
      window.localStorage.setItem(lionStore, next ? "flat" : "3d");
    } catch {
      // It lasts until the page is closed.
    }
  }, []);
  return [flat, choose] as const;
}

const lionViews = [
  { flat: false, name: "3D", label: t("3D 立體獅子"), track: "3d" },
  { flat: true, name: t("平面"), label: t("平面插畫獅子"), track: "flat" },
] as const;

// On stage: the 3D desk (src/studioModel.ts), or the drawing it was modelled
// on, where there is no 3D or the visitor picks it. Either way a tap on the
// lion makes it talk.
function HeroArt({ daypart }: { daypart: Daypart }) {
  const [flat, choose] = useLionView();
  const head = useLionHead(daypart, flat);
  const { poke, greet, tell } = head;
  const { status } = useWorld();
  const onTap = useCallback(
    (hit: Hit | null) => {
      if (hit?.say) tell(hit.say, true);
      else if (!hit || hit.part === "lion") poke();
    },
    [poke, tell],
  );
  // Somewhere new, it says hello in the local way, once
  useEffect(() => {
    if (status === "pending" || !freshlyLanded()) return;
    const timer = window.setTimeout(() => tell(place.hello, false), 1800);
    return () => window.clearTimeout(timer);
  }, [status, tell]);
  return (
    <div className="lp-hero-art">
      <span className="lp-art-note" ref={head.bubbleRef}>
        {head.quip ?? lionMotto}
        <svg className="lp-art-tail" viewBox="0 0 28 26" aria-hidden="true">
          <path d="M4 0c4 9 3 16-3 25 11-5 18-14 24-25Z" />
          <path d="M4 0c4 9 3 16-3 25 11-5 18-14 24-25" />
        </svg>
      </span>
      <Exhibit
        name="studio"
        className="lp-hero-figure"
        label={t("戳一下 3D 工作桌前的獅子，聽牠說句話")}
        onTap={onTap}
        onGreet={greet}
        data-flat={flat ? "" : undefined}
      >
        <LionScene head={head} drawing={flat} />
      </Exhibit>
      <div className="lp-art-foot">
        {status === "live" && (
          <div
            className="lp-art-views"
            role="group"
            aria-label={t("獅子的樣子")}
          >
            {lionViews.map((view) => (
              <button
                key={view.name}
                type="button"
                aria-pressed={flat === view.flat}
                aria-label={view.label}
                data-track={`lion/view/${view.track}`}
                data-track-title={`切換獅子：${source(view.label)}`}
                onClick={() => choose(view.flat)}
              >
                {view.name}
              </button>
            ))}
          </div>
        )}
        <span
          className="lp-art-caption"
          lang={status === "live" ? undefined : english}
        >
          {status !== "live" ? (
            "LEONARD'S LITTLE BIG IDEAS"
          ) : flat ? (
            t("戳一下獅子，牠會回你話")
          ) : (
            <>
              <TurnMark />
              {t(" 拖曳轉動，桌上的東西都可以點")}
            </>
          )}
        </span>
      </div>
      <span className="toolbox-sr-only" aria-live="polite">
        {head.heard}
      </span>
    </div>
  );
}

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      className={down ? "lp-arrow lp-arrow-down" : "lp-arrow"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d={down ? "M12 4v16m-6-6 6 6 6-6" : "M5 19 19 5M5 5h14v14"} />
    </svg>
  );
}

function External({
  href,
  children,
  className = "lp-text-link",
  ...rest
}: {
  href: string;
  children: ReactNode;
  className?: string;
  "data-reveal"?: string;
  "data-cursor"?: string;
  "data-magnet"?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      {...rest}
    >
      {children}
      <Arrow />
      <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
    </a>
  );
}

function SkillIcon({ kind }: { kind: "code" | "spark" | "music" | "tools" }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "code" ? (
        <>
          <rect x="4" y="8" width="40" height="32" rx="5" pathLength={1} />
          <path
            d="M4 17h40m-26 7-5 5 5 5m12-10 5 5-5 5m-7 0 2-10"
            pathLength={1}
          />
        </>
      ) : kind === "spark" ? (
        <>
          <path d="m24 5 5 13 13 6-13 5-5 14-5-14-13-5 13-6Z" pathLength={1} />
          <path d="m38 3 1 5 5 1m-39 29 4 1 1 5" pathLength={1} />
        </>
      ) : kind === "music" ? (
        <>
          <path d="M20 34V12l20-5v22M20 20l20-5" pathLength={1} />
          <ellipse cx="13" cy="36" rx="7" ry="5" pathLength={1} />
          <ellipse cx="33" cy="31" rx="7" ry="5" pathLength={1} />
        </>
      ) : (
        <>
          <path d="M6 20h36v20a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" pathLength={1} />
          <path
            d="M17 20v-6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6M6 29h36"
            pathLength={1}
          />
          <path d="M20 26v6m8-6v6" pathLength={1} />
        </>
      )}
    </svg>
  );
}

// The story told in dots: a cloud of them in the 3D world (storyCloud.ts), or
// halftone dots on a flat canvas where there is none (storyDots.ts). Without
// JavaScript or with reduced motion the CSS lays the chapters out side by
// side, each with a static halftone glyph; otherwise the stage pins while the
// dots gather into one chapter's glyph after another.
function StorySection() {
  const { status } = useWorld();
  const { sectionRef, canvasRef, glyphRef, chapter, live, goTo } = useStoryDots(
    storyGlyphs,
    status === "off",
  );
  return (
    <section
      className={live ? "lp-story is-live" : "lp-story"}
      id="story"
      aria-labelledby="story-title"
      ref={sectionRef}
      data-sky="#1c3fd6 #6a2bd0"
    >
      <div className="lp-story-stage" data-w3-pin="">
        <canvas
          className="lp-story-canvas"
          ref={canvasRef}
          aria-hidden="true"
        />
        <div className="lp-container lp-story-grid">
          <div className="lp-story-head" data-reveal="flip">
            <p className="lp-eyebrow" lang={english}>
              DOT BY DOT, STORY BY STORY
            </p>
            <h2 id="story-title">
              <Rows>
                <>
                  {t("故事，是")}
                  {gap}
                  <span>{t("一點一點")}</span>
                </>
                {t("拼起來的。")}
              </Rows>
            </h2>
          </div>
          <ol className="lp-story-chapters">
            {storyChapters.map((item, index) => (
              <li
                className={
                  index === chapter
                    ? "lp-story-chapter is-active"
                    : "lp-story-chapter"
                }
                key={item.glyph}
              >
                <span className="lp-story-mark" aria-hidden="true">
                  {item.glyph}
                </span>
                <p className="lp-story-num" lang={english}>
                  CHAPTER 0{index + 1}
                </p>
                <h3>{item.title}</h3>
                <p>
                  {item.text.map((clause) => (
                    <Fragment key={clause}>
                      <span>{clause}</span>
                      {gap}
                    </Fragment>
                  ))}
                </p>
              </li>
            ))}
          </ol>
          <Exhibit
            name="story"
            className="lp-story-glyph"
            label={t("把 3D 光點排成的字撥散")}
            hot={t("點一下，散開 ✦")}
            ref={glyphRef}
            data-glyphs={storyGlyphs.join("")}
            data-chapter={chapter}
            data-cursor={t("點一下 ✦")}
            extra={
              <p className="lp-story-hint" aria-hidden="true">
                <span className="lp-story-hint-fine">
                  {t("✦ 移動游標撥開光點，點一下會散開")}
                </span>
                {gap}
                <span className="lp-story-hint-touch">
                  {t("✦ 點一下，光點會散開")}
                </span>
              </p>
            }
          >
            <span className="lp-story-mark" key={chapter} aria-hidden="true">
              {storyChapters[chapter].glyph}
            </span>
          </Exhibit>
          <div className="lp-story-foot">
            <div
              className="lp-story-steps"
              role="group"
              aria-label={t("故事章節")}
            >
              {storyChapters.map((item, index) => (
                <button
                  type="button"
                  key={item.glyph}
                  aria-current={index === chapter ? "step" : undefined}
                  onClick={() => goTo(index)}
                >
                  <span>0{index + 1}</span>
                  <b lang="zh-Hant">{item.glyph}</b>
                  <span className="toolbox-sr-only">
                    {t("第 {0} 章：{1}", index + 1, item.title)}
                  </span>
                </button>
              ))}
            </div>
            <a href="#impact" className="lp-story-skip">
              {t("看看這些故事 ")}
              <Arrow down />
            </a>
          </div>
        </div>
        <span className="lp-story-progress" aria-hidden="true">
          <span />
        </span>
      </div>
    </section>
  );
}

// The flat stand-in for the 3D map (exhibitModels.ts): the same hexagons
// (src/data/taiwanHexes.json) as one path of round dots
const taiwanPath = taiwanHexes
  .map(([x, y]) => `M${x} ${(-y).toFixed(1)}h0`)
  .join("");
function TaiwanDots() {
  return (
    <svg className="lp-taiwan-dots" viewBox="-17 -18 28 36" aria-hidden="true">
      <path d={taiwanPath} />
    </svg>
  );
}

const badge =
  "https://images.credly.com/size/340x340/images/0e284c3f-5164-4b21-8660-0d84737941bc/image.png";

// The AWS badge as a coin: the same picture stacked eight times gives it an
// edge, and it turns under the pointer (or by itself as the page scrolls).
function CertBadge() {
  return (
    <div className="lp-badge" data-tilt="">
      <div className="lp-badge-coin">
        {[-7, -5, -3, -1, 1, 3, 5].map((z) => (
          <img
            key={z}
            src={badge}
            alt=""
            width="200"
            height="200"
            loading="lazy"
            style={{ "--z": `${z}px` } as CSSProperties}
          />
        ))}
        <img
          src={badge}
          alt={t("AWS Certified Solutions Architect Associate 認證徽章")}
          width="200"
          height="200"
          loading="lazy"
          style={{ "--z": "7px" } as CSSProperties}
        />
      </div>
    </div>
  );
}

// The street as a still picture (scripts/street/still.mjs): until the 3D
// version is ready, and instead of it where there is no WebGL.
function StreetStill() {
  const file = (width: number) => `${base}images/tool-street-${width}.webp`;
  return (
    <a
      className="lp-street"
      href={`${pageBase}tools/`}
      aria-label={t("前往工具小舖")}
      data-cursor={t("逛逛 ↗")}
    >
      <img
        src={file(1920)}
        srcSet={`${file(960)} 960w, ${file(1920)} 1920w`}
        sizes="(max-width: 1520px) 100vw, 1520px"
        alt={t(
          "傍晚的工具街：橘貓導演舉著攝影機、海狸工程師敲筆電、鸚鵡老師指著白板、浣熊嚮導攤開地圖，四間店並排亮著燈",
        )}
        width="1920"
        height="719"
        loading="lazy"
        decoding="async"
      />
    </a>
  );
}

// From left to right, as the shops stand on the 3D street (streetModel.ts)
const toolShops = [
  { category: "video", owner: t("貓導演的片場"), name: t("影片與動畫") },
  { category: "code", owner: t("海狸工程師的工坊"), name: t("程式與 AI") },
  { category: "slides", owner: t("鸚鵡老師的教室"), name: t("簡報與表達") },
  { category: "map", owner: t("浣熊嚮導的小屋"), name: t("地圖與資料") },
];
function ToolStreet() {
  const streetRef = useRef<HTMLDivElement>(null);
  // The one whose sign the visitor points at gets to work
  const call = (index: number) =>
    streetRef.current?.dispatchEvent(
      new CustomEvent("w3call", { detail: index }),
    );
  return (
    <div className="lp-toolbox-scene">
      <Exhibit
        name="street"
        className="lp-toolbox-street"
        label={t("點一下 3D 工具街，看動物店長上工")}
        hot={t("看牠上工 ✦")}
        ref={streetRef}
        extra={
          <p className="lp-toolbox-hint" aria-hidden="true">
            {t("← 左右滑動，逛四間店 →")}
          </p>
        }
      >
        <StreetStill />
      </Exhibit>
      <ul className="lp-tool-signs">
        {toolShops.map(({ category, owner, name }, index) => (
          <li key={category}>
            <a
              href={`${pageBase}tools/?category=${category}#collection`}
              onPointerEnter={() => call(index)}
              onFocus={() => call(index)}
            >
              <small>{owner}</small>
              <span>
                {name}
                {"\u2060" /* the arrow stays with the last word */}
                <Arrow />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor" />
      {on ? (
        <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
      ) : (
        <path d="m16 9 6 6m0-6-6 6" />
      )}
    </svg>
  );
}

// Full Stack mini game (see stackGame.ts): the canvas draws the tower; the
// score, sound switch, start and game-over cards are HTML around it.
// The way into LAI CITY (/city/). Only its picture is on this page; the game
// itself is downloaded there, once somebody presses play.
function CitySection() {
  const file = (width: number) => `${base}images/city/poster-${width}.webp`;
  return (
    <section
      className="lp-section lp-city"
      id="city"
      aria-labelledby="city-entry"
      data-sky="#b0327a #5b2bd0"
    >
      <div className="lp-container">
        <div className="lp-city-card" data-reveal="scale">
          <img
            src={file(1600)}
            srcSet={`${file(800)} 800w, ${file(1600)} 1600w`}
            sizes="(max-width: 900px) 100vw, 780px"
            alt={t("夕陽下的海邊城市，獅子開著藍色敞篷車，前面是摩天輪與高樓")}
            width="1600"
            height="900"
            loading="lazy"
            decoding="async"
          />
          <div className="lp-city-copy">
            <p className="lp-eyebrow" lang={english}>
              LAI CITY · OPEN WORLD
            </p>
            <h2 id="city-entry">{withNames(t("賴泰元的開放世界"))}</h2>
            <p>
              {t(
                "跟著獅子走進一座海邊城市。開車、滑翔、上台唱歌，過完每一關，就認識我做過的每一件事。",
              )}
            </p>
            <a
              className="lp-button lp-button-white"
              href={`${pageBase}city/`}
              data-magnet=""
              data-track="city/open"
            >
              {t("進入 LAI CITY")} <Arrow />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function StackGameSection() {
  const game = useStackGame(stackLayers);
  const rank =
    stackRanks.find((item) => game.score >= item.min) ??
    stackRanks[stackRanks.length - 1];
  useEffect(() => {
    if (game.status === "playing") track("game/start", "開始玩疊疊樂");
    if (game.status === "over")
      track(`game/rank/${rank.min}`, `疊疊樂：${source(rank.title)}`);
  }, [game.status, rank]);
  const startFromButton = () => {
    game.press();
    game.stageRef.current?.focus({ preventScroll: true });
  };
  return (
    <section
      className="lp-section lp-game"
      id="play"
      aria-labelledby="game-title"
      data-sky="#a8264a #5b2bd0"
    >
      <div className="lp-container lp-game-grid">
        <div className="lp-game-copy">
          <div data-reveal="flip">
            <p className="lp-eyebrow" lang={english}>
              MINI GAME · FULL STACK
            </p>
            <h2 id="game-title">
              <Rows>
                {t("休息一下，")}
                <>
                  {t("來疊一座 ")}
                  <span className="lp-underline">{t("Full Stack。")}</span>
                </>
              </Rows>
            </h2>
          </div>
          <p data-reveal="">
            {t(
              "從資料庫一路疊到故事，每一層都是我實際用過的技術、做過的事。看準時機放下方塊，對得越準，疊得越高。",
            )}
          </p>
          <div className="lp-game-legend" data-reveal="">
            <p>{withEnglish(t("由下而上 · BOTTOM TO TOP"), "BOTTOM TO TOP")}</p>
            <ol aria-label={t("疊疊樂的每一層，由下而上")}>
              {stackLayers.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
          <p className="lp-game-keys" id="game-keys" data-reveal="">
            {t(
              "點一下畫面或按空白鍵放下方塊。完美對齊會奏出音階，連續完美還會讓方塊慢慢長回來。",
            )}
          </p>
        </div>
        <div
          className="lp-game-stage"
          ref={game.stageRef}
          data-status={game.status}
          tabIndex={0}
          role="group"
          aria-label={t("Full Stack 疊疊樂")}
          aria-describedby="game-keys"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            if ((event.target as Element).closest("button, a")) return;
            game.press();
          }}
          onKeyDown={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            if ((event.target as Element).closest("button, a")) return;
            event.preventDefault();
            game.press();
          }}
        >
          <canvas
            className="lp-game-canvas"
            ref={game.canvasRef}
            aria-hidden="true"
          />
          <div className="lp-game-hud">
            <p className="lp-game-score">
              <b>{game.score}</b>
              {t("層")}
            </p>
            <div className="lp-game-tools">
              <p>
                {t("最高 ")}
                <b>{game.best}</b>
              </p>
              <button
                type="button"
                className="lp-game-sound"
                aria-pressed={game.sound}
                aria-label={t("音效")}
                onClick={game.toggleSound}
              >
                <SoundIcon on={game.sound} />
              </button>
            </div>
          </div>
          <img
            className="lp-game-lion"
            ref={game.lionRef}
            src={`${base}images/lion/head.webp`}
            alt=""
            width="303"
            height="380"
            loading="lazy"
            decoding="async"
          />
          {game.status !== "playing" && (
            <div className="lp-game-card" key={game.status}>
              {game.status === "over" ? (
                <>
                  <p className="lp-game-kicker">GAME OVER</p>
                  <p className="lp-game-result">
                    <b>{game.score}</b>
                    {t("層 · {0}", rank.title)}
                  </p>
                  <p>{rank.line}</p>
                  <button
                    type="button"
                    className="lp-button lp-button-small"
                    onClick={startFromButton}
                  >
                    {t("再疊一次 ")}
                    <span aria-hidden="true">↻</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="lp-game-kicker">{t("FULL STACK 疊疊樂")}</p>
                  <p>{t("看準時機放下方塊，對齊上一層。")}</p>
                  <button
                    type="button"
                    className="lp-button lp-button-small"
                    onClick={startFromButton}
                    disabled={!game.ready}
                  >
                    {t("開始疊 ")}
                    <PlayMark />
                  </button>
                  <p className="lp-game-nojs">
                    {t("需要開啟 JavaScript 才能遊玩。")}
                  </p>
                </>
              )}
            </div>
          )}
          <p className="toolbox-sr-only" aria-live="polite">
            {game.status === "over"
              ? t("遊戲結束，疊到第 {0} 層：{1}。", game.score, rank.title)
              : game.status === "playing"
                ? t("遊戲開始。")
                : ""}
          </p>
        </div>
      </div>
    </section>
  );
}

function InterestGroup({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="lp-marquee-group" aria-hidden={hidden || undefined}>
      {interests.map(([item, icon]) => (
        <li key={item}>
          <SkillIcon kind={icon} />
          {item}
          <b aria-hidden="true">✦</b>
        </li>
      ))}
    </ul>
  );
}

// Knows how far the page is; on its own, so that scrolling past a section
// draws the header again and not the page
function SiteHeader() {
  const scrolled = useScrolled(24);
  const activeSection = useScrollSpy(navSections);
  return (
    <header className={scrolled ? "lp-header is-scrolled" : "lp-header"}>
      <div className="lp-container lp-header-inner">
        <a className="lp-brand" href={pageBase}>
          <span className="lp-monogram" aria-hidden="true">
            <BrandLogo />
          </span>
          <span>
            LEONARD LAI<small>{withNames(t("賴泰元的創作基地"))}</small>
          </span>
          <span className="toolbox-sr-only">{t("首頁")}</span>
        </a>
        <nav aria-label={t("主要導覽")}>
          <a
            href="#work"
            aria-current={activeSection === "work" ? "location" : undefined}
          >
            {t("作品")}
          </a>
          <a
            href="#about"
            aria-current={activeSection === "about" ? "location" : undefined}
          >
            {t("關於我")}
          </a>
          <a
            href="#music"
            aria-current={activeSection === "music" ? "location" : undefined}
          >
            {t("音樂")}
          </a>
          <a className="lp-nav-tools" href={`${pageBase}tools/`}>
            {t("工具小舖 ")}
            <Arrow />
          </a>
          <a
            className="lp-nav-card"
            href={`${pageBase}card/`}
            data-track="card/open-header"
            data-track-title="頁首：交換名片"
          >
            <CardIcon />
            <span>{t("交換名片")}</span>
          </a>
        </nav>
        <LanguageMenu page="" />
      </div>
    </header>
  );
}

export default function Home() {
  const [showPlayer, setShowPlayer] = useState(false);
  const heroRef = useHeroParallax<HTMLElement>();
  const cursorRef = useRef<HTMLDivElement>(null);
  const daypart = useDaypart();
  useScrollProgress(heroRef);
  useReveal(null);
  useTilt(6);
  useMagnetic();
  useCursorBadge(cursorRef);
  return (
    <div className="portfolio-page is-home" id="top">
      <div className="lp-cursor" ref={cursorRef} aria-hidden="true" />
      <a className="toolbox-skip" href="#main">
        {t("跳至主要內容")}
      </a>
      <MotionToggle />
      <SiteHeader />

      <Universe>
        <main id="main">
          <section
            className="lp-hero"
            aria-labelledby="hero-title"
            ref={heroRef}
            data-daypart={daypart}
            data-sky={heroSkies[daypart]}
          >
            <div className="lp-hero-stage">
              <div className="lp-container lp-hero-grid">
                {/* The words come in two parts: on phones the lion stands
                    between them, on the first screen */}
                <div className="lp-hero-copy">
                  <p className="lp-eyebrow lp-hero-eyebrow" lang={english}>
                    <span /> SOFTWARE × AI × MUSIC
                  </p>
                  <h1 id="hero-title" lang={langOf(t("賴泰元"))}>
                    {t("賴泰元")}
                    <span lang="en">Leonard Lai</span>
                  </h1>
                  <p className="lp-hero-statement">
                    <span className="lp-line">
                      <span>{t("聽故事、寫故事，")}</span>
                    </span>
                    <span className="lp-line">
                      <span>{t("一起創造故事。")}</span>
                    </span>
                  </p>
                </div>
                <HeroArt daypart={daypart} />
                <div className="lp-hero-copy lp-hero-more">
                  <p className="lp-hero-intro">
                    {withNames(
                      t(
                        "我是賴泰元 Leonard，在 eGroupAI 陪企業把 AI 用進日常流程；也寫程式、寫歌，把聽見的需要，變成能一起完成的作品。",
                      ),
                    )}
                  </p>
                  <p className="lp-hero-role">
                    <span>
                      <strong lang={english}>{businessCard.title}</strong>
                    </span>
                    <span>
                      {businessCard.company} {withNames(businessCard.companyZh)}
                    </span>
                  </p>
                  <div className="lp-actions">
                    <a href="#work" className="lp-button" data-magnet="">
                      {t("飛進我的作品 ")}
                      <Arrow down />
                    </a>
                    <a
                      href={`${pageBase}card/`}
                      className="lp-button lp-button-ghost"
                      data-track="card/open-hero"
                      data-track-title="主視覺：交換名片"
                    >
                      <CardIcon />
                      {t("交換名片")}
                    </a>
                  </div>
                  <Whereabouts />
                </div>
              </div>
            </div>
            <div className="lp-interest-strip" aria-label={t("創作領域")}>
              <div className="lp-marquee">
                <div className="lp-marquee-track">
                  {[0, 1, 2, 3, 4, 5].map((copy) => (
                    <InterestGroup key={copy} hidden={copy > 0} />
                  ))}
                </div>
              </div>
            </div>
          </section>

          <Gallery />

          <StorySection />

          <section
            className="lp-section lp-work"
            id="impact"
            aria-labelledby="impact-title"
            data-sky="#a8264a #0a47d8"
          >
            <div className="lp-container">
              <div className="lp-section-heading">
                <div data-reveal="flip">
                  <p className="lp-eyebrow" lang={english}>
                    REAL-WORLD IMPACT
                  </p>
                  <h2 id="impact-title">
                    {t("做出來，")}
                    {gap}
                    <span className="lp-underline">{t("也被看見。")}</span>
                  </h2>
                </div>
                <p data-reveal="">
                  {t("從家庭財務到醫療現場，")}
                  {gap}
                  <br />
                  {t("把技術放進真實的問題裡。")}
                </p>
              </div>
              <article className="lp-featured-project">
                <Exhibit
                  name="award"
                  className="lp-project-art"
                  label={t("點一下好理家在的 3D 視窗，獎章會轉一圈")}
                  extra={
                    <p className="lp-award-ribbon">
                      <span>2025 IT Matters</span>
                      {t(" AI Selected 社會影響力獎")}
                    </p>
                  }
                >
                  <div className="lp-browser-card" aria-hidden="true">
                    <div className="lp-browser-bar">
                      <i />
                      <i />
                      <i />
                      <span>familyfinhealth.com</span>
                    </div>
                    <div className="lp-family-mark">
                      {/* Official logo from familyfinhealth.com, unmodified
                        (see docs/content-sources.md) */}
                      <img
                        className="lp-family-logo"
                        src={`${base}images/familyfinhealth-logo.svg`}
                        alt={t("好理家在")}
                        width="1118"
                        height="540"
                        loading="lazy"
                        decoding="async"
                      />
                      <span>{t("財務健檢網")}</span>
                    </div>
                    <div className="lp-mini-chips">
                      <span>{t("認識財務現況")}</span>
                      {gap}
                      <span>{t("找到下一步")}</span>
                    </div>
                  </div>
                </Exhibit>
                <div className="lp-project-copy uv-slab" data-reveal="scale">
                  <p className="lp-eyebrow">{t("AI 應用 ／ 系統開發與營運")}</p>
                  <h3>
                    {t("好理家在")}
                    {gap}
                    <span>{t("財務健檢網")}</span>
                  </h3>
                  <p>
                    {t(
                      "讓家庭更容易了解自己的財務狀況，並找到合適的協助。以 AI 協作推進系統開發與營運，將專業服務轉化成能實際使用的線上產品。",
                    )}
                  </p>
                  <p className="lp-project-credit">
                    {t(
                      "專案獲 2025 IT Matters「AI Selected 社會影響力獎」。輔大資管系報導記錄了我在系統開發及營運上的投入。",
                    )}
                  </p>
                  <div className="lp-tags">
                    <span>{t("產品落地")}</span>
                    {gap}
                    <span>{t("AI 協作開發")}</span>
                    {gap}
                    <span>{t("社會影響力")}</span>
                  </div>
                  <div className="lp-project-links">
                    <External
                      href={links.family}
                      className="lp-button lp-button-small"
                    >
                      {t("前往好理家在")}
                    </External>
                    <External href={links.university}>
                      {t("閱讀系友報導")}
                    </External>
                  </div>
                </div>
              </article>

              <article className="lp-medical-project">
                <div className="lp-medical-copy uv-slab" data-reveal="scale">
                  <p className="lp-eyebrow">{t("AI 應用 ／ 專業技術指導")}</p>
                  <h3>{t("讓 AI 走進有溫度的醫療現場")}</h3>
                  <p>
                    {t(
                      "協助台大癌醫乳房外科團隊探索 AI 智慧機器人應用，提供專業技術指導。團隊榮獲台灣專科護理師學會「AI 賦能健康進行式」銅獎。",
                    )}
                  </p>
                  <p className="lp-source-note">
                    <Dotted>
                      {t("2026.04.23 台大癌醫官方消息 · 團隊獲獎紀錄")}
                    </Dotted>
                  </p>
                  <External
                    href={links.hospital}
                    className="lp-button lp-button-small"
                  >
                    {t("閱讀醫院報導")}
                  </External>
                </div>
                <Exhibit
                  name="robot"
                  className="lp-medical-symbol"
                  label={t("跟 3D 醫療機器人打招呼")}
                  hot={t("打招呼 ♥")}
                >
                  <svg
                    viewBox="0 0 100 100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    aria-hidden="true"
                  >
                    <rect x="20" y="27" width="60" height="52" rx="14" />
                    <path d="M50 13v14m-6-14h12M10 46v15m80-15v15m-52 5c6 5 18 5 24 0" />
                    <circle cx="37" cy="47" r="4" fill="currentColor" />
                    <circle cx="63" cy="47" r="4" fill="currentColor" />
                  </svg>
                </Exhibit>
              </article>
            </div>
          </section>

          <section
            className="lp-section lp-about"
            id="about"
            aria-labelledby="about-title"
            data-sky="#0a5bff #0a7f7a"
          >
            <div className="lp-container">
              <div className="lp-about-grid">
                <figure className="lp-portrait" data-reveal="tilt">
                  <div className="lp-portrait-scene" data-tilt="">
                    {/* One photo in two pieces (docs/content-sources.md): the
                      wall of the ceremony and, a step in front of it, him */}
                    <div className="lp-portrait-back">
                      <Picture
                        stem="images/leonard-it-matters-2025-wall"
                        widths={[800, 1600]}
                        sizes={portraitSizes}
                      >
                        <img
                          src={`${base}images/leonard-it-matters-2025-wall-1600.webp`}
                          alt=""
                          width="1600"
                          height="1121"
                          loading="lazy"
                          decoding="async"
                        />
                      </Picture>
                    </div>
                    <img
                      className="lp-portrait-figure"
                      src={`${base}images/leonard-it-matters-2025-figure.webp`}
                      alt={t(
                        "Leonard Lai 賴泰元於 2025 IT Matters Awards 頒獎典禮現場",
                      )}
                      width="560"
                      height="1252"
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="lp-portrait-frame" aria-hidden="true" />
                    <figcaption>
                      <span lang={english}>HELLO, I'M LEONARD.</span>
                      <span>IT Matters Awards · 2025</span>
                    </figcaption>
                  </div>
                </figure>
                <div className="lp-about-copy">
                  <p className="lp-eyebrow" data-reveal="" lang={english}>
                    ABOUT ME
                  </p>
                  <h2 id="about-title" data-reveal="flip">
                    <Rows>
                      {t("先聽懂一個人，")}
                      {t("再一起寫下一段。")}
                    </Rows>
                  </h2>
                  <p data-reveal="">
                    {withNames(
                      t(
                        "我是賴泰元，英文名字是 Leonard Lai。我喜歡聽故事、寫故事、創造故事。每個人的經歷、每個團隊正在面對的問題，都有值得被理解的脈絡；對我來說，好的作品從願意傾聽開始。",
                      ),
                    )}
                  </p>
                  <p data-reveal="">
                    {t(
                      "我以 Java 後端開發為基礎，投入雲端架構與 AI 應用，也以 LeonardLai 的名字發表音樂。聽懂需要之後，用程式把想法做出來，用文字與旋律留下感受，和不同的人一起創造接下來的故事。",
                    )}
                  </p>
                  <p className="lp-alumni" data-reveal="">
                    <Dotted>{t("輔仁大學資訊管理學系 · 第 32 屆系友")}</Dotted>
                  </p>
                  <div className="lp-actions" data-reveal="">
                    <External
                      href={links.linkedin}
                      className="lp-button lp-button-small"
                    >
                      {t("在 LinkedIn 認識我")}
                    </External>
                    <External href={links.github}>GitHub</External>
                  </div>
                </div>
              </div>
              <div className="lp-current-work uv-slab" data-reveal="scale">
                <div>
                  <p className="lp-eyebrow" lang={english}>
                    CURRENT WORK
                  </p>
                  <h3>
                    <Dotted>{t("目前工作 · eGroupAI")}</Dotted>
                  </h3>
                </div>
                <p>
                  {t(
                    "公司以 AI Sandbox 企業地端 AI 平台為核心，協助企業整理知識、運用專業經驗並推進工作流程，同時讓資料與權限掌握在企業手中。",
                  )}
                </p>
                <External href={links.company}>
                  {t("了解目前工作的業務")}
                </External>
              </div>
              <div className="lp-skills" aria-label={t("能力與專長")}>
                <div>
                  <Exhibit
                    name="code"
                    label={t("點一下 3D 程式視窗，看它敲出程式碼")}
                  >
                    <SkillIcon kind="code" />
                  </Exhibit>
                  <h3>{t("從後端到雲端")}</h3>
                  <p>
                    {t(
                      "Java、Spring Boot、RESTful API 與資料庫設計，建立產品背後的系統基礎。",
                    )}
                  </p>
                  <span lang={english}>SOFTWARE ENGINEERING</span>
                </div>
                <div>
                  <Exhibit name="spark" label={t("點一下 3D 的 AI 核心星")}>
                    <SkillIcon kind="spark" />
                  </Exhibit>
                  <h3>{t("把 AI 放進流程")}</h3>
                  <p>
                    {t(
                      "從協作開發、實際應用到 LLM 模型送測，讓 AI 的能力與使用情境一起被檢視。",
                    )}
                  </p>
                  <span lang={english}>APPLIED AI</span>
                </div>
                <div>
                  <Exhibit name="note" label={t("點一下 3D 音符，聽一段旋律")}>
                    <SkillIcon kind="music" />
                  </Exhibit>
                  <h3>{t("為日常留下聲音")}</h3>
                  <p>
                    {t(
                      "以 LeonardLai 發表音樂，從旋律到節奏，記錄生活裡想說的故事。",
                    )}
                  </p>
                  <span lang={english}>MUSIC & CREATION</span>
                </div>
              </div>
              <div className="lp-values-grid">
                <section
                  className="lp-values"
                  aria-labelledby="values-title"
                  data-reveal=""
                >
                  <p className="lp-eyebrow" lang={english}>
                    ROOTED IN TAIWAN
                  </p>
                  <h3 id="values-title">
                    <Rows>
                      {t("立足台灣，")}
                      {t("讓每個故事都有自己的聲音。")}
                    </Rows>
                  </h3>
                  <p>
                    {t(
                      "我珍惜台灣的自由民主、多元與人情味，也重視每個人表達、選擇與被理解的空間。願意聽見不同的聲音，是我理解人、也理解問題的起點。",
                    )}
                  </p>
                  <p>
                    {t(
                      "做科技，也要懂這片土地的語言、文化與生活情境。從繁體中文、在地需求到資料自主，讓技術貼近人，讓信任慢慢累積。",
                    )}
                  </p>
                  <ul className="lp-value-words" aria-label={t("我重視的價值")}>
                    <li>{t("自由民主")}</li>
                    <li>{t("尊重多元")}</li>
                    <li>{t("以人為本")}</li>
                    <li>{t("在地信任")}</li>
                  </ul>
                </section>
                <Exhibit
                  name="taiwan"
                  className="lp-taiwan"
                  label={t("點一下 3D 台灣地圖，讓聲音傳開")}
                  hot={t("點一下，聲音傳開 ✦")}
                >
                  <TaiwanDots />
                </Exhibit>
                <article
                  className="lp-evaluation uv-slab"
                  aria-labelledby="evaluation-title"
                  data-reveal="scale"
                >
                  <p className="lp-eyebrow">
                    <span>
                      {withEnglish(
                        t("TRUSTWORTHY AI\u00a0· 實務經驗"),
                        "TRUSTWORTHY AI",
                      )}
                    </span>
                  </p>
                  <h3 id="evaluation-title">
                    <Rows>
                      {t("AIEC 大型語言模型")}
                      {t("送測經驗")}
                    </Rows>
                  </h3>
                  <p>
                    {t(
                      "參與 AIEC（AI 產品與系統評測中心）LLM 模型送測，工作涵蓋送測準備與流程協調、模型調校與測試、結果分析、報告整理與檢視。",
                    )}
                  </p>
                  <p>
                    {t(
                      "除了模型能做什麼，我也關心回答是否可信、如何面對使用風險，以及能否理解台灣的語言與生活脈絡。",
                    )}
                  </p>
                  <ol
                    className="lp-evaluation-flow"
                    aria-label={t("送測參與範圍")}
                  >
                    <li>{t("準備與協調")}</li>
                    <li>{t("調校與測試")}</li>
                    <li>{t("分析與檢視")}</li>
                  </ol>
                  <External href={links.aiec}>{t("了解 AIEC 評測")}</External>
                </article>
              </div>
            </div>
          </section>

          <BrandStorySection />

          <section
            className="lp-section lp-journey"
            aria-labelledby="journey-title"
            data-sky="#5b2bd0 #0a47d8"
          >
            <div className="lp-container lp-journey-grid">
              <div>
                <div data-reveal="flip">
                  <p className="lp-eyebrow" lang={english}>
                    MILESTONES & CREDENTIAL
                  </p>
                  <h2 id="journey-title">
                    <Rows>
                      {t("沿路累積的")}
                      <span className="lp-underline">{t("實作與經歷。")}</span>
                    </Rows>
                  </h2>
                </div>
                <ol className="lp-timeline">
                  <li data-reveal="">
                    <time dateTime="2026-04">2026.04</time>
                    <div>
                      <h3>{t("醫療 AI 專業技術指導")}</h3>
                      <p>
                        {t(
                          "台大癌醫官方報導記錄技術指導貢獻；乳房外科團隊獲「AI 賦能健康進行式」銅獎。",
                        )}
                      </p>
                    </div>
                  </li>
                  <li data-reveal="">
                    <time dateTime="2025-12">2025.12</time>
                    <div>
                      <h3>
                        <Dotted>{t("好理家在 · 社會影響力獎")}</Dotted>
                      </h3>
                      <p>
                        {t(
                          "投入系統開發與營運，專案獲 IT Matters AI Selected 社會影響力獎，並獲輔大資管系報導。",
                        )}
                      </p>
                    </div>
                  </li>
                  <li data-reveal="">
                    <time dateTime="2024-04">2024.04</time>
                    <div>
                      <h3>{t("取得 AWS 雲端架構認證")}</h3>
                      <p>
                        {t(
                          "通過 AWS Certified Solutions Architect – Associate 認證。",
                        )}
                      </p>
                    </div>
                  </li>
                  <li data-reveal="">
                    <time dateTime="2024">{t("2024 起")}</time>
                    <div>
                      <h3>{t("以 LeonardLai 發表音樂")}</h3>
                      <p>
                        {withNames(
                          t("參與〈歡迎光臨，小孩〉，持續發表個人與合作作品。"),
                        )}
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
              <aside
                className="lp-certificate uv-slab"
                aria-labelledby="certificate-title"
                data-reveal="scale"
              >
                <span className="lp-cert-label" lang={english}>
                  CLOUD ARCHITECTURE
                </span>
                <CertBadge />
                <h3 id="certificate-title" lang={english}>
                  AWS Certified
                  <br />
                  Solutions Architect<span>Associate</span>
                </h3>
                <p>{t("雲端架構、安全性、韌性與可擴充性。")}</p>
                <dl>
                  <div>
                    <dt>{t("持證人")}</dt>
                    <dd>Leonard Lai</dd>
                  </div>
                  <div>
                    <dt>{t("核發日期")}</dt>
                    <dd>
                      <time dateTime="2024-04-15">2024.04.15</time>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("有效期限")}</dt>
                    <dd>
                      <time dateTime="2027-04-15">2027.04.15</time>
                    </dd>
                  </div>
                </dl>
                <External
                  href={links.credly}
                  className="lp-button lp-button-small"
                >
                  {t("在 Credly 驗證證照")}
                </External>
              </aside>
            </div>
          </section>

          <StackGameSection />
          <CitySection />

          <section
            className="lp-section lp-music"
            id="music"
            aria-labelledby="music-title"
            data-sky="#7a1fd0 #c2246a"
          >
            <div className="lp-container">
              <div className="lp-section-heading">
                <div data-reveal="flip">
                  <p className="lp-eyebrow" lang={english}>
                    ON A DIFFERENT FREQUENCY
                  </p>
                  <h2 id="music-title">
                    <Rows>
                      {t("程式之外，")}
                      <>
                        {t("還有我的")}
                        <span>{t("播放清單。")}</span>
                      </>
                    </Rows>
                  </h2>
                </div>
                <p data-reveal="">
                  {t("另一種創作語言，")}
                  {gap}
                  <br />
                  {t("在音樂平台上搜尋 LeonardLai。")}
                </p>
              </div>
              <div className="lp-records">
                {tracks.map((track) => (
                  <article className="lp-record" key={track.id}>
                    <a
                      className="lp-record-cover"
                      href={`https://open.spotify.com/track/${track.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t(
                        "在 Spotify 聆聽 {0}（另開分頁）",
                        track.title,
                      )}
                      data-cursor="▶ PLAY"
                    >
                      <span className="lp-record-box">
                        <span className="lp-record-spine" aria-hidden="true" />
                        <span className="lp-vinyl" aria-hidden="true">
                          <span />
                        </span>
                        <span className="lp-record-sleeve">
                          <img
                            src={track.image}
                            alt={t("{0} 單曲封面", track.title)}
                            width="300"
                            height="300"
                            loading="lazy"
                          />
                        </span>
                        <span className="lp-play">
                          <PlayMark />
                        </span>
                      </span>
                    </a>
                    <div className="lp-record-meta">
                      <time>{track.year}</time>
                      <span>{track.duration}</span>
                    </div>
                    <h3 lang={langOf(track.title)}>{track.title}</h3>
                    <p>{track.artist}</p>
                  </article>
                ))}
              </div>
              <Exhibit
                name="bars"
                className="lp-bars"
                label={t("點一下 3D 等化器，敲出一圈聲波")}
                hot={t("敲一下 ♪")}
              />
              <a
                className="lp-mile-teaser"
                href={`${pageBase}last-mile/`}
                data-reveal=""
              >
                <span className="lp-mile-score" aria-hidden="true">
                  {mileStops.map((stop) => (
                    <MileGlyph key={stop.who} songs={stop.songs} />
                  ))}
                </span>
                <span className="lp-mile-copy">
                  <small>
                    <Dotted>
                      {t("我的人生最後一哩路 · {0}", mileSubtitle)}
                    </Dotted>
                  </small>
                  <strong>{t("把身邊遇到的人、事、物，都寫成歌。")}</strong>
                  <span>
                    {t(
                      "已完成 {0} 首，還有 {1} 個休止符在路上。",
                      mileSongs,
                      mileRests,
                    )}
                  </span>
                </span>
                {gap}
                <span className="lp-mile-go">
                  {t("走這一哩路 ")}
                  <Arrow />
                </span>
              </a>
              <div className="lp-music-links" data-reveal="">
                <span>{t("選一個喜歡的平台")}</span>
                <External href={links.spotify}>Spotify</External>
                <External href={links.apple}>Apple Music</External>
                <External href={links.youtubeMusic}>YouTube Music</External>
                <External href={links.amazon}>Amazon Music</External>
              </div>
              <div className="lp-channel-link" data-reveal="">
                <span>{t("更多影音與創作紀錄")}</span>
                <External href={links.youtube}>
                  <span>{withNames(t("賴泰元的 YouTube 頻道"))}</span>
                </External>
              </div>
              <div className="lp-player-area" data-reveal="">
                {showPlayer ? (
                  <div className="lp-player-frame">
                    <iframe
                      title={t("LeonardLai 的 Spotify 音樂播放器")}
                      src="https://open.spotify.com/embed/artist/4Spm3n5CXCuQGDG1Gg76QG?utm_source=generator&theme=0"
                      width="100%"
                      height="352"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                    />
                    <p>
                      {t("播放器無法顯示時，可直接前往 ")}
                      <External href={links.spotify}>
                        {t("Spotify 聆聽")}
                      </External>
                      {t("。")}
                    </p>
                  </div>
                ) : (
                  <button
                    className="lp-button lp-button-small"
                    data-track="music/player"
                    data-track-title="開啟 Spotify 播放器"
                    onClick={() => setShowPlayer(true)}
                    aria-expanded="false"
                  >
                    {t("在這裡開啟 Spotify 播放器 ")}
                    <PlayMark />
                  </button>
                )}
              </div>
            </div>
          </section>

          <section
            className="lp-section lp-toolbox"
            aria-labelledby="tools-title"
            data-sky="#b0561a #5b2bd0"
          >
            <div className="lp-container lp-section-heading">
              <div data-reveal="flip">
                <p className="lp-eyebrow" lang={english}>
                  LEONARD'S TOOLBOX
                </p>
                <h2 id="tools-title">
                  {t("好工具，")}
                  {gap}
                  <span className="lp-underline">{t("一起玩！")}</span>
                </h2>
              </div>
              <div className="lp-toolbox-copy" data-reveal="">
                <p>
                  {t("做影片、玩簡報、探索程式碼與地圖。")}
                  {gap}
                  <br />
                  {t("把用過的好工具，放進你的創作口袋。")}
                </p>
                <a
                  className="lp-button"
                  href={`${pageBase}tools/`}
                  data-magnet=""
                >
                  {t("逛逛工具小舖 ")}
                  <Arrow />
                </a>
              </div>
            </div>
            <ToolStreet />
          </section>

          <section
            className="lp-section lp-press"
            aria-labelledby="press-title"
            data-sky="#0a3fc0 #0a7f9a"
          >
            <div className="lp-container">
              <div className="lp-section-heading">
                <div data-reveal="flip">
                  <p className="lp-eyebrow" lang={english}>
                    IN THE NEWS
                  </p>
                  <h2 id="press-title">{t("作品背後的紀錄")}</h2>
                </div>
              </div>
              <div className="lp-press-list">
                <External
                  href={links.university}
                  className="lp-press-row"
                  data-reveal=""
                  data-cursor="READ ↗"
                >
                  <span>{t("輔仁大學資管系")}</span>
                  {gap}
                  <strong>
                    {t("系友投入好理家在開發，團隊獲 AI 社會影響力獎")}
                  </strong>
                  <time dateTime="2025-12-10">2025.12</time>
                </External>
                <External
                  href={links.award}
                  className="lp-press-row"
                  data-reveal=""
                  data-cursor="READ ↗"
                >
                  <span>{withNames(t("好理家在・馴錢師"))}</span>
                  {gap}
                  <strong>{t("2025 IT Matters Awards 獲獎消息")}</strong>
                  <time dateTime="2025-12-09">2025.12</time>
                </External>
                <External
                  href={links.hospital}
                  className="lp-press-row"
                  data-reveal=""
                  data-cursor="READ ↗"
                >
                  <span>{t("台大癌醫中心分院")}</span>
                  {gap}
                  <strong>
                    {t("乳房外科團隊獲「AI 賦能健康進行式」銅獎")}
                  </strong>
                  <time dateTime="2026-04-23">2026.04</time>
                </External>
              </div>
              <p className="lp-press-footnote" data-reveal="">
                {t("也可閱讀輔大資管系的 ")}
                <span>
                  <External href={links.facebook}>
                    {t("Facebook 報導")}
                  </External>
                  {t("。")}
                </span>
              </p>
            </div>
          </section>

          <IslandsSection />

          <PostcardsSection />

          <FaqSection />

          <section
            className="lp-contact"
            id="contact"
            aria-labelledby="contact-title"
            data-sky="#0a47d8 #b0701a"
          >
            <div className="lp-container lp-contact-grid">
              <div className="lp-contact-copy">
                <div data-reveal="flip">
                  <p className="lp-eyebrow" lang={english}>
                    EVERY STORY STARTS WITH A HELLO
                  </p>
                  <h2 id="contact-title">
                    <Rows>
                      {t("你的故事，")}
                      {t("我也想聽。")}
                    </Rows>
                  </h2>
                </div>
                <p data-reveal="">
                  {t(
                    "一段正在經歷的日常、一個想解決的問題，或還在醞釀的點子，都歡迎和我分享。不必先有完整的計畫，從一個故事開始就好。",
                  )}
                </p>
                <div className="lp-actions" data-reveal="">
                  <a
                    href={businessCard.url}
                    className="lp-button"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-magnet=""
                    data-track="card/open-contact"
                    data-track-title="聯繫：LynkYou 電子名片"
                  >
                    <CardIcon />
                    {t("打開我的電子名片")}
                    {gap}
                    <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
                  </a>
                  <a
                    href={links.linkedin}
                    className="lp-button lp-button-ghost lp-button-plane"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("在 LinkedIn 分享故事")}
                    <span className="lp-plane-slot" aria-hidden="true">
                      <Arrow />
                      <svg className="lp-plane" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M3 11.5 21 3l-5 18-4.5-7.5L3 11.5Zm8.5 2L21 3"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinejoin="round"
                          fill="var(--tb-navy)"
                        />
                      </svg>
                    </span>
                    {gap}
                    <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
                  </a>
                </div>
              </div>
              <div className="lp-contact-card" data-reveal="scale">
                <Card3D />
              </div>
            </div>
          </section>
        </main>
        <footer className="lp-footer">
          <div className="lp-container">
            <SiteLinks here="" />
            <p>
              © {new Date().getUTCFullYear()}
              {withNames(t(" 賴泰元 Leonard Lai"))}
            </p>
            <span lang={english}>KEEP CURIOUS. KEEP CREATING.</span>
            <a href="#top">{t("回到頂端 ↑")}</a>
          </div>
        </footer>
      </Universe>
    </div>
  );
}
