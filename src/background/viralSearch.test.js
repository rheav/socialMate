import { describe, it, expect, vi } from "vitest";
import { createViralSearch, searchQuery, searchRows, searchSurface, searchUrl } from "./viralSearch.js";

const igVideo = (code, extra = {}) => ({ code, pk: "pk" + code, username: "maga", media_type: "video", play_count: 1000, like_count: 50,
  comment_count: 5, thumb: "https://cdn/x.jpg", taken_at: 1_700_000_000, surface: "search:tarot amor", ...extra });
const ttVideo = (id, extra = {}) => ({ __kind: "video", id, username: "bruxa", play_count: 9000, digg_count: 300, comment_count: 20,
  share_count: 40, user_follower_count: 1200, create_time: 1_700_000_000, cover: "https://cdn/c.jpg", desc: "tarot", surface: "search:tarot amor", ...extra });

describe("search words", () => {
  it("drops the #, squeezes spaces, files under one surface", () => {
    expect(searchQuery("  #Tarot   Amor ")).toBe("Tarot Amor");
    expect(searchSurface("#Tarot  Amor")).toBe("search:tarot amor");
    expect(searchUrl("instagram", "#tarot amor")).toBe("https://www.instagram.com/explore/search/keyword/?q=tarot%20amor");
    expect(searchUrl("tiktok", "tarot")).toBe("https://www.tiktok.com/search/video?q=tarot");
  });
});

describe("searchRows", () => {
  it("keeps this search's Instagram videos only, once each", () => {
    const rows = searchRows("instagram", [igVideo("A"), igVideo("A"), igVideo("B", { media_type: "photo" }),
      igVideo("C", { surface: "profile:maga" }), igVideo("D", { play_count: null })], "tarot amor");
    expect(rows.map((r) => r.id)).toEqual(["pkA", "pkD"]);
    expect(rows[0]).toMatchObject({ url: "https://www.instagram.com/reel/A/", author: "maga", views: 1000, likes: 50, shares: null, followers: null });
    expect(rows[1].views).toBeNull();
  });
  it("keeps TikTok videos with shares and followers, not photo posts", () => {
    const rows = searchRows("tiktok", [ttVideo("1"), ttVideo("2", { images: ["a"] }), { __kind: "tt_story", id: "3", surface: "search:tarot amor" }], "tarot amor");
    expect(rows).toEqual([expect.objectContaining({ id: "1", url: "https://www.tiktok.com/@bruxa/video/1", views: 9000, shares: 40, followers: 1200 })]);
  });
  it("stops at the limit", () => {
    expect(searchRows("tiktok", [ttVideo("1"), ttVideo("2"), ttVideo("3")], "tarot amor", 2)).toHaveLength(2);
  });
});

