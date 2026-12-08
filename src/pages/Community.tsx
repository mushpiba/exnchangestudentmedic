import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeft, Check, ChevronDown, Flag, Heart, Languages, MessageCircle, PenSquare, Search, Star, Trash2, X } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { LOCALES, nativeName } from "../i18n/locales";
import { go, href } from "../app/router";
import { BOARDS, age, community, looksPersonal, type Board, type CommunityApi, type Feed, type Post, type PostSummary } from "../campus/api";
import { Gate } from "../campus/Gate";
import { Chip, Notice } from "../components/ui";
import { SchoolHead } from "../components/SchoolHead";
import { BottomSheet } from "../components/BottomSheet";
import { PreviewNotice } from "../components/PreviewNotice";
import { useFlowMode } from "../components/Flow";
import { useAudience } from "../state/prefs";
import { HOME_COUNTRIES } from "../content/guide/figures";

const FEEDS: Feed[] = ["hot", "all", ...BOARDS];
const boardKey = (b: Feed) => ("community.board." + b) as MessageKey;
const COUNTRY_OPTIONS = ["KR", ...HOME_COUNTRIES];

function countryName(locale: string, country: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(country) ?? country;
  } catch {
    return country;
  }
}

function AuthorTags({ post }: { post: Pick<PostSummary, "authorKind" | "country"> }) {
  const { t, locale } = useI18n();
  return (
    <>
      {post.authorKind && <span className="lang-tag">{t(post.authorKind === "student" ? "community.studentTag" : "community.otherTag")}</span>}
      {post.country && <span className="lang-tag">{countryName(locale, post.country)}</span>}
    </>
  );
}

function useApi() {
  const [api, setApi] = useState<CommunityApi | null>(null);
  useEffect(() => {
    community().then(setApi);
  }, []);
  return api;
}

function Ago({ iso }: { iso: string }) {
  const { t } = useI18n();
  const a = age(iso);
  return <time dateTime={iso}>{t(a.key, { n: a.n })}</time>;
}

// Language filter survives switching boards while the tab is open.
let lastLang = "all";

