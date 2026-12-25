import { pageBase, t } from "./i18n";
import { Link } from "./Link";

const pages = [
  { path: "", name: t("首頁") },
  { path: "tools/", name: t("工具小舖") },
  { path: "city/", name: "LAI CITY" },
  { path: "last-mile/", name: t("最後一哩路") },
  { path: "card/", name: t("電子名片") },
];

// Every page at the foot of every page: a second way to each of them, next to
// the links on the homepage (WCAG 2.4.5).
export function SiteLinks({ here }: { here: string }) {
  return (
    <nav className="site-links" aria-label={t("頁尾導覽")}>
      {pages.map(({ path, name }) => (
        <Link
          key={path}
          href={`${pageBase}${path}`}
          aria-current={path === here ? "page" : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
