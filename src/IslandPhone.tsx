import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { track } from "./analytics";
import {
  matches,
  posts,
  puns,
  punShelves,
  punTitles,
  questions,
  residents,
} from "./data/islandPhone";
import type { Post, Pun, Resident } from "./data/islandPhone";
import { withEmoji } from "./emoji";

// 「島民機」 (data/islandPhone.ts): the residents' phone over the island stage,
// with their feed, the pun collection and the resident test. Loaded only when
// somebody opens it, and only on the Traditional Chinese pages.

export type PhoneTab = "feed" | "puns" | "test";
const tabs: readonly { id: PhoneTab; name: string }[] = [
  { id: "feed", name: "島脆" },
  { id: "puns", name: "諧音梗" },
  { id: "test", name: "你是誰" },
];
const base = import.meta.env.BASE_URL;

// Collected puns and liked posts, kept in this browser where storage works.
const store = "lai-islands-phone";
type Saved = { puns: string[]; likes: string[] };
const load = (): Saved => {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(store) ?? "");
    const list = (key: string) => {
      const value = (saved as Record<string, unknown> | null)?.[key];
      return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
    };
    const known = new Set(puns.map(({ a }) => a));
    return {
      puns: list("puns").filter((a) => known.has(a)),
      likes: list("likes"),
    };
  } catch {
    return { puns: [], likes: [] };
  }
};
const save = (value: Saved) => {
  try {
    window.localStorage.setItem(store, JSON.stringify(value));
  } catch {
    // Private mode or blocked storage: the jokes are there to hear again.
  }
};

const Face = ({ who }: { who: Resident }) => (
  <img
    className="isl-face"
    src={`${base}images/islands/${who}.webp`}
    alt=""
    width="96"
    height="96"
    loading="lazy"
    decoding="async"
  />
);

const titleOf = (count: number) =>
  punTitles.reduce((best, [from, name]) => (count >= from ? name : best), "");
const pick = (found: readonly string[], not?: Pun) => {
  const fresh = puns.filter((pun) => !found.includes(pun.a) && pun !== not);
  const from = fresh.length ? fresh : puns.filter((pun) => pun !== not);
  return from[Math.floor(Math.random() * from.length)];
};
// On to what a press has changed: its button is gone by then, or far below
const goOn = (to: HTMLElement | null) => {
  to?.focus({ preventScroll: true });
  to?.closest(".isl-phone-page")?.scrollTo({ top: 0 });
};
const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

type Props = {
  tab: PhoneTab;
  // Counts the bottles picked up: each one brings a new pun
  bottle: number;
  setTab: (tab: PhoneTab) => void;
  close: () => void;
  go: (to: Post["go"]) => void;
  mood: (kind: "cold" | "cheer" | "party") => void;
};

