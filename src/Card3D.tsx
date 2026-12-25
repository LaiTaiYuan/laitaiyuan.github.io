import { t } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { track } from "./analytics";
import { cardQr } from "./data/cardQr";
import { businessCard, profile } from "./data/profile";
import { isHeld } from "./still";

const base = import.meta.env.BASE_URL;

// Leonard's LynkYou e-card (lynkyou.com/@leonard) as an object: a real slab
// with thick edges, layers of print floating at their own depth, his figure
// standing out of the frame and the QR code on the back. It is CSS 3D, so the
// type stays sharp and the server renders it; the script only turns it.
//
// The hook drives two angles with a spring. Horizontal drags turn the card,
// vertical ones still scroll the page (touch-action: pan-y); the frame loop
// runs only while something is moving.
function useCardSpin() {
  const cardRef = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const flipRef = useRef<() => void>(() => {});
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // At rest the card stands at an angle, so its thickness shows
    const REST = -17;
    const state = { x: 4, y: REST, vx: 0, vy: 0, tx: 4, ty: 0, home: REST };
    let drag: { id: number; x: number; from: number; moved: boolean } | null =
      null;
    let frame = 0;
    let last = 0;
    let shown = false;
    const apply = () => {
      const { x, y } = state;
      card.style.setProperty("--rx", `${x.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${y.toFixed(2)}deg`);
      // Light travels across the foil as the card turns
      card.style.setProperty("--foil", (y / 60 + x / 80).toFixed(3));
      const rad = (y * Math.PI) / 180;
      const side = Math.cos(rad) < 0;
      if (side !== shown) {
        shown = side;
        setBack(side);
      }
    };
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000 || 0.016, 0.032);
      last = now;
      const goalY = drag ? state.ty : state.home + state.ty;
      const stiff = drag ? 260 : 70;
      const damp = drag ? 30 : 11;
      state.vy += ((goalY - state.y) * stiff - state.vy * damp) * dt;
      state.vx += ((state.tx - state.x) * 90 - state.vx * 13) * dt;
      state.y += state.vy * dt;
      state.x += state.vx * dt;
      apply();
      const busy =
        drag ||
        Math.abs(goalY - state.y) > 0.05 ||
        Math.abs(state.tx - state.x) > 0.05 ||
        Math.abs(state.vy) + Math.abs(state.vx) > 0.2;
      frame = busy ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (still) {
        state.y = state.home;
        apply();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const flip = () => {
      state.home += 180;
      state.tx = 4;
      state.ty = 0;
      track("card/flip", "翻轉 3D 名片");
      wake();
    };
    flipRef.current = flip;
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        from: state.y,
        moved: false,
      };
      state.ty = state.y;
    };
    const move = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.id) {
        const dx = event.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) > 6) {
          drag.moved = true;
          card.setPointerCapture(event.pointerId);
        }
        if (drag.moved && !still) {
          state.ty = drag.from + dx * 0.62;
          wake();
        }
      } else if (event.pointerType === "mouse" && !still) {
        const rect = card.getBoundingClientRect();
        state.ty =
          (((event.clientX - rect.left) / rect.width) * 2 - 1) * 20 -
          REST * 0.6;
        state.tx = -(((event.clientY - rect.top) / rect.height) * 2 - 1) * 13;
        wake();
      }
    };
    const up = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved } = drag;
      drag = null;
      state.tx = 4;
      state.ty = 0;
      if (moved) {
        // Settle on whichever face the throw is heading for
        state.home = Math.round((state.y + state.vy * 0.18) / 180) * 180 + REST;
        wake();
      } else if (event.type === "pointerup") flip();
    };
    const leave = () => {
      if (drag) return;
      state.tx = 4;
      state.ty = 0;
      wake();
    };
    card.addEventListener("pointerdown", down);
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerup", up);
    card.addEventListener("pointercancel", up);
    card.addEventListener("pointerleave", leave);
    // One full turn the first time the card is on screen
    const hello = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        hello.disconnect();
        if (still || isHeld()) return;
        state.y = REST - 360; // which looks the same as REST
        apply();
        wake();
      },
      { threshold: 0.45 },
    );
    hello.observe(card);
    return () => {
      cancelAnimationFrame(frame);
      hello.disconnect();
      card.removeEventListener("pointerdown", down);
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerup", up);
      card.removeEventListener("pointercancel", up);
      card.removeEventListener("pointerleave", leave);
    };
  }, []);
  const flip = useCallback(() => flipRef.current(), []);
  return { cardRef, back, flip };
}

