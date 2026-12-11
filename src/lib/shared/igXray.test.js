// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  XRAY_ID, XRAY_TYPICAL_GAP_MS, XRAY_TYPICAL_PAUSE_MS, XRAY_TYPICAL_PER_HOUR, XRAY_TYPICAL_TTL_MS, fmtMultiple, fmtXrayCount, syncXrayPanel,
  xrayFromPage, xrayMultiple, xrayPanelHTML, xrayTypicalAnswer, xrayTypicalDone, xrayTypicalFromReels, xrayTypicalNext, xrayVerdict,
} from "./igXray.js";

const D = 86400;
// 2026-12-06 20:00 GMT-3
const NOW = Date.UTC(2026, 11, 6, 23, 0, 0) / 1000;
let n = 0;
const post = (daysAgo, views, extra = {}) => ({
  id: `p${++n}`, code: `c${n}`, createdAt: NOW - daysAgo * D, mediaType: "video", views,
  likes: views == null ? null : Math.round(views / 20), comments: 0, durationS: null, pinned: false, paid: null, thumbUrl: null, ...extra,
});

afterEach(() => {
  document.body.innerHTML = "";
  document.getElementById("fbw-xray-style")?.remove();
});

describe("formatting", () => {
  it("writes multiples and counts the pt-BR way", () => {
    expect(fmtMultiple(6.24)).toBe("6,2×");
    expect(fmtMultiple(28.4)).toBe("28×");
    expect(xrayMultiple(3000, 1000)).toBe(3);
    expect(xrayMultiple(3000, null)).toBeNull();
    expect(fmtXrayCount(940)).toBe("940");
    expect(fmtXrayCount(3227)).toBe("3,2 mil");
    expect(fmtXrayCount(30976)).toBe("31 mil");
    expect(fmtXrayCount(1318597)).toBe("1,32 mi");
    expect(fmtXrayCount(2000000)).toBe("2 mi");
  });
});

describe("xrayFromPage — the hub's definitions on the page's posts", () => {
  it("typical = median of 30 days' videos without pinned or paid; engagement; rhythm", () => {
    const x = xrayFromPage([
      post(1, 100), post(2, 200), post(3, 300), post(4, 400), post(5, 500),
      post(6, 1e6, { pinned: true }), post(7, 1e6, { paid: true }), post(40, 1e6), post(8, 9e6, { mediaType: "photo" }),
    ], NOW);
    expect(x.typical).toBe(300);
    expect(x.engagement).toBeCloseTo(5, 1);
    expect(x.perWeek).toBeCloseTo(8 / (30 / 7));
    expect(x.followers).toBeNull();
    expect(x.gained).toBeNull();
  });
  it("says nothing under 5 videos", () => {
    const x = xrayFromPage([post(1, 100), post(2, 200), post(3, 300), post(4, 400)], NOW);
    expect(x.typical).toBeNull();
    expect(x.hits.every((h) => h.multiple === null)).toBe(true);
  });
  it("trend needs 20 reels with 3+ days; hits are the week's top 3", () => {
    const posts = [post(1, 3000, { thumbUrl: "https://x/t.jpg" }), post(2, 50)];
    for (let i = 0; i < 10; i++) posts.push(post(3 + i, 100));
    for (let i = 0; i < 10; i++) posts.push(post(13 + i, 300));
    const x = xrayFromPage(posts, NOW);
    expect(x.trend).toEqual({ recent: 100, earlier: 300 });
    expect(xrayFromPage(posts.slice(0, 21), NOW).trend).toBeNull();
    expect(x.hits.map((h) => h.views)).toEqual([3000, 100, 100]);
    expect(x.hits[0].thumb).toBe("https://x/t.jpg");
  });
  it("buckets durations and reads the hour in GMT-3", () => {
    const x = xrayFromPage([post(1, 10, { durationS: 30 }), post(2, 30, { durationS: 59.9 }), post(3, 500, { durationS: 125 }),
      post(0, 7, { createdAt: Date.UTC(2026, 11, 6, 2, 30) / 1000 })], NOW);
    expect(x.durations.map((b) => [b.posts, b.median])).toEqual([[2, 20], [0, null], [0, null], [1, 500], [0, null]]);
    expect(x.hours[23]).toEqual({ hour: 23, posts: 1, median: 7 });
  });
});

