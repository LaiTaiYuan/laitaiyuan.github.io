import { track } from "./analytics";
import { language } from "./i18n";
import { languageStore } from "./languages";
import type { Language } from "./languages";

// Going from one language of the site to another, that is, from one city of
// the lion's to the next.
const base = import.meta.env.BASE_URL;

export const worldImage = (id: string, kind = "") =>
  `${base}images/world/${id}${kind}.webp`;

// Remembered, so the automatic choice (languages.ts) never overrules theirs
export function remember(id: string) {
  try {
    window.localStorage.setItem(languageStore, id);
  } catch {
    // Private mode or blocked storage: the address still keeps the language.
  }
}

// What a link to the same page in another language needs. `page` is its
// address below the language ("" for the homepage). The place on the page and
// the chosen category come along; scrolling back up is left to whoever wants
// to see the new city from its front door.
export function trip(item: Language, page: string, top = false) {
  const href = `${base}${item.path}${page}`;
  return {
    href,
    hrefLang: item.id,
    onClick: (event: { currentTarget: HTMLAnchorElement }) => {
      remember(item.id);
      track(`language/${item.id}`, `切換語言：${item.name}`);
      const { search, hash } = window.location;
      event.currentTarget.href = `${href}${search}${top ? "" : hash}`;
      // The page that opens plays the arrival (detectScript in languages.ts)
      try {
        if (item.id !== language.id)
          window.sessionStorage.setItem("travel", language.id);
      } catch {
        // Then it simply appears.
      }
    },
  };
}