export function CardQr() {
  return (
    <svg
      viewBox={`-2 -2 ${cardQr.size + 4} ${cardQr.size + 4}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={cardQr.path} fill="currentColor" />
    </svg>
  );
}

const edges = [-7, -5, -3, -1, 1, 3, 5, 7];

export function Card3D() {
  const { cardRef, back, flip } = useCardSpin();
  const photo = (ext: string) =>
    [240, 480, 720]
      .map((w) => `${base}images/leonard-card-portrait-${w}.${ext} ${w}w`)
      .join(", ");
  const sizes = "(max-width: 760px) 74vw, 340px";
  return (
    <div className="c3">
      <div className="c3-float">
        <div
          className="c3-card"
          ref={cardRef}
          data-side={back ? "back" : "front"}
          data-cursor={t("拖曳或點一下翻面")}
          role="img"
          aria-label={t(
            "{0} {1} 的電子名片：{2}，{3} {4}。{5}。背面是 LynkYou 電子名片的 QR code。",
            profile.chineseName,
            profile.name,
            businessCard.title,
            businessCard.company,
            businessCard.companyZh,
            businessCard.tagline,
          )}
        >
          {edges.map((z) => (
            <span
              className="c3-edge"
              key={z}
              style={{ "--z": `${z}px` } as CSSProperties}
            />
          ))}
          <div className="c3-face c3-front">
            <div className="c3-plate">
              <picture>
                <source
                  type="image/avif"
                  srcSet={photo("avif")}
                  sizes={sizes}
                />
                <source
                  type="image/webp"
                  srcSet={photo("webp")}
                  sizes={sizes}
                />
                <img
                  className="c3-photo"
                  src={`${base}images/leonard-card-portrait.jpg`}
                  alt=""
                  width="900"
                  height="900"
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              </picture>
              <span className="c3-foil" />
            </div>
            <div className="c3-words">
              <div className="c3-who">
                <div className="c3-name">{profile.chineseName}</div>
                <div className="c3-latin">{profile.name}</div>
                <div className="c3-line">{businessCard.tagline}</div>
              </div>
              <div className="c3-role">
                <div className="c3-title">
                  AI Technical
                  <br />
                  Program Manager
                </div>
                <span>{businessCard.company}</span>
              </div>
            </div>
            <span className="c3-shade" />
            <img
              className="c3-figure"
              src={`${base}images/leonard-figure.webp`}
              alt=""
              width="382"
              height="800"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>
          <div className="c3-face c3-back">
            <div className="c3-plate">
              <span className="c3-foil" />
            </div>
            <img
              className="c3-logo"
              src={`${base}brand/lai-logo-reversed.svg`}
              alt=""
              width="190"
              height="148"
              loading="lazy"
              draggable={false}
            />
            <div className="c3-qr">
              <CardQr />
            </div>
            <div className="c3-scan">
              {t("掃一下，認識{0}", profile.chineseName)}
              <span>lynkyou.com/@leonard</span>
            </div>
          </div>
        </div>
      </div>
      <button type="button" className="c3-flip" onClick={flip}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 4v4.6h-4.6M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20v-4.6h4.6" />
        </svg>
        {back ? t("翻回正面") : t("翻面看 QR code")}
      </button>
    </div>
  );
}