const tracked = (extra = {}) => ({
  at: NOW * 1000,
  followers: { now: 30976, weekAgo: 21831, series: [{ day: "2026-11-20", followers: 20000 }, { day: "2026-12-06", followers: 30976 }] },
  gained: { days: Array.from({ length: 21 }, (_, i) => ({ day: `2026-11-${String(16 + i).padStart(2, "0")}`.replace("2026-11-31", "2026-12-01"), views: i === 5 ? null : 1000 * i })), week: 1318597, prevWeek: 2313459 },
  typical: 3227, engagement: 5.1, perWeek: 20.07, trend: { recent: 5849.5, earlier: 5048 },
  hits: [{ id: "1", code: "ABC", createdAt: NOW - D, views: 20000, multiple: 6.2, durationS: 75, engagement: 4, thumb: "data:image/jpeg;base64,xx" }],
  durations: [{ label: "até 1:00", from: 0, to: 60, posts: 6, median: 3000 }, { label: "1:00–1:30", from: 60, to: 90, posts: 5, median: 1500 },
    { label: "1:30–2:00", from: 90, to: 120, posts: 1, median: 900 }, { label: "2:00–2:30", from: 120, to: 150, posts: 0, median: null }, { label: "2:30+", from: 150, to: null, posts: 0, median: null }],
  hours: Array.from({ length: 24 }, (_, hour) => ({ hour, posts: hour === 9 ? 4 : hour === 20 ? 3 : 0, median: hour === 9 ? 5000 : hour === 20 ? 2000 : null })),
  bench: [{ key: "medianViews", value: 3227, percentile: 62, nicheMedian: 2100, accounts: 77 }],
  ...extra,
});

describe("xrayVerdict", () => {
  it("names followers and reels by rule", () => {
    const v = xrayVerdict(tracked(), true);
    expect(v.head).toBe("Seguidores em alta, reels esfriando."); // views gained −43% outweighs the +16% trend
    expect(v.body).toContain("+9.145 seguidores na semana");
    expect(v.body).toContain("as views ganhas caíram 43%");
    expect(v.body).toContain("renderam 16% mais");
  });
  it("page-only: counts the week's reels, compares it with 30 days, and says when the week is not all loaded", () => {
    const posts = [post(1, 900), post(2, 1100), post(9, 400), post(10, 500), post(11, 600), post(12, 300), post(13, 200)];
    const v = xrayVerdict(xrayFromPage(posts, NOW), false);
    expect(v.head).toBe("2 reels nos últimos 7 dias.");
    expect(v.body).toBe("O reel típico da semana ficou 100% acima do dos 30 dias."); // 1000 vs 500
    expect(xrayVerdict(xrayFromPage([post(1, 10)], NOW), false).body).toContain("role a grade");
    expect(xrayVerdict(xrayFromPage([], NOW), false).head).toBe("Nenhum reel nos últimos 7 dias.");
  });
});

