import { english } from "./foreign";
import { gap, language, source, t } from "./i18n";
import { useEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  PointerEvent,
  ReactNode,
  Ref,
  RefObject,
} from "react";
import { works } from "./data/works";
import { createLionMind } from "./lionMind";
import { WorldContext } from "./universeState";
import type { WorldStatus } from "./universeState";
import type { World } from "./universeWorld";
import type { Hit } from "./worldKit";

const base = import.meta.env.BASE_URL;
const shot = (id: string, width: number) =>
  `${base}images/works/${id}-${width}.webp`;

// The homepage is one 3D space: a WebGL canvas (src/universeWorld.ts) behind a
// page that scrolls natively over it. Anything on the page can be an exhibit
// by being marked data-w3; its flat version stays in the markup and steps
// aside once the 3D one is there. Without WebGL, JavaScript or motion the
// canvas never appears and the page reads just as well.
function useUniverse(rootRef: RefObject<HTMLDivElement | null>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<WorldStatus>("pending");
  const [mind] = useState(createLionMind);
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (
      !root ||
      !canvas ||
      !("IntersectionObserver" in window) ||
      !("ResizeObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setStatus("off");
      return;
    }
    let world: World | null = null;
    let cancelled = false;
    let visible = true;
    let idle = 0;
    const drop = () => {
      world?.destroy();
      world = null;
      if (!cancelled) setStatus("off");
    };
    const start = async () => {
      try {
        const [{ createWorld }, { visit }] = await Promise.all([
          import("./universeWorld"),
          import("./worlds"),
        ]);
        const country = await visit(language);
        if (cancelled) return;
        const wide = window.innerWidth * window.devicePixelRatio > 1300;
        const made = await createWorld(root, canvas, {
          works: works.map(({ id, accent, url }) => ({
            id,
            accent,
            url,
            image: shot(id, wide ? 1280 : 768),
          })),
          mind,
          country,
          onLost: drop,
        });
        if (cancelled) {
          made?.destroy();
          return;
        }
        world = made;
        world?.run(visible);
        setStatus(world ? "live" : "off");
      } catch {
        // The chunk did not load: the flat page stays.
        if (!cancelled) setStatus("off");
      }
    };
    // After the first paint and the page's own loading, never before it.
    const queue = () => {
      if (cancelled) return;
      if ("requestIdleCallback" in window)
        idle = window.requestIdleCallback(() => void start(), {
          timeout: 1200,
        });
      else
        idle = globalThis.setTimeout(
          () => void start(),
          200,
        ) as unknown as number;
    };
    if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      world?.run(visible);
    });
    seen.observe(root);
    return () => {
      cancelled = true;
      window.removeEventListener("load", queue);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      else globalThis.clearTimeout(idle);
      seen.disconnect();
      world?.destroy();
    };
  }, [mind, rootRef]);
  return { canvasRef, status, mind };
}

export function Universe({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { canvasRef, status, mind } = useUniverse(rootRef);
  return (
    <WorldContext.Provider value={{ status, mind }}>
      <div className={status === "live" ? "uv is-live" : "uv"} ref={rootRef}>
        <div className="uv-sky" aria-hidden="true">
          <canvas className="uv-canvas" ref={canvasRef} />
        </div>
        <div className="uv-content">{children}</div>
      </div>
    </WorldContext.Provider>
  );
}

const push = (from: Element, way: number) =>
  from.dispatchEvent(new CustomEvent("w3turn", { detail: way, bubbles: true }));

export const Chevron = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
    <path
      d="m9 5 7 7-7 7"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// A place on the page where a 3D model stands. `children` is what is there
// without it (and until it is ready); the button on top takes drags, taps and
// the keyboard, and only exists for the 3D version. Further data-* attributes
// go to the box, where the model can read them.
export function Exhibit({
  name,
  label,
  className,
  hot = t("點一下 ✦"),
  turn = t("拖曳轉動 ↔"),
  onTap,
  onGreet,
  children,
  extra,
  ...rest
}: {
  name: string;
  label: string;
  className?: string;
  hot?: string;
  turn?: string;
  // What was hit, or null from the keyboard
  onTap?: (hit: Hit | null) => void;
  onGreet?: (event: PointerEvent) => void;
  children?: ReactNode;
  extra?: ReactNode; // stays on top of the 3D version
  "data-flat"?: string; // set: the visitor wants the flat version
  ref?: Ref<HTMLDivElement>;
}) {
  const touchRef = useRef<HTMLButtonElement>(null);
  const tapRef = useRef(onTap);
  useEffect(() => {
    tapRef.current = onTap;
  }, [onTap]);
  useEffect(() => {
    const box = touchRef.current?.parentElement;
    if (!box) return;
    const listen = (event: Event) =>
      tapRef.current?.((event as CustomEvent<Hit | null>).detail);
    box.addEventListener("w3tap", listen);
    return () => box.removeEventListener("w3tap", listen);
  }, []);
  return (
    <div
      className={className ? `w3 ${className}` : "w3"}
      data-w3={name}
      data-hot={hot}
      data-turn={turn}
      {...rest}
    >
      {children && <div className="w3-flat">{children}</div>}
      <button
        type="button"
        className="w3-touch"
        ref={touchRef}
        aria-label={label}
        data-track={`3d/${name}`}
        data-track-title={`玩 3D：${source(label)}`}
        aria-keyshortcuts="ArrowLeft ArrowRight"
        onPointerEnter={onGreet}
        onKeyDown={(event) => {
          const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!way) return;
          event.preventDefault();
          push(event.currentTarget, way);
        }}
      />
      {/* For those who cannot drag; the arrow keys do the same */}
      <span className="w3-turns">
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("向左轉")}
          onClick={(event) => push(event.currentTarget, -1)}
        >
          <Chevron />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("向右轉")}
          onClick={(event) => push(event.currentTarget, 1)}
        >
          <Chevron />
        </button>
      </span>
      {extra}
    </div>
  );
}