function Feeds({ feed }: { feed: Feed }) {
  const { t, locale } = useI18n();
  const api = useApi();
  const [posts, setPosts] = useState<PostSummary[] | null>(null);
  const [query, setQuery] = useState("");
  const [lang, setLangState] = useState(lastLang);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const setLang = (l: string) => {
    lastLang = l;
    setLangState(l);
  };
  // My language first, then every other language that has posts here.
  const langs = [locale, ...new Set((posts ?? []).map((p) => p.locale).filter((l) => l !== locale))];
  const shown = posts && lang !== "all" ? posts.filter((p) => p.locale === lang) : posts;
  useEffect(() => {
    if (!api) return;
    let live = true;
    // Wait for a pause in typing before searching.
    const timer = setTimeout(() => {
      setPosts(null);
      setFailed(false);
      api.list(feed, query).then((p) => live && setPosts(p), () => {
        if (live) { setPosts([]); setFailed(true); }
      });
    }, query ? 300 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [api, feed, query, attempt]);
  return (
    <>
      <nav className="boards" aria-label={t("community.board")}>
        {FEEDS.map((f) => (
          <a key={f} href={href("community", f)} aria-current={f === feed ? "page" : undefined}>
            {t(boardKey(f))}
          </a>
        ))}
      </nav>
      <label className="search">
        <Search size={18} aria-hidden />
        <input type="search" name="community-search" autoComplete="off" dir="auto" value={query} placeholder={t("community.search")} aria-label={t("community.search")} onChange={(e) => setQuery(e.target.value)} />
        {query && (
          <button type="button" className="clear" aria-label={t("common.clear")} onClick={() => setQuery("")}>
            <X size={20} aria-hidden />
          </button>
        )}
      </label>
      <div className="feed-toolbar">
        <span>{t("community.langFilter")}</span>
        <button type="button" className="feed-language" onClick={() => setLanguageOpen(true)} aria-haspopup="dialog">
          <Languages size={17} aria-hidden />
          <span lang={lang === "all" ? undefined : lang}>{lang === "all" ? t("community.langAll") : nativeName(lang)}</span>
          <ChevronDown size={16} aria-hidden />
        </button>
      </div>
      {languageOpen && <BottomSheet title={t("community.langFilter")} onClose={() => setLanguageOpen(false)}>
        {(close) => <div className="feed-language-list">
          {[...new Set(["all", ...langs, lang])].map((l) => <button key={l} type="button" aria-pressed={lang === l} lang={l === "all" ? undefined : l} onClick={() => { setLang(l); close(); }}>
            <span>{l === "all" ? t("community.langAll") : nativeName(l)}</span>
            {lang === l && <Check size={20} aria-hidden />}
          </button>)}
        </div>}
      </BottomSheet>}
      {failed ? (
        <div className="feed-empty" role="status"><p>{t("auth.error")}</p><button type="button" onClick={() => setAttempt((n) => n + 1)}>{t("common.retry")}</button></div>
      ) : shown === null ? (
        <div className="feed-loading" role="status" aria-label={t("common.loading")}>
          {[0, 1, 2].map((n) => <div className="feed-skeleton" key={n} aria-hidden><i /><i /><i /></div>)}
        </div>
      ) : shown.length === 0 ? (
        <div className="feed-empty" role="status"><Search size={28} aria-hidden /><p>
          {query.trim()
            ? t("community.searchEmpty")
            : lang !== "all" && posts?.length
              ? t("community.langEmpty")
              : feed === "hot"
                ? t("community.hotEmpty")
                : t("community.empty")}
        </p>{(query || lang !== "all") && <button type="button" onClick={() => { setQuery(""); setLang("all"); }}>{t("common.clear")}</button>}</div>
      ) : (
        <ul className="post-list">
          {shown.map((p) => (
            <li key={p.id}>
              <a href={href("community", "post", p.id)}>
                <span className="post-board">{t(boardKey(p.board))}</span>
                <strong dir="auto">{p.title}</strong>
                <span dir="auto" className="excerpt">
                  {p.excerpt}
                </span>
                <span className="meta">
                  <Ago iso={p.createdAt} />
                  <AuthorTags post={p} />
                  <span className="lang-tag" lang={p.locale}>
                    {nativeName(p.locale)}
                  </span>
                  <span className="counts">
                    <Heart size={14} aria-hidden /> {p.likes}
                    <MessageCircle size={14} aria-hidden /> {p.comments}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <a className="fab" href={href("community", "write") + (BOARDS.includes(feed as Board) ? "?" + feed : "")}>
        <PenSquare aria-hidden /> {t("community.write")}
      </a>
    </>
  );
}

function PostView({ id }: { id: string }) {
  const { t } = useI18n();
  const api = useApi();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [comment, setComment] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [reported, setReported] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => api?.get(id).then(setPost, () => setPost(null));
  useEffect(() => {
    load();
  }, [api, id]);

  async function act(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (post === undefined) return <p className="muted">{t("common.loading")}</p>;
  if (post === null) return <p className="muted">{t("community.empty")}</p>;

  return (
    <article className="post">
      <a className="back" href={href("community", post.board)}>
        <ArrowLeft className="flip" size={18} aria-hidden /> {t(boardKey(post.board))}
      </a>
      <header>
        <h1 dir="auto">{post.title}</h1>
        <span className="who">{post.authorName ?? t("community.anonymous")}</span>
        <span className="meta">
          <AuthorTags post={post} />
          <Ago iso={post.createdAt} /> · {t("community.originalLang", { lang: nativeName(post.locale) })}
        </span>
      </header>
      {post.board === "review" && (post.facility || post.rating) && (
        <dl className="review-meta">
          {post.facility && (
            <>
              <dt>{t("community.facility")}</dt>
              <dd dir="auto">{post.facility}</dd>
            </>
          )}
          {post.langs && post.langs.length > 0 && (
            <>
              <dt>{t("community.langUsed")}</dt>
              <dd>{post.langs.map(nativeName).join(", ")}</dd>
            </>
          )}
          {post.rating && (
            <>
              <dt>{t("community.rating")}</dt>
              <dd aria-label={post.rating + "/5"}>{"★".repeat(post.rating) + "☆".repeat(5 - post.rating)}</dd>
            </>
          )}
        </dl>
      )}
      <p className="body" dir="auto">
        {post.body}
      </p>
      <div className="row post-actions">
        <button type="button" aria-pressed={post.liked} disabled={busy} onClick={() => act(() => api!.like(post.id))}>
          <Heart size={16} aria-hidden fill={post.liked ? "currentColor" : "none"} /> {t("community.like")} {post.likes}
        </button>
        {post.mine ? (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!confirm(t("community.deleteConfirm"))) return;
              await api!.remove(post.id);
              go("community", post.board);
            }}
          >
            <Trash2 size={16} aria-hidden /> {t("community.delete")}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || reported}
            onClick={() => act(() => api!.report(post.id)).then(() => setReported(true))}
          >
            <Flag size={16} aria-hidden /> {reported ? t("community.reported") : t("community.report")}
          </button>
        )}
      </div>

      <section className="thread" aria-label={t("community.comments")}>
        <h2>
          {t("community.comments")} {post.thread.length}
        </h2>
        <ul>
          {post.thread.map((c) => (
            <li key={c.id} className={c.who === "author" ? "by-author" : ""}>
              <span className="who">
                {c.name && c.name !== "me" ? c.name : c.who === "author" ? t("community.author") : t("community.anonN", { n: c.who })}
              </span>
              <p dir="auto">{c.body}</p>
              <span className="meta">
                <Ago iso={c.createdAt} />
                {c.mine ? (
                  <button type="button" className="link" onClick={() => act(() => api!.removeComment(c.id))}>
                    {t("community.delete")}
                  </button>
                ) : (
                  <button type="button" className="link" onClick={() => act(() => api!.report(post.id, c.id))}>
                    {t("community.report")}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        <form
          className="comment-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!comment.trim()) return;
            if (looksPersonal(comment) && !confirm(t("community.piiWarning"))) return;
            act(() => api!.comment(post.id, comment.trim(), anonymous)).then(() => setComment(""));
          }}
        >
          <textarea
            dir="auto"
            maxLength={1000}
            value={comment}
            placeholder={t("community.commentPh")}
            aria-label={t("community.commentPh")}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="row">
            <label className="check">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
              {t("community.anonymous")}
            </label>
            <button className="primary" disabled={busy || !comment.trim()}>
              {t("community.submit")}
            </button>
          </div>
        </form>
      </section>
    </article>
  );
}

type WriteDraft = {
  owner: string; board: Board; title: string; body: string; anonymous: boolean;
  country: string; facility: string; langs: string[]; rating: number;
};

function Write({ draft, owner }: { draft: RefObject<WriteDraft | null>; owner: string }) {
  useFlowMode();
  const { t, locale } = useI18n();
  const api = useApi();
  const audience = useAudience();
  const authorKind = audience === "student" ? "student" : "resident";
  const preset = location.hash.split("?")[1] as Board | undefined;
  const saved = draft.current?.owner === owner ? draft.current : null;
  const [board, setBoard] = useState<Board>(saved?.board ?? (BOARDS.includes(preset as Board) ? preset! : "free"));
  const [title, setTitle] = useState(saved?.title ?? "");
  const [body, setBody] = useState(saved?.body ?? "");
  const [anonymous, setAnonymous] = useState(saved?.anonymous ?? true);
  const [country, setCountry] = useState(saved?.country ?? "");
  const [facility, setFacility] = useState(saved?.facility ?? "");
  const [langs, setLangs] = useState<string[]>(saved?.langs ?? []);
  const [rating, setRating] = useState(saved?.rating ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const dirty = !!(title.trim() || body.trim() || facility.trim() || langs.length || rating || country);
  // Keep an unfinished post when browser Back returns to the board. It stays only
  // in this community screen's memory, never in persistent browser storage.
  useEffect(() => {
    draft.current = { owner, board, title, body, anonymous, country, facility, langs, rating };
  }, [draft, owner, board, title, body, anonymous, country, facility, langs, rating]);
  const discard = () => { draft.current = null; go("community", board); };
  useEffect(() => {
    if (!dirty || busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  async function submit() {
    if (looksPersonal(title + " " + body) && !confirm(t("community.piiWarning"))) return;
    setBusy(true);
    setError("");
    try {
      const id = await api!.create({
        board,
        title: title.trim(),
        body: body.trim(),
        locale,
        anonymous,
        authorKind,
        country: country || undefined,
        ...(board === "review" ? { facility: facility.trim(), langs, rating: rating || undefined } : {}),
      });
      draft.current = null;
      go("community", "post", id);
    } catch {
      setError(t("auth.error"));
      setBusy(false);
    }
  }

  return (
    <form
      className="write"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <header className="write-top">
        <button type="button" className="quiet write-close" aria-label={t("common.close")} disabled={busy} onClick={() => dirty ? setExitOpen(true) : discard()}><X size={24} aria-hidden /></button>
        <h1>{t("community.write")}</h1>
        <button type="submit" className="primary" disabled={busy || !api || !title.trim() || !body.trim()}>{t(busy ? "common.loading" : "community.submit")}</button>
      </header>
      {api?.mode === "preview" && <PreviewNotice />}
      {error && <p role="alert">{error}</p>}
      <label className="write-board">{t("community.board")}
        <select name="board" value={board} onChange={(event) => setBoard(event.target.value as Board)}>
          {BOARDS.map((b) => <option key={b} value={b}>{t(boardKey(b))}</option>)}
        </select>
      </label>
      <textarea className="write-title" name="title" autoComplete="off" rows={2} dir="auto" required maxLength={120} value={title} placeholder={t("community.titlePh")} aria-label={t("community.titlePh")} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="write-body" name="body" dir="auto" required maxLength={3000} value={body} placeholder={t("community.bodyPh")} aria-label={t("community.bodyPh")} onChange={(e) => setBody(e.target.value)} />
      {board === "review" && (
        <details className="write-options">
          <summary>{t("community.board.review")}</summary>
          <input name="facility" autoComplete="off" dir="auto" maxLength={80} value={facility} placeholder={t("community.facility")} aria-label={t("community.facility")} onChange={(e) => setFacility(e.target.value)} />
          <fieldset>
            <legend>{t("community.langUsed")}</legend>
            <div className="choices">
              {LOCALES.map((l) => (
                <Chip key={l.code} lang={l.code} on={langs.includes(l.code)} onClick={() => setLangs(langs.includes(l.code) ? langs.filter((x) => x !== l.code) : [...langs, l.code])}>
                  {l.native}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t("community.rating")}</legend>
            <div className="stars" role="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={n + "/5"} onClick={() => setRating(n)}>
                  <Star fill={n <= rating ? "currentColor" : "none"} aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>
        </details>
      )}
      <details className="write-rules">
        <summary>{t("community.rulesTitle")}</summary>
        <ul><li>{t("community.rule1")}</li><li>{t("community.rule2")}</li><li>{t("community.rule3")}</li></ul>
      </details>
      <label className="check">
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
        {t("community.anonymous")}
      </label>
      <p className="muted"><AuthorTags post={{ authorKind }} /> {t("community.authorTagHint")}</p>
      <label>
        {t("community.shareCountry")}
        <select value={country} onChange={(event) => setCountry(event.target.value)}>
          <option value="">{t("community.hideCountry")}</option>
          {COUNTRY_OPTIONS.map((code) => <option key={code} value={code}>{countryName(locale, code)}</option>)}
        </select>
      </label>
      {exitOpen && <BottomSheet title={t("community.discardDraft")} onClose={() => setExitOpen(false)}>
        {(close) => <div className="actions">
          <button type="button" onClick={close}>{t("common.cancel")}</button>
          <button type="button" className="primary" onClick={discard}>{t("common.close")}</button>
        </div>}
      </BottomSheet>}
    </form>
  );
}

export function Community({ route, hasSchool }: { route: string[]; hasSchool: boolean }) {
  const { t } = useI18n();
  const audience = useAudience();
  const draft = useRef<WriteDraft | null>(null);
  const [head, id] = route;
  const feed = (FEEDS.includes(head as Feed) ? head : "all") as Feed;
  return (
    <section className="community">
      {head !== "post" && head !== "write" && (
        <>
          {hasSchool ? (
            <><SchoolHead current="board" /><p className="muted">{t("community.intro")}</p></>
          ) : (
            <div className="school-name">
              <h1>{t("school.board")}</h1>
              {audience === "student" && <a className="school-change" href={href("welcome", "school")}>{t("school.change")}</a>}
            </div>
          )}
          {!hasSchool && audience === "student" && <a className="button" href={href("school", "buddy")}>{t("buddy.board")}</a>}
        </>
      )}
      <Gate previewNotice={head !== "write"}>
        {(member) =>
          head === "post" && id ? <PostView id={id} /> : head === "write" ? <Write key={member?.id ?? "preview"} draft={draft} owner={member ? member.campus + ":" + member.id : "preview"} /> : <Feeds feed={feed} />
        }
      </Gate>
      {head === "write" && <Notice>{t("community.rule3")}</Notice>}
    </section>
  );
}