describe("xrayPanelHTML", () => {
  it("tracked: 21 days of points or gaps, followers line, pt-BR numbers, the hub link", () => {
    const html = xrayPanelHTML({ mode: "tracked", key: "nasa", data: tracked(), hubUrl: "https://hub.test/" });
    const box = document.createElement("div");
    box.innerHTML = html;
    expect(box.querySelectorAll(".fx-pt").length + box.querySelectorAll(".fx-miss").length).toBe(21);
    expect(box.querySelector(".fx-aln")).not.toBeNull(); // the curve skips the missing day
    expect(box.querySelectorAll(".fx-miss")).toHaveLength(1);
    expect(box.querySelector(".fx-ln")).not.toBeNull();
    expect(html).toContain("30.976");
    expect(html).toContain("3,2 mil");
    expect(html).toContain("5,1%");
    expect(html).toContain("6,2×");
    expect(box.querySelector(".fx-foot a").getAttribute("href")).toBe("https://hub.test/#spy/perfis");
    expect(html).not.toContain("Acompanhar perfil");
    expect(box.querySelector(".fx-dur.fx-best span").textContent).toBe("até 1:00");
    expect(html).toContain("Melhor hora: <b>9h</b>");
    // No /reel/ link in the panel: grid scanners would take it for a tile and badge it.
    expect(box.querySelector('a[href*="/reel/"], a[href*="/p/"]')).toBeNull();
    expect(box.querySelector('.fx-hit[data-fx-act="open"]').dataset.fxCode).toBe("ABC");
  });
  it("tracked with one reading day: no chart, a note instead, no crash", () => {
    const html = xrayPanelHTML({ mode: "tracked", key: "nasa", data: tracked({ gained: null, followers: { now: 10, weekAgo: null, series: [] } }), hubUrl: "" });
    expect(html).not.toContain("fx-pt");
    expect(html).toContain("depois da segunda leitura");
  });
  it("page: the week's numbers, one point per reel of the week, the follow button on top", () => {
    const posts = [post(1, 3000, { likes: 300 }), post(2, 1000), post(3, 1000), post(4, 1000), post(5, 1000), post(9, 1000), post(20, 7, { pinned: true })];
    const data = xrayFromPage(posts, NOW, 10000);
    expect(data.week).toMatchObject({ posts: 5, views: 7000, median: 1000, followers: 10000, reach: 0.1, complete: true });
    expect(data.week.reels.map((r) => r.views)).toEqual([1000, 1000, 1000, 1000, 3000]); // oldest first
    const html = xrayPanelHTML({ mode: "page", key: "nasa", data, hubUrl: "" });
    const box = document.createElement("div");
    box.innerHTML = html;
    expect(box.querySelectorAll(".fx-pt")).toHaveLength(5);
    expect(box.querySelectorAll(".fx-pthot")).toHaveLength(1); // 3000 = 3× the typical 1000
    expect(box.querySelector(".fx-labhot").textContent).toBe("3 mil · 3,0×");
    expect(box.querySelector(".fx-typ")).not.toBeNull();
    expect(box.querySelector(".fx-top [data-fx-act=follow]")).not.toBeNull();
    expect(html).toContain("Views · 7 dias");
    expect(html).toContain("7 mil");
    expect(html).toContain(">10%<");
    expect(html).toContain("de 10 mil seguidores");
    expect(html).toContain("Engajamento · 7 dias");
    expect(html).not.toContain("fx-miss");
  });
  it("page: without followers or reels loaded, it says so instead of a number", () => {
    const html = xrayPanelHTML({ mode: "page", key: "nasa", data: xrayFromPage([], NOW), hubUrl: "" });
    expect(html).toContain("Seguidores ainda não lidos");
    expect(html).toContain("Nenhum reel nos últimos 7 dias entre os que a página carregou.");
    expect(html).not.toContain("últimos 0");
  });
  it("page: a profile with no reel this week shows its latest reels instead of blanks", () => {
    // big_moneyowner, 07/12: newest reel 29 days old, the rest two months back.
    const posts = [post(29, 4000), post(60, 1000), post(61, 2000), post(62, 3000), post(63, 5000), post(64, 6000), post(400, 7, { pinned: true })];
    const data = xrayFromPage(posts, NOW, 10000);
    expect(data.week).toMatchObject({ span: "last", views: 21000, median: 3500, reach: 0.35 });
    expect(data.week.reels.map((r) => r.views)).toEqual([6000, 5000, 3000, 2000, 1000, 4000]); // oldest first
    expect(data).toMatchObject({ typicalSpan: "last", typical: 3500 });
    expect(data.hits.map((h) => h.views)).toEqual([6000, 5000, 4000]);
    const html = xrayPanelHTML({ mode: "page", key: "nasa", data, hubUrl: "" });
    const box = document.createElement("div");
    box.innerHTML = html;
    expect(box.querySelectorAll(".fx-pt")).toHaveLength(6);
    expect(box.querySelectorAll(".fx-hit")).toHaveLength(3);
    expect(html).toContain("o último saiu em");
    expect(html).toContain("há 29 dias");
    expect(html).toContain("Views · últimos 6 reels");
    expect(html).toContain("Mediana dos últimos reels");
    expect(html).toContain("Últimos 6 reels que a página carregou");
    expect(html).not.toContain("Nenhum reel nos últimos 7 dias entre");
  });
  it("page: the follow button says where the save is", () => {
    const data = xrayFromPage([], NOW);
    expect(xrayPanelHTML({ mode: "page", key: "k", data, follow: "saving" })).toContain('disabled>Salvando…');
    expect(xrayPanelHTML({ mode: "page", key: "k", data, follow: "saved" })).toContain("Acompanhado · números amanhã");
    expect(xrayPanelHTML({ mode: "page", key: "k", data, follow: "error" })).toContain('data-fx-act="follow">Não salvou');
  });
});

