import { businessCard, profile } from "./data/profile";

const base = import.meta.env.BASE_URL;

// Leonard's business card drawn in the site's own design: the reversed LAI
// mark, his portrait, name, role at work and the line from his e-card. The
// face is one picture to assistive technology (its label carries the same
// facts); the page around it repeats them as real text and links.
export function BusinessCard({
  className = "",
  photoSizes = "(max-width: 760px) 26vw, 132px",
}: {
  className?: string;
  photoSizes?: string;
}) {
  const photo = (ext: string) =>
    [240, 480]
      .map((w) => `${base}images/leonard-card-portrait-${w}.${ext} ${w}w`)
      .join(", ");
  return (
    <div className={`bc ${className}`.trim()} data-tilt="">
      <div
        className="bc-face"
        role="img"
        aria-label={`${profile.chineseName} ${profile.name} 的名片：${businessCard.title}，${businessCard.company} ${businessCard.companyZh}。${businessCard.tagline}。`}
      >
        <span className="bc-sheen" aria-hidden="true" />
        <div className="bc-top">
          <img
            className="bc-logo"
            src={`${base}brand/lai-logo-reversed.svg`}
            alt=""
            width="190"
            height="148"
            decoding="async"
          />
          <span className="bc-site">LAITAIYUAN.GITHUB.IO</span>
        </div>
        <div className="bc-main">
          <picture className="bc-photo">
            <source type="image/avif" srcSet={photo("avif")} sizes={photoSizes} />
            <source type="image/webp" srcSet={photo("webp")} sizes={photoSizes} />
            <img
              src={`${base}images/leonard-card-portrait.jpg`}
              alt=""
              width="900"
              height="900"
              decoding="async"
            />
          </picture>
          <div className="bc-who">
            <p className="bc-name">
              {profile.chineseName}
              <span>{profile.name}</span>
            </p>
            <p className="bc-title">{businessCard.title}</p>
            <p className="bc-company">
              {businessCard.company} {businessCard.companyZh}
            </p>
          </div>
        </div>
        <p className="bc-tagline">
          <svg viewBox="101 87 34 34" aria-hidden="true">
            {/* The amber four-point star from the LAI mark: the core of AI */}
            <path d="M118 87 Q118 104 135 104 Q118 104 118 121 Q118 104 101 104 Q118 104 118 87 Z" />
          </svg>
          {businessCard.tagline}
        </p>
      </div>
    </div>
  );
}