function Go() {
  return (
    <svg
      className="lp-arrow"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M5 19 19 5M5 5h14v14" />
    </svg>
  );
}

function WorkStop({ index }: { index: number }) {
  const work = works[index];
  return (
    <article
      className="uv-work"
      id={`work-${work.id}`}
      aria-labelledby={`work-${work.id}-title`}
      style={{ "--accent": work.accent } as CSSProperties}
      data-sky={work.sky}
    >
      <div className="lp-container uv-work-grid">
        {/* The 3D screen lands on this box; it is the same link as the button
            in the copy, so it stays out of the tab order. */}
        <a
          className="uv-screen"
          href={work.url}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={-1}
          aria-hidden="true"
          draggable={false}
          data-w3="screen"
          data-cursor={t("開啟官網 ↗")}
          data-track={`works/${work.id}/screen`}
          data-track-title={`作品畫面：${source(work.name)}`}
        >
          <img
            src={shot(work.id, 768)}
            srcSet={`${shot(work.id, 768)} 768w, ${shot(work.id, 1280)} 1280w`}
            sizes="(max-width: 760px) 92vw, 640px"
            alt=""
            width="1280"
            height="800"
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </a>
        <div className="uv-copy">
          <p className="uv-num" aria-hidden="true">
            0{index + 1}
            <span>/ 0{works.length}</span>
          </p>
          <p className="uv-kind">{work.kind}</p>
          <h3 id={`work-${work.id}-title`}>{work.name}</h3>
          <p className="uv-headline">{work.headline}</p>
          <p className="uv-text">{work.text}</p>
          {work.note && <p className="uv-note">✦ {work.note}</p>}
          <ul className="uv-tags" aria-label={t("{0}的特色", work.name)}>
            {work.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
          <a
            className="lp-button lp-button-small uv-visit"
            href={work.url}
            target="_blank"
            rel="noopener noreferrer"
            data-track={`works/${work.id}/visit`}
            data-track-title={`前往作品：${source(work.name)}`}
          >
            {t("前往 {0} ", work.host)}
            <Go />
            <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
          </a>
        </div>
      </div>
    </article>
  );
}

export function Gallery() {
  return (
    <section className="uv-works" id="work" aria-labelledby="work-title">
      <div className="lp-container uv-intro" data-sky="#3a2bd0 #0a47d8">
        <p className="lp-eyebrow" lang={english}>
          BUILT WITH MY TEAM AT eGroupAI
        </p>
        <h2 id="work-title">
          {t("讓想法，")}
          {gap}
          <span>{t("真正派上用場。")}</span>
        </h2>
        <p>
          {t("從家庭財務、企業 AI，到歌曲、名片與活動現場。")}
          {gap}
          <br />
          {t("這五個上線中的產品，是我和 eGroupAI 團隊一起做的。")}
        </p>
      </div>
      {works.map((work, index) => (
        <WorkStop key={work.id} index={index} />
      ))}
      <div className="uv-finale" data-sky="#0a47d8 #5b2bd0">
        <div className="lp-container uv-finale-copy">
          <h3>{t("五個產品，一個團隊。")}</h3>
          <p>{t("每一個都在線上，點名字就能去玩。")}</p>
        </div>
        <div
          className="uv-ring"
          data-w3="ring"
          data-hot={t("開啟官網 ↗")}
          data-turn={t("拖曳旋轉 ↔")}
          aria-hidden="true"
        />
        <ul className="lp-container uv-index" aria-label={t("作品官網")}>
          {works.map((work) => (
            <li
              key={work.id}
              style={{ "--accent": work.accent } as CSSProperties}
            >
              <a
                href={work.url}
                target="_blank"
                rel="noopener noreferrer"
                data-track={`works/${work.id}/index`}
                data-track-title={`作品名單：${source(work.name)}`}
              >
                {work.name}
                <Go />
                <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