describe("syncXrayPanel", () => {
  const page = () => { document.body.innerHTML = "<main><div><header><b>nasa</b></header><div class=\"tabs\"></div></div></main>"; };
  const view = { mode: "page", key: "nasa", data: xrayFromPage([], NOW), hubUrl: "" };

  it("keeps one panel right after the header and passes its clicks on", () => {
    page();
    const got = [];
    const panel = syncXrayPanel(document, view, { onAction: (a) => got.push(a) });
    syncXrayPanel(document, view, { onAction: (a) => got.push(a) });
    expect(document.querySelectorAll(`#${XRAY_ID}`)).toHaveLength(1);
    expect(document.querySelector("header").nextElementSibling).toBe(panel);
    panel.querySelector('[data-fx-act="follow"]').click();
    expect(got).toEqual(["follow"]);
    syncXrayPanel(document, { ...view, data: xrayFromPage([post(1, 100, { code: "XYZ" })], NOW) }, { onAction: (a, el) => got.push(`${a}:${el.dataset.fxCode}`) });
    panel.querySelector('.fx-ch .fx-pt').dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(got.at(-1)).toBe("open:XYZ");
  });
  it("rewrites only on a change, follows the collapsed state and leaves with no view", () => {
    page();
    const panel = syncXrayPanel(document, view);
    const first = panel.firstElementChild;
    syncXrayPanel(document, view, { min: true });
    expect(panel.firstElementChild).toBe(first);
    expect(panel.dataset.min).toBe("1");
    syncXrayPanel(document, { ...view, key: "other" });
    expect(panel.dataset.key).toBe("other");
    syncXrayPanel(document, null);
    expect(document.getElementById(XRAY_ID)).toBeNull();
  });
});