export default function IslandPhone(props: Props) {
  const { tab, bottle, setTab, close } = props;
  const [saved, setSaved] = useState(load);
  const head = useRef<HTMLHeadingElement>(null);
  const keep = (next: Saved) => {
    setSaved(next);
    save(next);
  };
  useEffect(() => {
    head.current?.focus({ preventScroll: true });
  }, []);

  const onTabs = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex(({ id }) => id === tab);
    const to = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setTab(tabs[to].id);
    event.currentTarget
      .querySelectorAll<HTMLElement>('[role="tab"]')
      .item(to)
      .focus();
  };
  return (
    <div
      className="isl-phone"
      role="dialog"
      aria-labelledby="isl-phone-title"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        close();
      }}
    >
      <div className="isl-phone-head">
        <h3 id="isl-phone-title" ref={head} tabIndex={-1}>
          島民機
        </h3>
        <button
          type="button"
          className="isl-phone-close"
          aria-label="收起島民機"
          onClick={close}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div
        className="isl-phone-tabs"
        role="tablist"
        aria-label="島民機的 App"
        onKeyDown={onTabs}
      >
        {tabs.map(({ id, name }) => (
          <button
            type="button"
            role="tab"
            key={id}
            id={`isl-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="isl-phone-page"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        className="isl-phone-page"
        id="isl-phone-page"
        role="tabpanel"
        aria-labelledby={`isl-tab-${tab}`}
        key={tab}
      >
        {tab === "feed" ? (
          <Feed {...props} saved={saved} keep={keep} />
        ) : tab === "puns" ? (
          <Puns {...props} key={bottle} saved={saved} keep={keep} />
        ) : (
          <Test {...props} />
        )}
      </div>
    </div>
  );
}

type Page = Props & { saved: Saved; keep: (next: Saved) => void };

function Feed({ saved, keep, go }: Page) {
  // A different post on top each time
  const list = useMemo(() => {
    const from = Math.floor(Math.random() * posts.length);
    return [...posts.slice(from), ...posts.slice(0, from)];
  }, []);
  const [checked, setChecked] = useState<Post | null>(null);
  const [copied, setCopied] = useState<Post | null>(null);
  return (
    <>
      <p className="isl-phone-note">
        島上動物的社群。劇情是演的，按「我要驗牌」看真的。
      </p>
      <ul className="isl-feed">
        {list.map((post) => {
          const key = post.text.slice(0, 12);
          const liked = saved.likes.includes(key);
          const { name, handle } = residents[post.by];
          return (
            <li key={key}>
              <article aria-label={`${name}的貼文`}>
                <div className="isl-post-by">
                  <Face who={post.by} />
                  <p>
                    <b>{name}</b>
                    {/* A long one goes on in the next line after a "_" */}
                    <small lang="en">
                      @
                      {handle.split("_").map((part, i) => (
                        <Fragment key={i}>
                          {i > 0 && "_"}
                          {i > 0 && <wbr />}
                          {part}
                        </Fragment>
                      ))}
                    </small>
                  </p>
                </div>
                <p className="isl-post-text">{post.text}</p>
                <ul className="isl-replies" aria-label="留言">
                  {post.replies.map(([by, text]) => (
                    <li key={text}>
                      <Face who={by} />
                      <p>
                        <b>{residents[by].name}</b> {text}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="isl-post-acts">
                  <button
                    type="button"
                    aria-pressed={liked}
                    onClick={() =>
                      keep({
                        ...saved,
                        likes: liked
                          ? saved.likes.filter((item) => item !== key)
                          : [...saved.likes, key],
                      })
                    }
                  >
                    <span aria-hidden="true">
                      {withEmoji(liked ? "❤️" : "🤍")}
                    </span>{" "}
                    讚
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copy(
                        `${name}：${post.text}\n\nhttps://laitaiyuan.github.io/#islands`,
                      ).then((done) => setCopied(done ? post : null))
                    }
                  >
                    <span aria-hidden="true">{withEmoji("📋")}</span>{" "}
                    <span aria-live="polite">
                      {copied === post ? "複製好了" : "留友看"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-expanded={checked === post}
                    onClick={() => {
                      setChecked(checked === post ? null : post);
                      track("island/phone/fact", "島脆：我要驗牌");
                    }}
                  >
                    <span aria-hidden="true">{withEmoji("🃏")}</span> 我要驗牌
                  </button>
                </div>
                {checked === post && (
                  <p className="isl-fact">
                    <b>牌沒有問題：</b>
                    {post.fact}
                  </p>
                )}
                <button
                  type="button"
                  className="isl-go"
                  onClick={() => go(post.go)}
                >
                  去現場：{post.go.name} <span aria-hidden="true">→</span>
                </button>
              </article>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Puns({ saved, keep, mood }: Page) {
  const [pun, setPun] = useState(() => pick(saved.puns));
  const [open, setOpen] = useState(false);
  // The room's temperature: every 「好冷」 takes three degrees off
  const [heat, setHeat] = useState(26);
  const [said, setSaid] = useState("");
  const count = saved.puns.length;
  const question = useRef<HTMLParagraphElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  const show = (next: Pun, at: boolean) => {
    flushSync(() => {
      setPun(next);
      setOpen(at);
      setSaid("");
    });
    goOn(question.current);
  };
  const reveal = () => {
    flushSync(() => setOpen(true));
    goOn(answer.current);
    if (saved.puns.includes(pun.a)) return;
    const next = [...saved.puns, pun.a];
    keep({ ...saved, puns: next });
    if (next.length === puns.length) {
      mood("party");
      track("island/phone/all", "諧音梗全部收集");
    }
  };
  return (
    <>
      <div
        className="isl-pun-card"
        data-open={open ? "" : undefined}
        data-cold={heat <= 14 ? "" : undefined}
      >
        <p className="isl-pun-heat">
          <span aria-hidden="true">{withEmoji("🌡️")}</span> 現場氣溫 {heat}°C
        </p>
        <p className="isl-pun-q" ref={question} tabIndex={-1}>
          {pun.q}
        </p>
        {open && (
          <p className="isl-pun-a" ref={answer} tabIndex={-1}>
            {pun.a}
            {!pun.a.includes(pun.real) && <small>（{pun.real}）</small>}
          </p>
        )}
        {open ? (
          <div className="isl-pun-acts">
            <button
              type="button"
              onClick={() => {
                const next = heat - 3;
                setHeat(next);
                setSaid(
                  next < 0
                    ? "零度以下了，島主正在找外套。"
                    : `好冷，降到 ${next}°C，島上下雪了。`,
                );
                mood("cold");
              }}
            >
              <span aria-hidden="true">{withEmoji("🥶")}</span> 好冷
            </button>
            <button
              type="button"
              onClick={() => {
                const next = Math.min(36, heat + 2);
                setHeat(next);
                setSaid(`謝謝捧場，回溫到 ${next}°C，大家跳起來了。`);
                mood("cheer");
              }}
            >
              <span aria-hidden="true">{withEmoji("😂")}</span> 笑死
            </button>
          </div>
        ) : (
          <button type="button" className="isl-pun-open" onClick={reveal}>
            掀開答案
          </button>
        )}
        <p className="isl-pun-said" role="status">
          {said}
        </p>
        <button
          type="button"
          className="isl-go"
          onClick={() => show(pick(saved.puns, pun), false)}
        >
          再來一瓶 <span aria-hidden="true">{withEmoji("🍾")}</span>
        </button>
      </div>
      <div className="isl-pun-score">
        <p>
          <b>{titleOf(count)}</b> 收集 {count}/{puns.length}
        </p>
        <progress max={puns.length} value={count} aria-label="收集進度" />
      </div>
      {punShelves.map((shelf) => (
        <section key={shelf.name} className="isl-shelf">
          <h4>
            {shelf.name}{" "}
            <small>
              {shelf.puns.filter(({ a }) => saved.puns.includes(a)).length}/
              {shelf.puns.length}
            </small>
          </h4>
          <ul>
            {shelf.puns.map((item) => {
              const known = saved.puns.includes(item.a);
              return (
                <li key={item.a}>
                  <button
                    type="button"
                    data-known={known ? "" : undefined}
                    aria-current={item === pun ? "true" : undefined}
                    onClick={() => show(item, known)}
                  >
                    {known ? item.a : item.q}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function Test({ go }: Props) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const step = answers.length;
  const top = useRef<HTMLParagraphElement>(null);
  const turn = (next: number[]) => {
    flushSync(() => setAnswers(next));
    goOn(top.current);
  };
  if (step < questions.length) {
    const { q, options } = questions[step];
    return (
      <div className="isl-test">
        <p className="isl-phone-note">
          三題，測出你是哪一位島民。沒有科學根據，但有動物。
        </p>
        <p className="isl-test-q" ref={top} tabIndex={-1}>
          <small>
            第 {step + 1} 題，共 {questions.length} 題
          </small>
          {q}
        </p>
        {options.map((option, k) => (
          <button
            type="button"
            key={option}
            onClick={() => turn([...answers, k])}
          >
            {option}
          </button>
        ))}
      </div>
    );
  }
  const match = matches[answers.reduce((sum, bit) => sum * 2 + bit, 0)];
  return (
    <div className="isl-test isl-test-end">
      <Face who={match.by} />
      <p className="isl-test-q" ref={top} tabIndex={-1}>
        <small>你是這座島的</small>
        {match.title}
      </p>
      <p>{match.text}</p>
      <button type="button" className="isl-go" onClick={() => go(match.go)}>
        去你的地盤：{match.go.name} <span aria-hidden="true">→</span>
      </button>
      <button
        type="button"
        onClick={() =>
          void copy(
            `我在 LAI 島是「${match.title}」。${match.text}\n換你測：https://laitaiyuan.github.io/#islands`,
          ).then(setCopied)
        }
      >
        <span aria-live="polite">
          {copied ? "複製好了，去貼吧" : "複製結果，留友看"}
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          setCopied(false);
          turn([]);
        }}
      >
        再測一次
      </button>
    </div>
  );
}
