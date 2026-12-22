import type { Language } from "../languages";
import type { Country } from "./stage";

// Where the lion's desk stands in each language. One small download each, asked
// for together with the 3D world itself.
const countries: Record<string, () => Promise<{ default: Country }>> = {
  "zh-Hant": () => import("./zh-Hant"),
  "zh-Hans": () => import("./zh-Hans"),
  en: () => import("./en"),
  ja: () => import("./ja"),
  ko: () => import("./ko"),
  fr: () => import("./fr"),
  de: () => import("./de"),
  es: () => import("./es"),
  pt: () => import("./pt"),
  ru: () => import("./ru"),
  ar: () => import("./ar"),
  vi: () => import("./vi"),
  th: () => import("./th"),
  id: () => import("./id"),
};

// Its signs are painted once, so their lettering has to be there before: the
// parts of the font with letters of these scripts. Where it takes too long they
// are painted in the next best font.
const lettering = ({ display }: Language) =>
  Promise.race([
    document.fonts.load(
      `1em "${display.split(":")[0]}"`,
      "Aé Яя Ạơ أب กข 가 獅",
    ),
    new Promise((done) => setTimeout(done, 1500)),
  ]).catch(() => undefined);

export async function visit(language: Language): Promise<Country> {
  const [country] = await Promise.all([
    countries[language.id](),
    lettering(language),
  ]);
  return country.default;
}
