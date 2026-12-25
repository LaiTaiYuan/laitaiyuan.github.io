import { lazy, Suspense, useEffect, useState } from "react";
import { track } from "./analytics";
import { BrandLogo } from "./BrandLogo";
import { eggs, missions } from "./data/city";
import type { MissionId } from "./data/city";
import { english, withNames } from "./foreign";
import { gap, pageBase, t } from "./i18n";
import { LanguageMenu } from "./LanguageMenu";
import { Link } from "./Link";
import { OutMark } from "./Marks";
import { MotionToggle } from "./MotionToggle";
import { Dotted } from "./Rows";
import { SiteLinks } from "./SiteLinks";

// LAI CITY (/city/): the open world where the lion walks through everything
// Leonard has done. The page itself is light and says all of it in words; the
// game (CityGame.tsx, three.js, the models) is only downloaded once somebody
// presses play.
const CityGame = lazy(() => import("./CityGame"));
const base = import.meta.env.BASE_URL;
const poster = (name: string, sizes: number[]) =>
  sizes
    .map((size) => `${base}images/city/${name}-${size}.webp ${size}w`)
    .join(", ");

export default function City() {
  const [game, setGame] = useState<{ first: MissionId | null } | null>(null);
  // Without JavaScript there is nothing to press
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const enter = (first: MissionId | null) => {
    track("city/enter", "進入 LAI CITY");
    setGame({ first });
  };
  return (
    <div className="mile-page city-page" id="top">
      <Link className="toolbox-skip" href="#main">
        {t("跳至主要內容")}
      </Link>
      <MotionToggle />
      <header className="mile-header">
        <div className="mile-container mile-header-inner">
          <Link className="mile-brand" href={pageBase} title={t("首頁")}>
            <span className="mile-monogram" aria-hidden="true">
              <BrandLogo />
            </span>
            <span>
              LEONARD LAI<small>{withNames(t("賴泰元的創作基地"))}</small>
            </span>
            <span className="toolbox-sr-only">{t("首頁")}</span>
          </Link>
          <nav aria-label={t("主要導覽")}>
            <Link href={pageBase}>{t("個人首頁")}</Link>
            <Link href="#missions">{t("關卡")}</Link>
          </nav>
          <LanguageMenu page="city/" />
        </div>
      </header>

      <main id="main">
        <section className="city-hero" aria-labelledby="city-title">
          <picture>
            <source
              media="(max-aspect-ratio: 1/1)"
              srcSet={poster("poster-tall", [800, 1200, 1600])}
              sizes="100vw"
              width="1600"
              height="2400"
            />
            <img
              className="city-poster"
              src={`${base}images/city/poster-1600.webp`}
              srcSet={poster("poster", [800, 1600, 2400])}
              sizes="100vw"
              alt={t(
                "夕陽下的海邊路口，獅子站在街上，後面是藍色敞篷車、棕櫚樹與摩天輪",
              )}
              width="2400"
              height="1350"
              fetchPriority="high"
            />
          </picture>
          <div className="mile-container city-hero-copy">
            <p className="city-sign" lang={english} aria-hidden="true">
              LAI CITY
            </p>
            <h1 id="city-title">
              {withNames(t("賴泰元的開放世界"))}
              <span className="toolbox-sr-only" lang={english}>
                {" "}
                LAI CITY
              </span>
            </h1>
            <p className="city-lead">
              {t(
                "跟著獅子走進一座海邊城市。開車、滑翔、上台唱歌，過完每一關，就認識我做過的每一件事。",
              )}
            </p>
            <div className="city-start">
              <button
                type="button"
                className="city-play"
                disabled={!ready}
                onClick={() => enter(null)}
              >
                {t("進入 LAI CITY")}
              </button>
              <Link href="#missions">{t("先看故事")}</Link>
            </div>
            <noscript>
              <p>{t("需要開啟 JavaScript 才能遊玩。")}</p>
            </noscript>
            <p className="city-small">
              {t(
                "手機和電腦都能玩，不用安裝。第一次進城要下載大約 {0} MB。",
                2,
              )}
              {gap}
              {t("只用鍵盤、只用點的都能玩，選單裡還可以關掉倒數。")}
            </p>
          </div>
        </section>

        <section
          className="city-stories"
          id="missions"
          aria-labelledby="missions-title"
        >
          <div className="mile-container">
            <h2 id="missions-title">{t("每一關，都是我做過的事")}</h2>
            <p className="city-lead">
              {t("遊戲是虛構的，故事是真的。想直接從哪一關開始都可以。")}
              {gap}
              {t(
                "城裡還藏著 {0} 個很台灣的彩蛋，慢慢逛，慢慢找。",
                eggs.length,
              )}
            </p>
            <ol className="city-missions">
              {missions.map(({ id, title, goal, deed }, k) => (
                <li key={id} id={`mission-${id}`}>
                  <img
                    src={`${base}images/city/${id}-640.webp`}
                    alt=""
                    width="640"
                    height="400"
                    loading="lazy"
                    decoding="async"
                  />
                  <div>
                    <p className="city-mission-name">
                      <span className="city-no">{k + 1}</span>
                      <span>
                        <strong>{title}</strong>
                        {gap}
                        <small>{goal}</small>
                      </span>
                    </p>
                    <h3>
                      <Dotted>{deed.title}</Dotted>
                    </h3>
                    <p>{withNames(deed.text)}</p>
                    {deed.note && <p className="city-note">{deed.note}</p>}
                    <p className="city-links">
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => enter(id)}
                      >
                        {t("玩這一關")}
                        <span className="toolbox-sr-only">{`: ${title}`}</span>
                      </button>
                      {deed.links.map(({ text, href, out }) => (
                        <Link key={href} href={href} out={out}>
                          {withNames(text)}
                          {out && <OutMark />}
                        </Link>
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="mile-footer">
        <div className="mile-container">
          <SiteLinks here="city/" />
          <p>
            © {new Date().getUTCFullYear()}
            {withNames(t(" 賴泰元 Leonard Lai"))}
          </p>
          <Link href="#top">{t("回到頂端 ↑")}</Link>
        </div>
      </footer>
      {game && (
        <Suspense fallback={null}>
          <CityGame first={game.first} close={() => setGame(null)} />
        </Suspense>
      )}
    </div>
  );
}
