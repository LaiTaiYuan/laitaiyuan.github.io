import { LanguageMenu } from "./LanguageMenu";
import { english, langOf, withEnglish, withNames } from "./foreign";
import { gap, language, pageBase, t } from "./i18n";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { track } from "./analytics";
import { BrandLogo } from "./BrandLogo";
import { Card3D, CardQr } from "./Card3D";
import { businessCard, profile } from "./data/profile";
import { MotionToggle } from "./MotionToggle";
import { Soft } from "./Rows";
import { SiteLinks } from "./SiteLinks";
import { worldImage } from "./travel";
import { useReveal } from "./motion";

// /card/: Leonard's business card on his own site. The LynkYou e-card is the
// first step and the contact file the second, then two familiar ways to reach
// him (LINE, LinkedIn) and a QR code for passing the card to a phone. His
// phone number and email are not printed here; they live in the contact file
// and on the LynkYou card.

const links = profile.links;

const cardUrl = `${profile.url}${language.path}card/`;

type ShareState = "idle" | "shared" | "copied" | "failed";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="cd-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icons = {
  save: (
    <Icon>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M18.5 8v6M15.5 11h6" />
    </Icon>
  ),
  chat: (
    <Icon>
      <path d="M12 4C7 4 3 7.2 3 11.2c0 3.6 3.2 6.6 7.6 7.1L10 21l3.6-2.8c4.4-.6 7.4-3.5 7.4-7C21 7.2 17 4 12 4Z" />
    </Icon>
  ),
  work: (
    <Icon>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18" />
    </Icon>
  ),
  share: (
    <Icon>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5" />
    </Icon>
  ),
  check: (
    <Icon>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  ),
  lock: (
    <Icon>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
    </Icon>
  ),
  out: (
    <Icon>
      <path d="M7 17 17 7M8 7h9v9" />
    </Icon>
  ),
  back: (
    <Icon>
      <path d="M19 12H5m6-6-6 6 6 6" />
    </Icon>
  ),
  pin: (
    <Icon>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </Icon>
  ),
};

function Out({
  href,
  children,
  className,
  trackAs,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  trackAs?: [string, string];
}) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      data-track={trackAs?.[0]}
      data-track-title={trackAs?.[1]}
    >
      {children}
      <span className="toolbox-sr-only">{t("（另開分頁）")}</span>
    </a>
  );
}

// LINE, Facebook, Instagram and WeChat open links in their own browser,
// which cannot hand a contact file to the address book.
function useInAppBrowser() {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setInApp(
      /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(navigator.userAgent),
    );
  }, []);
  return inApp;
}

