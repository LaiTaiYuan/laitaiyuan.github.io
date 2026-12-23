import { language } from "../i18n";
import { languages } from "../languages";
import type { Language } from "../languages";

// The lion travels: in each language of the site its desk stands in another
// city (src/worlds, src/themes). What is written here is in that language and
// needs no translation; pictures of each place are in public/images/world
// (scripts/worlds/shoot.mjs).
export type Place = {
  city: string;
  zone: string; // for the time on its clocks
  here: string; // where the lion is
  hello: string; // what it says to whoever arrives
};

const places: Record<string, Place> = {
  "zh-Hant": {
    city: "臺北",
    zone: "Asia/Taipei",
    here: "獅子現在在臺北",
    hello: "歡迎來到臺北！先來一杯珍奶？",
  },
  "zh-Hans": {
    city: "桂林",
    zone: "Asia/Shanghai",
    here: "狮子现在在桂林",
    hello: "欢迎来到桂林！山水真美，代码也不赖",
  },
  en: {
    city: "New York",
    zone: "America/New_York",
    here: "The lion is in New York",
    hello: "Welcome to New York! The city never sleeps, neither does my build.",
  },
  ja: {
    city: "東京",
    zone: "Asia/Tokyo",
    here: "ライオンはただいま東京",
    hello: "東京へようこそ！お祭り、始まってますよ",
  },
  ko: {
    city: "서울",
    zone: "Asia/Seoul",
    here: "사자는 지금 서울에 있어요",
    hello: "서울에 온 걸 환영해요! 응원봉은 챙겼죠?",
  },
  fr: {
    city: "Paris",
    zone: "Europe/Paris",
    here: "Le lion est à Paris",
    hello: "Bienvenue à Paris\u00a0! La baguette est encore chaude.",
  },
  de: {
    city: "Berlin",
    zone: "Europe/Berlin",
    here: "Der Löwe ist in Berlin",
    hello: "Willkommen in Berlin! Hut und Brezel sind aus Bayern.",
  },
  es: {
    city: "Barcelona",
    zone: "Europe/Madrid",
    here: "El león está en Barcelona",
    hello: "¡Hola desde Barcelona! Aquí hasta los bugs son un mosaico.",
  },
  pt: {
    city: "Rio de Janeiro",
    zone: "America/Sao_Paulo",
    here: "O leão está no Rio de Janeiro",
    hello: "Chegou ao Rio! Bora sambar enquanto o build roda?",
  },
  ru: {
    city: "Суздаль",
    zone: "Europe/Moscow",
    here: "Лев сейчас в Суздале",
    hello: "Добро пожаловать в Суздаль! Мороженое зимой не тает.",
  },
  ar: {
    city: "دبي",
    zone: "Asia/Dubai",
    here: "الأسد الآن في دبي",
    hello: "أهلًا بك في دبي! القهوة جاهزة والكود أيضًا",
  },
  vi: {
    city: "Hội An",
    zone: "Asia/Ho_Chi_Minh",
    here: "Sư tử đang ở Hội An",
    hello: "Chào mừng đến Hội An! Thả đèn xong mình code tiếp nhé",
  },
  th: {
    city: "กรุงเทพฯ",
    zone: "Asia/Bangkok",
    here: "ตอนนี้สิงโตอยู่กรุงเทพฯ",
    hello: "ยินดีต้อนรับสู่กรุงเทพฯ! ระวังเปียกน้ำนะ",
  },
  id: {
    city: "Yogyakarta",
    zone: "Asia/Jakarta",
    here: "Singa sedang di Yogyakarta",
    hello: "Selamat datang di Yogyakarta! Batiknya baru kering, lho",
  },
};

export const placeOf = ({ id }: Language) => places[id];
export const place = placeOf(language);

// The time on the clocks there, as it is written there
export const timeAt = (item: Language, now: Date) =>
  new Intl.DateTimeFormat(item.id, {
    timeZone: places[item.id].zone,
    hour: "2-digit",
    minute: "2-digit",
    numberingSystem: "latn",
  }).format(now);

// --- The passport ---------------------------------------------------------------
// A stamp for every language the visitor has been to, kept where storage works
const store = "passport";
export function readStamps(): string[] {
  try {
    const kept: unknown = JSON.parse(
      window.localStorage.getItem(store) ?? "[]",
    );
    return Array.isArray(kept)
      ? languages.map(({ id }) => id).filter((id) => kept.includes(id))
      : [];
  } catch {
    return [];
  }
}
// Stamps the page's own language; the stamps, and whether this one is new
function stamp(): { stamps: string[]; fresh: boolean } {
  const before = readStamps();
  if (before.includes(language.id)) return { stamps: before, fresh: false };
  const stamps = languages
    .map(({ id }) => id)
    .filter((id) => id === language.id || before.includes(id));
  try {
    window.localStorage.setItem(store, JSON.stringify(stamps));
  } catch {
    // A visitor without storage keeps the stamp until the page is closed.
  }
  return { stamps, fresh: true };
}
// The visit of whoever is on this page: stamped once, however often asked
let arrival: { stamps: string[]; fresh: boolean } | undefined;
export function arrive() {
  // On the way to the visitor's own language (languages.ts) nobody stops here
  const passing =
    !language.path && (window.__bestLanguage ?? language.id) !== language.id;
  return (arrival ??= passing ? { stamps: [], fresh: false } : stamp());
}
// True once, on the first visit to this city
let greeted = false;
export function freshlyLanded() {
  if (greeted || !arrive().fresh) return false;
  greeted = true;
  return true;
}
// The next city: the first after this one that has no stamp yet
export function nextStop(stamps: readonly string[]): Language {
  const from = languages.indexOf(language);
  const round = languages.map(
    (_, i) => languages[(from + 1 + i) % languages.length],
  );
  return round.find(({ id }) => !stamps.includes(id)) ?? round[0];
}