describe("createViralSearch", () => {
  function setup({ blocked = false, lists = [], url = "https://www.tiktok.com/search/video?q=tarot", watch } = {}) {
    let t = 0;
    const sent = [];
    const tabs = { get: vi.fn(async () => ({ url })), sendMessage: vi.fn(async (_id, m) => { sent.push(m.type); if (m.type.endsWith("_SCROLL")) return { ok: true }; return lists.length ? { records: lists.shift() } : { records: [] }; }) };
    const windows = { create: vi.fn(async () => ({ id: 7, tabs: [{ id: 70 }] })), remove: vi.fn(async () => {}) };
    const search = createViralSearch({ windows, tabs, isBlocked: async () => blocked, ...(watch ? { watchVisibility: watch } : {}), sleep: async (ms) => { t += ms; }, now: () => t });
    const reply = { progress: vi.fn(), result: vi.fn() };
    return { search, reply, windows, sent };
  }
  it("refuses a bad request and a paused platform without opening a window", async () => {
    const a = setup();
    await a.search.run({ platform: "x", q: "tarot" }, a.reply);
    expect(a.reply.result).toHaveBeenCalledWith(false, { error: "bad_request" });
    const b = setup({ blocked: true });
    await b.search.run({ platform: "tiktok", q: "tarot" }, b.reply);
    expect(b.reply.result).toHaveBeenCalledWith(false, { error: "rate_limited" });
    expect(b.windows.create).not.toHaveBeenCalled();
  });
  it("scrolls once, stops when the list stops growing, closes its window", async () => {
    const page1 = [ttVideo("1"), ttVideo("2")];
    const s = setup({ lists: [page1, [...page1, ttVideo("3")]] });
    await s.search.run({ platform: "tiktok", q: "Tarot Amor" }, s.reply);
    expect(s.sent.filter((x) => x === "FBW_TT_SCROLL")).toHaveLength(1);
    const [ok, out] = s.reply.result.mock.calls[0];
    expect(ok).toBe(true);
    expect(out.results.map((r) => r.id)).toEqual(["1", "2", "3"]);
    expect(s.windows.remove).toHaveBeenCalledWith(7);
  });
  it("answers login_required when the search turns into the login page", async () => {
    const s = setup({ url: "https://www.instagram.com/accounts/login/?next=%2Fexplore%2F", lists: [[igVideo("A")]] });
    await s.search.run({ platform: "instagram", q: "tarot" }, s.reply);
    expect(s.reply.result).toHaveBeenCalledWith(false, { error: "login_required" });
    expect(s.windows.remove).toHaveBeenCalledWith(7);
  });
  it("while its window is hidden the search waits instead of ending, and says so when it found nothing (socialMate 1.51)", async () => {
    let hidden = true;
    const stop = vi.fn();
    const watch = vi.fn(() => ({ stop, sawHidden: () => true, hiddenNow: () => hidden }));
    const s = setup({ watch, lists: Array.from({ length: 12 }, () => []) });
    await s.search.run({ platform: "tiktok", q: "tarot" }, s.reply);
    expect(watch).toHaveBeenCalledWith(70);
    expect(s.reply.progress).toHaveBeenCalledTimes(27); // held to the 80 s deadline, not 10 polls
    expect(s.reply.result).toHaveBeenCalledWith(false, { error: "hidden" });
    expect(stop).toHaveBeenCalled();
    hidden = false;
    const t = setup({ watch, lists: [[ttVideo("1")]] });
    await t.search.run({ platform: "tiktok", q: "tarot amor" }, t.reply);
    expect(t.reply.result.mock.calls[0][0]).toBe(true); // a hidden moment that still found videos answers them
  });
  it("stops at the limit", async () => {
    const s = setup({ lists: [[ttVideo("1"), ttVideo("2"), ttVideo("3")]] });
    await s.search.run({ platform: "tiktok", q: "tarot amor", limit: 2 }, s.reply);
    expect(s.reply.result.mock.calls[0][1].results).toHaveLength(2);
  });
});

describe("similar", () => {
  function setup(answers, url = "https://www.instagram.com/maga/") {
    let t = 0;
    const tabs = { get: vi.fn(async () => ({ url })), sendMessage: vi.fn(async () => (answers.length ? answers.shift() : { similar: null })) };
    const windows = { create: vi.fn(async () => ({ id: 9, tabs: [{ id: 90 }] })), remove: vi.fn(async () => {}) };
    const search = createViralSearch({ windows, tabs, isBlocked: async () => false, sleep: async (ms) => { t += ms; }, now: () => t });
    return { search, windows, reply: { progress: vi.fn(), result: vi.fn() } };
  }
  const users = [{ username: "bruxa", full_name: "Bruxa", verified: false, private: false, pic: "https://cdn/p.jpg" }];
  it("opens the profile and answers with the list filed under that profile's path", async () => {
    const s = setup([{ similar: null }, { similar: { path: "/other/", users } }, { similar: { path: "/Maga/", users } }]);
    await s.search.similar({ username: "Maga" }, s.reply);
    expect(s.windows.create.mock.calls[0][0].url).toBe("https://www.instagram.com/maga/");
    expect(s.reply.result).toHaveBeenCalledWith(true, { username: "maga", users });
    expect(s.windows.remove).toHaveBeenCalledWith(9);
  });
  it("refuses a bad handle and gives up after 30 s with no list", async () => {
    const a = setup([]);
    await a.search.similar({ username: "../x" }, a.reply);
    expect(a.reply.result).toHaveBeenCalledWith(false, { error: "bad_request" });
    const b = setup([]);
    await b.search.similar({ username: "maga" }, b.reply);
    expect(b.reply.result).toHaveBeenCalledWith(false, { error: "no_similar" });
  });
});