function useShare() {
  const [state, setState] = useState<ShareState>("idle");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const settle = (next: ShareState) => {
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 3200);
  };
  const share = async (copyOnly = false) => {
    const url = cardUrl;
    track(
      copyOnly ? "card/copy-link" : "card/share",
      copyOnly ? "複製名片連結" : "分享名片",
    );
    if (!copyOnly && navigator.share) {
      try {
        await navigator.share({
          title: t("{0} {1} 的名片", profile.chineseName, profile.name),
          text: t(
            "{0}｜{1}・{2}",
            profile.chineseName,
            businessCard.title,
            businessCard.tagline,
          ),
          url,
        });
        settle("shared");
        return;
      } catch (error) {
        if ((error as DOMException).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      settle("copied");
    } catch {
      settle("failed");
    }
  };
  return { state, share };
}

export default function Card() {
  const inApp = useInAppBrowser();
  const { state, share } = useShare();
  useReveal(null);
  const shareLabel =
    state === "copied"
      ? t("已複製名片連結")
      : state === "shared"
        ? t("已分享")
        : t("分享名片");
  return (
    <div className="portfolio-page cd-page" id="top">
      <a className="toolbox-skip" href="#main">
        {t("跳至主要內容")}
      </a>
      <MotionToggle />
      <header className="lp-header cd-header">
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
            <a className="cd-back" href={pageBase}>
              {icons.back}
              <span>{t("回到首頁")}</span>
            </a>
          </nav>
          <LanguageMenu page="card/" />
        </div>
      </header>

      <main id="main">
        <section className="cd-hero" aria-labelledby="card-title">
          <div className="lp-container cd-hero-grid">
            <div className="cd-intro">
              <p className="lp-eyebrow">
                <span>
                  {withEnglish(t("BUSINESS CARD · 電子名片"), "BUSINESS CARD")}
                </span>
              </p>
              <h1 id="card-title" lang={langOf(profile.chineseName)}>
                {profile.chineseName}
                <span lang="en">{profile.name}</span>
              </h1>
              <p className="cd-role">
                <strong lang={english}>{businessCard.title}</strong>
                <span>
                  {businessCard.company} {withNames(businessCard.companyZh)}
                </span>
              </p>
              <p className="cd-greeting">{businessCard.greeting}</p>

              {inApp && (
                <div className="cd-inapp" role="note">
                  <p>
                    <strong>{t("你正在 App 內建的瀏覽器裡。")}</strong>
                    {t(
                      "這裡沒辦法直接存聯絡人：請點右上角選單，選「用瀏覽器開啟」，或先複製連結。",
                    )}
                  </p>
                  <button
                    type="button"
                    className="cd-chip"
                    onClick={() => share(true)}
                  >
                    {state === "copied" ? icons.check : icons.share}
                    {state === "copied" ? t("已複製連結") : t("複製名片連結")}
                  </button>
                </div>
              )}

              <div className="cd-actions">
                <Out
                  href={businessCard.url}
                  className="lp-button cd-save"
                  trackAs={["card/lynkyou", "LynkYou 電子名片"]}
                >
                  {t("打開我的 LynkYou 電子名片")}
                  {icons.out}
                </Out>
                <a
                  className="lp-button lp-button-white cd-save cd-vcard"
                  href={businessCard.vcard}
                  data-track="card/save-contact"
                  data-track-title="存進通訊錄"
                >
                  {icons.save}
                  {t("存進通訊錄")}
                </a>
                <p className="cd-save-hint">
                  {t(
                    "下載聯絡人檔（.vcf）：手機會直接跳出「新增聯絡人」，電腦可用通訊錄或 Outlook 開啟。",
                  )}
                </p>
                <ul className="cd-ways" aria-label={t("其他聯絡方式")}>
                  <li>
                    <Out
                      href={businessCard.line}
                      className="cd-way"
                      trackAs={["card/line", "加 LINE 好友"]}
                    >
                      {icons.chat}
                      <span>
                        LINE<small>{t("加好友")}</small>
                      </span>
                    </Out>
                  </li>
                  <li>
                    <Out
                      href={links.linkedin}
                      className="cd-way"
                      trackAs={["card/linkedin", "LinkedIn"]}
                    >
                      {icons.work}
                      <span>
                        LinkedIn
                        <small lang={langOf(profile.chineseName)}>
                          {profile.chineseName}
                        </small>
                      </span>
                    </Out>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="cd-way"
                      onClick={() => share()}
                      data-state={state}
                    >
                      {state === "copied" || state === "shared"
                        ? icons.check
                        : icons.share}
                      <span>
                        {shareLabel}
                        <small>
                          {state === "failed"
                            ? t("請手動複製下方網址")
                            : t("傳給需要的人")}
                        </small>
                      </span>
                    </button>
                  </li>
                </ul>
                <p className="toolbox-sr-only" aria-live="polite">
                  {state === "copied"
                    ? t("已複製名片連結。")
                    : state === "failed"
                      ? t("無法自動複製，請手動複製網址。")
                      : ""}
                </p>
                {state === "failed" && (
                  <p className="cd-manual">
                    <span>{t("名片網址")}</span>
                    <input
                      type="text"
                      readOnly
                      value={cardUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label={t("名片網址")}
                    />
                  </p>
                )}
              </div>
              <p className="cd-privacy">
                {icons.lock}
                <span>
                  {t(
                    "電話與 Email 收在聯絡人檔和 LynkYou 電子名片裡，不直接寫在網頁上，避免被自動程式收集。",
                  )}
                </span>
              </p>
            </div>

            <div className="cd-visual">
              <div className="cd-card">
                <img
                  className="cd-lion"
                  src={worldImage(language.id)}
                  alt=""
                  width="560"
                  height="560"
                  decoding="async"
                />
                <Card3D />
              </div>
              <figure className="cd-qr">
                <CardQr />
                <figcaption>
                  <strong>{t("用手機掃描，把名片帶走")}</strong>
                  <span>
                    {t(
                      "打開相機對準 QR code，就能在手機上開啟電子名片，存進通訊錄。",
                    )}
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className="cd-more" aria-labelledby="company-title">
          <div className="lp-container cd-more-grid">
            <div data-reveal="">
              <h2 id="company-title" className="cd-subhead">
                {t("公司資料")}
              </h2>
              <dl className="cd-company">
                <div>
                  <dt>{t("公司")}</dt>
                  <dd>
                    <Out
                      href={businessCard.companyAbout}
                      trackAs={["card/company", "認識 eGroupAI"]}
                    >
                      <span>
                        {businessCard.company}・
                        {withNames(businessCard.companyLegal)}
                      </span>
                      {icons.out}
                    </Out>
                  </dd>
                </div>
                <div>
                  <dt>{t("地址")}</dt>
                  <dd>
                    <Out
                      href={businessCard.companyMap}
                      trackAs={["card/map", "公司地圖"]}
                    >
                      <span>
                        <Soft>{businessCard.companyAddress}</Soft>
                      </span>
                      {icons.pin}
                    </Out>
                  </dd>
                </div>
                <div>
                  <dt>{t("公司電話")}</dt>
                  <dd>
                    <a href={businessCard.companyTel}>
                      {businessCard.companyPhone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt>{t("公司網站")}</dt>
                  <dd>
                    <Out href={businessCard.companySite}>
                      www.egroupai.com
                      {icons.out}
                    </Out>
                  </dd>
                </div>
              </dl>
            </div>
            <div data-reveal="">
              <h2 className="cd-subhead">
                {withNames(t("也認識一下{0}", profile.chineseName))}
              </h2>
              <p className="cd-more-copy">
                {t(
                  "工作之外，我也寫程式、寫歌，喜歡聽故事、寫故事，一起創造故事。",
                )}
              </p>
              <ul className="cd-links">
                <li>
                  <a href={`${pageBase}#work`}>
                    <strong>{t("精選實作")}</strong>
                    {gap}
                    <span>{t("好理家在、醫療 AI")}</span>
                  </a>
                </li>
                <li>
                  <a href={`${pageBase}#about`}>
                    <strong>{t("關於我")}</strong>
                    {gap}
                    <span>{t("經歷、AIEC 送測、AWS 認證")}</span>
                  </a>
                </li>
                <li>
                  <a href={`${pageBase}#music`}>
                    <strong>{t("音樂作品")}</strong>
                    {gap}
                    <span>{t("以 LeonardLai 發表的單曲")}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <div className="lp-container">
          <SiteLinks here="card/" />
          <p>
            © {new Date().getUTCFullYear()}
            {withNames(t(" 賴泰元 Leonard Lai"))}
          </p>
          <span lang={english}>KEEP CURIOUS. KEEP CREATING.</span>
          <a href="#top">{t("回到頂端 ↑")}</a>
        </div>
      </footer>
    </div>
  );
}