describe("typical for any creator (1.55)", () => {
  const media = (views, extra = {}) => ({ node: { media: { code: `r${++n}`, play_count: views, ...extra } } });
  const answer = (edges) => JSON.stringify({ data: { fetch__XDTUserDict: { clips_connection: { edges } } }, status: "ok" });

  it("is the median of the first page's views, without pinned, paid or zero-view reels", () => {
    const data = JSON.parse(answer([
      media(9e6, { clips_tab_pinned_user_ids: ["1"] }), media(8e6, { is_paid_partnership: true }),
      media(0), media(100), media(300), media(200), media(null, { video_view_count: 400 }),
    ])).data;
    expect(xrayTypicalFromReels(data)).toEqual({ typical: 250, n: 4 });
    expect(xrayTypicalFromReels({ xdt_api__v1__clips__user__connection_v2: { edges: [media(10), media(30)] } })).toEqual({ typical: 20, n: 2 });
    expect(xrayTypicalFromReels({})).toEqual({ typical: null, n: 0 });
  });

  it("reads the answer: data, a push-back, an error, nothing sent", () => {
    expect(xrayTypicalAnswer({ status: 200, text: "for (;;);" + answer([media(5), media(7), media(9)]) })).toEqual({ kind: "ok", typical: 7, n: 3 });
    expect(xrayTypicalAnswer({ status: 429, text: "" }).kind).toBe("blocked");
    expect(xrayTypicalAnswer({ status: 200, url: "https://www.instagram.com/accounts/login/", text: "<html>" }).kind).toBe("blocked");
    expect(xrayTypicalAnswer({ status: 200, text: '{"message":"Please wait a few minutes before you try again.","status":"fail"}' }).kind).toBe("blocked");
    expect(xrayTypicalAnswer({ status: 200, text: '{"errors":[{"message":"feedback_required"}]}' }).kind).toBe("blocked");
    // A caption that says "try again later" in a good answer is just a caption.
    expect(xrayTypicalAnswer({ status: 200, text: answer([media(5, { caption: { text: "try again later" } })]) }).kind).toBe("ok");
    expect(xrayTypicalAnswer({ status: 500, text: "oops" }).kind).toBe("error");
    expect(xrayTypicalAnswer({ noTokens: true }).kind).toBe("retry");
  });

  it("one creator an hour, the newest wish first, a gap and a cap", () => {
    const T = 1_000_000_000;
    let store = {};
    expect(xrayTypicalNext(store, ["a", "b"], T)).toBe("b");
    store = xrayTypicalDone(store, "b", { kind: "ok", typical: 50, n: 12 }, T);
    expect(store.by.b).toEqual({ at: T, typical: 50, n: 12 });
    expect(xrayTypicalNext(store, ["a", "b"], T + 1000)).toBeNull(); // the gap
    expect(xrayTypicalNext(store, ["a", "b"], T + XRAY_TYPICAL_GAP_MS)).toBe("a");
    expect(xrayTypicalNext(store, ["b"], T + XRAY_TYPICAL_GAP_MS)).toBeNull(); // read within the hour
    expect(xrayTypicalNext(store, ["b"], T + XRAY_TYPICAL_TTL_MS)).toBe("b");
    // The hour's entries go on the next write.
    expect(xrayTypicalDone(store, "a", { kind: "error" }, T + XRAY_TYPICAL_TTL_MS).by).toEqual({ a: { at: T + XRAY_TYPICAL_TTL_MS, typical: null, n: 0 } });
    const full = { hour: Array.from({ length: XRAY_TYPICAL_PER_HOUR }, (_, i) => T + i * 10_000) };
    expect(xrayTypicalNext(full, ["a"], T + 400_000)).toBeNull();
    expect(xrayTypicalNext(full, ["a"], T + 3600_000 + 300_000)).toBe("a");
  });

  it("a push-back stops every read for 5 minutes; no request sent comes back in a minute", () => {
    const T = 2_000_000_000;
    const paused = xrayTypicalDone({}, "a", { kind: "blocked" }, T);
    expect(paused.pausedUntil).toBe(T + XRAY_TYPICAL_PAUSE_MS);
    expect(paused.by.a).toBeUndefined();
    expect(xrayTypicalNext(paused, ["a", "z"], T + XRAY_TYPICAL_PAUSE_MS - 1)).toBeNull();
    expect(xrayTypicalNext(paused, ["a", "z"], T + XRAY_TYPICAL_PAUSE_MS)).toBe("z");
    const retry = xrayTypicalDone({}, "a", { kind: "retry" }, T);
    expect(retry.hour).toEqual([]); // nothing went out
    expect(xrayTypicalNext(retry, ["a"], T + 59_000)).toBeNull();
    expect(xrayTypicalNext(retry, ["a"], T + 60_000)).toBe("a");
  });
});
