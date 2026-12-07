// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { XRAY_ID, fmtMultiple, fmtXrayCount, syncXrayPanel, xrayFromPage, xrayMultiple, xrayPanelHTML, xrayVerdict } from "./igXray.js";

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
  it("says there is no history on a page-only profile", () => {
    expect(xrayVerdict({ followers: null, gained: null, trend: null }, false)).toEqual({ head: "Sem histórico ainda.", body: "Role a grade para ler mais reels." });
  });
});

describe("xrayPanelHTML", () => {
  it("tracked: 21 days of bars or dashes, followers line, pt-BR numbers, the hub link", () => {
    const html = xrayPanelHTML({ mode: "tracked", key: "nasa", data: tracked(), hubUrl: "https://hub.test/" });
    const box = document.createElement("div");
    box.innerHTML = html;
    expect(box.querySelectorAll(".fx-bar").length + box.querySelectorAll(".fx-miss").length).toBe(21);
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
  });
  it("tracked with one reading day: no bars, a note instead, no crash", () => {
    const html = xrayPanelHTML({ mode: "tracked", key: "nasa", data: tracked({ gained: null, followers: { now: 10, weekAgo: null, series: [] } }), hubUrl: "" });
    expect(html).not.toContain("fx-bar");
    expect(html).toContain("depois da segunda leitura");
  });
  it("page: the follow button and no views chart", () => {
    const data = xrayFromPage([post(1, 100), post(2, 200)], NOW);
    const html = xrayPanelHTML({ mode: "page", key: "nasa", data, hubUrl: "" });
    expect(html).toContain('data-fx-act="follow"');
    expect(html).not.toContain("fx-bar");
    expect(html).toContain("Sem histórico ainda.");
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
