import { LanguageMenu } from "./LanguageMenu";
import { english, langOf, withEnglish, withNames } from "./foreign";
import { gap, language, pageBase, t } from "./i18n";
import type { CSSProperties } from "react";
import { BrandLogo } from "./BrandLogo";
import {
  mileProlog,
  mileRests,
  mileSongs,
  mileStops,
  mileSubtitle,
  mileWish,
} from "./data/lastMile";
import type { MileStop } from "./data/lastMile";
import { Link } from "./Link";
import { PlayMark } from "./Marks";
import { MileGlyph } from "./MileGlyph";
import { MotionToggle } from "./MotionToggle";
import { SiteLinks } from "./SiteLinks";
import { Dotted, Rows, Soft } from "./Rows";
import { worldImage } from "./travel";
import {
  PROLOGUE,
  TITLE,
  sceneOfStop,
  sunriseScene,
  useLastMile,
} from "./mileRoad";

const two = (n: number) => String(n).padStart(2, "0");
const sunrise = sunriseScene(mileStops.length);
// Where on the mile each stop sits (the odometer reads the same number when
// the camera holds there).
const mileAt = (stop: number) => (sceneOfStop(stop) / sunrise).toFixed(2);

// The finished songs that are already out, each opening on its platform.
function Listen({ stop }: { stop: MileStop }) {
  return (
    <ul className="mile-listen" aria-label={t("聽寫給{0}的歌", stop.who)}>
      {stop.listen?.map((song) => (
        <li key={song.url}>
          <Link href={song.url} title={`${song.title}\n${song.on}`} out>
            <span className="mile-listen-play">
              <PlayMark />
            </span>
            <span lang={langOf(song.title)}>{song.title}</span>
            <small>{song.on}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function LastMile() {
  const film = useLastMile(mileStops);
  return (
    <div className="mile-page" id="top">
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
          <nav aria-label={t("人生最後一哩路導覽")}>
            <Link href={pageBase}>{t("個人首頁")}</Link>
            <Link href={`${pageBase}#music`}>{t("音樂")}</Link>
            <Link href="#credits">{t("片尾名單")}</Link>
          </nav>
          <LanguageMenu page="last-mile/" />
        </div>
      </header>

      <main id="main">
        <section
          className={
            film.live ? `mile-film is-live is-${film.view}` : "mile-film"
          }
          ref={film.sectionRef}
          aria-labelledby="mile-title"
          style={{ "--mile-stops": mileStops.length } as CSSProperties}
        >
          <div className="mile-stage">
            <div className="mile-sky" aria-hidden="true">
              <span className="mile-sun" />
            </div>
            <canvas
              className="mile-canvas"
              ref={film.canvasRef}
              aria-hidden="true"
            />
            <canvas
              className="mile-world"
              ref={film.worldRef}
              aria-hidden="true"
            />
            <div className="mile-vignette" aria-hidden="true" />

            <div
              className={
                film.scene === TITLE ? "mile-intro is-active" : "mile-intro"
              }
            >
              <p className="mile-presents">
                {withNames(t("賴泰元 LEONARD LAI 出品"))}
              </p>
              <h1 id="mile-title">
                {t("我的人生")}
                {gap}
                <br />
                {t("最後一哩路")}
              </h1>
              <p className="mile-subtitle">
                <span>{mileSubtitle}</span>
              </p>
              <p className="mile-dream">
                <span>{t("把身邊遇到的人、事、物，")}</span>
                {gap}
                <span>{t("都寫成歌。")}</span>
              </p>
              <p className="mile-legend">
                <span>
                  <MileGlyph songs={1} />
                  {t("寫好的歌，是路邊發光的音符")}
                </span>
                {gap}
                <span>
                  <MileGlyph songs={0} />
                  {t("還在等的，先留一個休止符")}
                </span>
              </p>
              <p className="mile-tally">
                {t("已完成 ")}
                <b>{mileSongs}</b>
                {t(" 首\u00a0· 還有 ")}
                <b>{mileRests}</b>
                {t(" 個休止符")}
              </p>
              <Link
                className="mile-cue"
                href="#mile-prologue"
                data-track="mile/start"
                data-track-title="開始這一哩路"
                onClick={(event) => {
                  if (!film.live) return;
                  event.preventDefault();
                  film.goTo(PROLOGUE);
                }}
              >
                {t("往下捲，開始這一哩路 ")}
                <span aria-hidden="true">↓</span>
              </Link>
            </div>

            <div
              id="mile-prologue"
              className={
                film.scene === PROLOGUE
                  ? "mile-prologue is-active"
                  : "mile-prologue"
              }
            >
              <p className="mile-presents">{t("PROLOGUE · 序")}</p>
              <p className="mile-prologue-lines">
                {mileProlog.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </p>
              <p className="mile-wish">{mileWish}</p>
            </div>

            <ol className="mile-stops">
              {mileStops.map((stop, index) => {
                const at = index + 1;
                const active = film.scene === sceneOfStop(at);
                return (
                  <li
                    key={stop.who}
                    id={`mile-stop-${at}`}
                    className={[
                      "mile-stop",
                      stop.songs ? "is-written" : "is-waiting",
                      active ? "is-active" : "",
                      at % 2 ? "on-left" : "on-right",
                    ].join(" ")}
                    aria-current={active ? "step" : undefined}
                  >
                    <p className="mile-stop-mark" lang={english}>
                      STOP {two(at)} · MILE {mileAt(at)}
                    </p>
                    <h2>
                      <Dotted>{stop.who}</Dotted>
                    </h2>
                    <p className="mile-stop-status">
                      <MileGlyph songs={stop.songs} />
                      {stop.songs
                        ? t("已完成 {0} 首", stop.songs)
                        : t("還沒寫，先留一個休止符")}
                    </p>
                    <p className="mile-stop-story">{stop.story}</p>
                    {stop.note && <p className="mile-stop-note">{stop.note}</p>}
                    {stop.listen && <Listen stop={stop} />}
                  </li>
                );
              })}
            </ol>

            <div
              className={
                film.scene === sunrise ? "mile-finale is-active" : "mile-finale"
              }
            >
              <p className="mile-stop-mark" lang={english}>
                MILE 1.00 · SUNRISE
              </p>
              <h2>
                <Rows>
                  {t("目前寫好 {0} 首，", mileSongs)}
                  {t("還有 {0} 個休止符在路上。", mileRests)}
                </Rows>
              </h2>
              <p>{t("這一哩路，我想一首一首寫完。")}</p>
              <p className="mile-wish">
                {t("願這些歌成為經典，一代一代，持續詠唱。")}
              </p>
              <Link className="mile-button" href="#credits">
                {t("看片尾名單 ")}
                <span aria-hidden="true">↓</span>
              </Link>
            </div>

            <div className="mile-hud">
              <p className="mile-odometer" aria-hidden="true">
                MILE <b ref={film.odometerRef}>0.00</b> / 1.00
              </p>
              <div
                className="mile-steps"
                role="group"
                aria-label={t("這一哩路上的每一站")}
              >
                {mileStops.map((stop, index) => (
                  <button
                    type="button"
                    key={stop.who}
                    className={stop.songs ? "is-written" : "is-waiting"}
                    aria-label={t(
                      "第 {0} 站：{1}{2}",
                      index + 1,
                      stop.who.replace("\u200b", ""),
                      stop.songs
                        ? t("，已完成 {0} 首", stop.songs)
                        : t("，還沒寫"),
                    )}
                    aria-current={
                      film.scene === sceneOfStop(index + 1) ? "step" : undefined
                    }
                    data-track={`mile/stop/${index + 1}`}
                    onClick={() => film.visit(index + 1)}
                  >
                    <span />
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="mile-sound"
                aria-pressed={film.sound}
                onClick={film.toggleSound}
              >
                <span aria-hidden="true">♪</span>
                {film.sound ? t("聲音開") : t("聲音關")}
              </button>
            </div>
            <div className="mile-grain" aria-hidden="true" />
            <div className="mile-bars" aria-hidden="true" />
          </div>
        </section>

        <section
          className="mile-credits"
          id="credits"
          aria-labelledby="credits-title"
        >
          <div className="mile-container mile-credits-roll">
            <p className="mile-presents" lang={english}>
              END CREDITS
            </p>
            <h2 id="credits-title">{t("片尾名單")}</h2>
            <p className="mile-credits-lead">
              {t("這一路上的每一首歌，都寫給這些人。")}
            </p>
            <dl className="mile-credits-list">
              {mileStops.map((stop) => (
                <div
                  key={stop.who}
                  className={stop.songs ? "is-written" : "is-waiting"}
                >
                  <dt>
                    <Soft>{stop.who}</Soft>
                  </dt>
                  <dd>
                    {stop.songs ? t("{0} 首", stop.songs) : t("還在路上")}
                    {stop.note && <small>{stop.note}</small>}
                    {stop.listen && (
                      <ul className="mile-credits-songs">
                        {stop.listen.map((song) => (
                          <li key={song.url}>
                            <Link
                              href={song.url}
                              title={`${song.title}\n${song.on}`}
                              out
                            >
                              <span lang={langOf(song.title)}>
                                {song.title}
                              </span>
                              <span className="toolbox-sr-only">{song.on}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mile-credits-thanks">
              {t("以及這一路上，每一個讓我想寫歌的人。")}
            </p>
            <dl className="mile-credits-list mile-credits-author">
              <div>
                <dt>{t("寫歌的人")}</dt>
                <dd>{withNames(t("賴泰元 Leonard"))}</dd>
              </div>
            </dl>
            <p className="mile-wish mile-credits-wish">{mileWish}</p>
            <img
              className="mile-lion"
              src={worldImage(language.id)}
              alt=""
              width="560"
              height="560"
              loading="lazy"
              decoding="async"
            />
            <p className="mile-tbc">
              <Soft>{t("未完待續")}</Soft>
              {gap}
              <span className="mile-tbc-sign">
                {withEnglish(
                  t("TO BE CONTINUED · 持續詠唱"),
                  "TO BE CONTINUED",
                )}
              </span>
            </p>
            <div className="mile-credits-links">
              <Link className="mile-button" href={`${pageBase}#music`}>
                {t("先聽已經發表的歌 ")}
                <span aria-hidden="true">♪</span>
              </Link>
              <Link className="mile-text-link" href={`${pageBase}#contact`}>
                {t("你也在這條路上嗎？跟我聊聊我們的故事")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mile-footer">
        <div className="mile-container">
          <SiteLinks here="last-mile/" />
          <p>
            © {new Date().getUTCFullYear()}
            {withNames(t(" 賴泰元 Leonard Lai"))}
          </p>
          <span lang={english}>ONE SONG AT A TIME.</span>
          <Link href="#top">{t("回到頂端 ↑")}</Link>
        </div>
      </footer>
    </div>
  );
}
