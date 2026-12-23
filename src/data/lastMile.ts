import { t } from "../i18n";
import { tracks } from "./profile";

// 「我的人生最後一哩路」(/last-mile/): Leonard's dream, in his words
// (2026-10-02), to turn the people, things and moments around him into songs,
// and his hope that these stories and memories become classics that keep
// being sung. Each stop is someone on that road; `songs` counts the songs
// already written for them. A stop with no songs yet stands on the road as a
// rest, and turns into notes as soon as its count goes up, so finishing a song
// only needs this number changed. `story` is a line about what the song is
// for: wishes and intentions only, never a memory or a fact he has not shared,
// so he can rewrite any of them in his own words. `listen` links the finished
// songs that are already out, as Leonard matched them (2026-10-02, 2026-10-24).
export type MileListen = {
  title: string;
  url: string;
  on: "Spotify" | "YouTube";
};

export type MileStop = {
  who: string;
  songs: number;
  story: string;
  note?: string;
  listen?: MileListen[];
};

// A song from the Spotify catalogue in profile.ts, by title (a typo fails the
// build instead of shipping a dead link).
function spotify(title: string): MileListen {
  const track = tracks.find((item) => item.title === title);
  if (!track) throw new Error(`No Spotify track called ${title}`);
  return {
    title: track.title,
    url: `https://open.spotify.com/track/${track.id}`,
    on: "Spotify",
  };
}

export const mileStops: MileStop[] = [
  {
    who: t("老婆"),
    songs: 3,
    story: t("把我們一起走過的日常，寫成只屬於我們的旋律。"),
    listen: [spotify("Aurora in July")],
  },
  {
    who: t("小孩"),
    songs: 4,
    story: t("看著你們長大的每一天，我都想用歌記下來。"),
    note: t("其中一首是小孩們的 RAP 團體歌"),
    listen: [
      spotify("Aurora in July"),
      spotify("Baby RAP"),
      spotify("賴沛小蘋果"),
      spotify("歡迎光臨，小孩"),
    ],
  },
  {
    who: t("eGroup 團隊・James"),
    songs: 1,
    story: t("工作路上並肩的夥伴，也值得一首歌。"),
    listen: [
      {
        title: "James之歌",
        url: "https://www.youtube.com/watch?v=cLasHwXHVpE",
        on: "YouTube",
      },
    ],
  },
  {
    who: t("eGroup 團隊・Ivy"),
    songs: 1,
    story: t("把生日的祝福寫成歌，送給同一個團隊的你。"),
    listen: [
      {
        title: "IVY 生日快樂MV",
        url: "https://www.youtube.com/watch?v=Sq1yCRfcBmI",
        on: "YouTube",
      },
    ],
  },
  {
    who: t("爺爺奶奶"),
    songs: 0,
    story: t("把爺爺奶奶的故事寫成歌，讓下一代也能接著唱。"),
  },
  {
    who: t("阿公阿嬤"),
    songs: 0,
    story: t("阿公阿嬤的聲音與叮嚀，想好好收進旋律裡。"),
  },
  {
    who: t("爸爸媽媽"),
    songs: 0,
    story: t("把說不出口的謝謝，唱給爸爸媽媽聽。"),
  },
  {
    who: t("媽媽那邊的姨丈、阿姨們"),
    songs: 0,
    story: t("媽媽那邊的大家庭，每個人都有一段值得唱的故事。"),
  },
  {
    who: t("媽媽那邊同一輩的\u200b表兄弟姊妹"), // a line may end there
    songs: 0,
    story: t("同一輩的我們，想用一首歌把大家唱在一起。"),
  },
  {
    who: t("爸爸那邊的姑姑、大伯們"),
    songs: 0,
    story: t("爸爸那邊的長輩們，也都在我的故事裡。"),
  },
  {
    who: t("eGroup 團隊"),
    songs: 0,
    story: t("從寫給一個人的歌，寫成整個團隊一起唱的歌。"),
  },
  {
    who: t("高中同學"),
    songs: 1,
    story: t("青春的那幾年，想用一首歌找回來。"),
    listen: [
      {
        title: "展翅 - 高98甲，我們巔峰見",
        url: "https://www.youtube.com/watch?v=w-iRX68osZo",
        on: "YouTube",
      },
    ],
  },
  {
    who: t("大學同學"),
    songs: 0,
    story: t("大學的我們，值得一首能一起合唱的歌。"),
  },
];

// Under the film's title, in Leonard's words (2026-10-02): the last mile is
// the dream of a lifetime, not the end of one.
export const mileSubtitle = t("一輩子要完成的夢想");

// Spoken while the camera flies in; the last line is Leonard's own wish.
export const mileProlog = [
  t("有些人，陪我走了很長的路；"),
  t("有些事，在心裡放了很久。"),
  t("我想把他們都寫成歌——"),
  t("讓回憶有旋律，讓故事被傳唱。"),
];
export const mileWish = t("我希望我做出來的故事與回憶，能成為經典，持續詠唱。");

export const mileSongs = mileStops.reduce((sum, stop) => sum + stop.songs, 0);
export const mileRests = mileStops.filter((stop) => stop.songs === 0).length;
