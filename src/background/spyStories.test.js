import { readFileSync } from "node:fs";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createStoriesPass, STORIES_ALARM } from "./spyStories.js";
import { parseStoriesHtml, reduceStory } from "../lib/spyStories.js";
import { SPY_KEY, SPY_PREFS_KEY, SPY_QUEUE_KEY, SPY_STATE_KEY } from "../lib/spyStore.js";

// The stories pass, service-worker side: one profile at a time, the page first,
// the API as a fallback, every network call through the injected fetch.
const fixture = readFileSync(new URL("../lib/fixtures/ig-stories-page.html", import.meta.url), "utf8");
const settings = { enabled: true, url: "https://hub", token: "t" };
const profile = { id: "instagram:natgeo", key: "natgeo", userId: "7", storyPks: [] };
const apiFixture = () => {
  const reel = parseStoriesHtml(fixture);
  return { reels: { 7: { id: reel.reelId, user: { username: "claire_mayaus" }, items: reel.items } } };
};

function fetchStub(routes) {
  return vi.fn(async (url, init) => {
    for (const [match, answer] of routes) if (String(url).includes(match)) return typeof answer === "function" ? answer(url, init) : answer;
    throw new Error("unexpected " + url);
  });
}
const html = (body, url = "https://www.instagram.com/stories/natgeo/?r=1") =>
  ({ ok: true, status: 200, url, text: async () => body, json: async () => ({}) });
const EMPTY_PAGE = '<html><script type="application/json">{"a":1}</script></html>';

function storageStub() {
  const data = {};
  return {
    data,
    get: async (key) => {
      const keys = typeof key === "string" ? [key] : key;
      const out = {};
      for (const k of keys) if (k in data) out[k] = structuredClone(data[k]);
      return out;
    },
    set: async (obj) => { Object.assign(data, structuredClone(obj)); },
  };
}

let deps;
let alarms;
beforeEach(() => {
  alarms = {};
  deps = {
    fetchImpl: fetchStub([]),
    storage: storageStub(),
    alarms: { create: (name, info) => { alarms[name] = info; }, clear: async (name) => { delete alarms[name]; } },
    readSyncSettings: async () => settings,
    logSpy: vi.fn(async () => {}),
    blockPlatform: vi.fn(async () => {}),
    isBlockedNow: () => false,
    serialize: (work) => work(),
    flush: vi.fn(async () => ({ ok: true })),
    makePoster: vi.fn(async () => new Blob(["p"], { type: "image/webp" })),
    sendStory: vi.fn(async () => "sent"),
    random: () => 0,
    now: () => Date.now(),
  };
  // The routines switch at the top of the Spy tab, on (the private build ships it off).
  deps.storage.set({ [SPY_PREFS_KEY]: { daily: true } });
});
afterEach(() => { vi.useRealTimers(); });

const tracked = (key, over = {}) => ({ id: `instagram:${key}`, platform: "instagram", key, userId: "7", removedAt: null, trackStories: true, storyPks: [], ...over });
async function seed(storage, profiles, state = {}) {
  await storage.set({ [SPY_KEY]: { profiles: Object.fromEntries(profiles.map((p) => [p.id, p])) }, [SPY_STATE_KEY]: { day: "", storiesSettings: { passesPerDay: 2, keepDays: 7 }, ...state } });
}
const history = () => deps.logSpy.mock.calls.map((c) => c[2]);
const readings = (storage) => Object.values(storage.data[SPY_QUEUE_KEY]?.readings || {});

describe("runPass", () => {
  it("reads the tracked profiles one at a time, 20–40 s apart, and logs one reading each", async () => {
    vi.useFakeTimers();
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)], ["/stories/nasa/", html(fixture, "https://www.instagram.com/stories/nasa/?r=1")]]);
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")]);
    const pass = createStoriesPass({ ...deps, fetchImpl, random: () => 0.5 });
    await pass.runPass({ source: "pass", slot: 0 });
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual(["https://www.instagram.com/stories/natgeo/"]);
    expect(deps.sendStory).toHaveBeenCalledTimes(2);
    // The next step is also an alarm: a worker that stops between steps is woken for it.
    expect(alarms[STORIES_ALARM]).toEqual({ when: deps.storage.data[SPY_STATE_KEY].stories.job.nextAt });
    await vi.advanceTimersByTimeAsync(29_000); // 20 s + 0.5 × 20 s = 30 s between profiles
    expect(fetchImpl.mock.calls.length).toBe(1);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual(["https://www.instagram.com/stories/natgeo/", "https://www.instagram.com/stories/nasa/"]);
    expect(readings(deps.storage)).toEqual([
      expect.objectContaining({ profileId: "instagram:natgeo", kind: "stories", source: "pass", ok: true, reelsAdded: 2 }),
      expect.objectContaining({ profileId: "instagram:nasa", kind: "stories", source: "pass", ok: true, reelsAdded: 2 }),
    ]);
    expect(deps.flush).toHaveBeenCalled();
    expect(history()[0]).toBe("Stories: passada 1 de 2 · 2 contas");
    expect(history()).toContain("Stories de @natgeo: +2");
    expect(history().at(-1)).toMatch(/^Stories: 2 contas, 4 novos, 0 falhas · próxima passada às \d\d:\d\d$/);
    const state = deps.storage.data[SPY_STATE_KEY];
    expect(state.stories.job).toBeNull();
    expect(state.stories.daily.passes).toEqual([expect.objectContaining({ slot: 0, profiles: 2, added: 4, failed: 0 })]);
  });
  it("stops on a rate limit, blocks Instagram and says so", async () => {
    const fetchImpl = fetchStub([["/stories/natgeo/", { ok: false, status: 429, url: "", text: async () => "", json: async () => ({}) }], ["/stories/nasa/", html(fixture)]]);
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")]);
    await createStoriesPass({ ...deps, fetchImpl }).runPass({ source: "pass", slot: 0 });
    expect(deps.blockPlatform).toHaveBeenCalledWith("instagram", "rate_limited", "instagram:natgeo", { kind: "stories", source: "pass" });
    expect(fetchImpl.mock.calls.length).toBe(1);
    expect(deps.storage.data[SPY_STATE_KEY].stories.job).toBeNull();
    expect(history().at(-1)).toBe("Stories: parou, o Instagram limitou a leitura · tenta de novo na próxima passada");
  });
  it("reports a page without the reel as a failed reading and goes on", async () => {
    vi.useFakeTimers();
    const fetchImpl = fetchStub([["/stories/natgeo/", html(EMPTY_PAGE)], ["/api/v1/feed/reels_media/", { ok: true, status: 200, url: "", json: async () => ({}), text: async () => "" }], ["/stories/nasa/", html(fixture)]]);
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")]);
    await createStoriesPass({ ...deps, fetchImpl }).runPass({ source: "pass", slot: 0 });
    await vi.advanceTimersByTimeAsync(21_000);
    expect(readings(deps.storage)[0]).toMatchObject({ profileId: "instagram:natgeo", ok: false, error: "no_reel" });
    expect(history()).toContain("Stories de @natgeo: a página não trouxe os stories");
    expect(fetchImpl.mock.calls.length).toBe(3);
  });
  it("records the slot only for an automatic pass", async () => {
    await seed(deps.storage, [tracked("natgeo")]);
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    const report = vi.fn();
    await createStoriesPass({ ...deps, fetchImpl }).runPass({ source: "manual", report });
    expect(deps.storage.data[SPY_STATE_KEY].stories.daily.passes).toEqual([]);
    expect(report).toHaveBeenCalledWith({ done: 1, total: 1, added: 2, failed: 0, current: "natgeo" });
    expect(history()[0]).toBe("Stories: coleta pedida pelo hub · 1 conta");
  });
  it("answers busy while a pass is running", async () => {
    await seed(deps.storage, [tracked("natgeo")], { stories: { job: { source: "pass", profileIds: ["instagram:natgeo"], index: 0, added: 0, failed: 0, nextAt: Date.now() + 30_000, startedAt: Date.now() } } });
    const out = await createStoriesPass({ ...deps }).runPass({ source: "manual" });
    expect(out).toEqual({ ok: false, error: "busy" });
  });
});

describe("sendStory", () => {
  const reduced = () => reduceStory(parseStoriesHtml(fixture).items[0], "27143148638");
  const okJson = (json) => ({ ok: true, status: 200, url: "", json: async () => json, text: async () => "" });
  const bytes = (n, type) => ({ ok: true, status: 200, url: "", blob: async () => new Blob([new Uint8Array(n)], { type }), json: async () => ({}), text: async () => "" });

  it("sends metadata first, then the poster, then the media, one fetch of the media at a time", async () => {
    const calls = [];
    const fetchImpl = vi.fn(async (url, init = {}) => {
      calls.push(`${init.method || "GET"} ${String(url)}`);
      if (String(url).includes("/api/sync/spy/stories/")) return okJson({ id: "4010802020595923127", bytes: 3, ready: String(url).endsWith("/media") });
      if (String(url).includes("story-video-720.mp4")) return bytes(3, "video/mp4");
      throw new Error("unexpected " + url);
    });
    const pass = createStoriesPass({ ...deps, fetchImpl, sendStory: undefined });
    const flushed = [];
    deps.flush.mockImplementation(async () => { flushed.push(structuredClone(deps.storage.data[SPY_QUEUE_KEY]?.stories)); return { ok: true }; });
    const out = await pass.sendStory(reduced(), "instagram:natgeo", settings);
    expect(out).toBe("sent");
    // A string key: a numeric literal this big loses digits.
    expect(flushed[0]).toEqual({ "4010802020595923127": expect.objectContaining({ profileId: "instagram:natgeo", id: "4010802020595923127", mediaType: 2 }) });
    expect(deps.makePoster).toHaveBeenCalledWith(expect.stringContaining("story-cover-640.jpg"));
    expect(calls).toEqual([
      "PUT https://hub/api/sync/spy/stories/4010802020595923127/poster",
      "GET https://scontent.example.net/o1/v/story-video-720.mp4",
      "PUT https://hub/api/sync/spy/stories/4010802020595923127/media",
    ]);
    expect(fetchImpl.mock.calls[0][1].headers["Content-Type"]).toBe("image/webp");
    expect(fetchImpl.mock.calls[2][1].headers["Content-Type"]).toBe("video/mp4");
  });
  it("a failed download goes to pendingMedia and the pass goes on", async () => {
    const fetchImpl = vi.fn(async (url) => {
      if (String(url).includes("/poster")) return okJson({ ready: false });
      if (String(url).includes("story-video")) return { ok: false, status: 403, url: "", blob: async () => new Blob([]), json: async () => ({}), text: async () => "" };
      throw new Error("unexpected " + url);
    });
    const pass = createStoriesPass({ ...deps, fetchImpl, sendStory: undefined });
    expect(await pass.sendStory(reduced(), "instagram:natgeo", settings)).toBe("pending");
    const pending = deps.storage.data[SPY_STATE_KEY].stories.pendingMedia;
    expect(pending).toEqual([expect.objectContaining({ id: "4010802020595923127", profileId: "instagram:natgeo", tries: 1, media: { url: expect.stringContaining("story-video-720"), mime: "video/mp4" } })]);
  });
  it("skips a media above 25 MB with a plain line", async () => {
    const fetchImpl = vi.fn(async (url) => {
      if (String(url).includes("/poster")) return okJson({ ready: false });
      if (String(url).includes("story-video")) return bytes(25 * 1024 * 1024 + 1, "video/mp4");
      throw new Error("unexpected " + url);
    });
    const pass = createStoriesPass({ ...deps, fetchImpl, sendStory: undefined });
    expect(await pass.sendStory(reduced(), "instagram:natgeo", settings)).toBe("skipped");
    expect(history().some((t) => t.includes("25 MB"))).toBe(true);
    expect(deps.storage.data[SPY_STATE_KEY]?.stories?.pendingMedia ?? []).toEqual([]);
  });
  it("retries a pending media up to 3 times within 30 h", async () => {
    const now = Date.now();
    const item = reduced();
    const entry = (id, tries, firstAt) => ({ id, profileId: "instagram:natgeo", cover: item.cover, media: item.media, tries, firstAt });
    await deps.storage.set({ [SPY_STATE_KEY]: { day: "", stories: { job: null, daily: { day: "", passes: [] }, jitter: {},
      pendingMedia: [entry("1", 2, now - 3_600_000), entry("2", 3, now - 3_600_000), entry("3", 1, now - 31 * 3_600_000)] } } });
    const fetchImpl = vi.fn(async (url) => {
      if (String(url).includes("/api/sync/spy/stories/")) return okJson({ ready: true });
      if (String(url).includes("story-video")) return bytes(3, "video/mp4");
      throw new Error("unexpected " + url);
    });
    const pass = createStoriesPass({ ...deps, fetchImpl, sendStory: undefined });
    const out = await pass.retryPending(settings);
    expect(out).toEqual({ sent: 1, dropped: 2 });
    expect(fetchImpl.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://hub/api/sync/spy/stories/1/poster", "https://scontent.example.net/o1/v/story-video-720.mp4", "https://hub/api/sync/spy/stories/1/media",
    ]);
    expect(deps.storage.data[SPY_STATE_KEY].stories.pendingMedia).toEqual([]);
  });
});

describe("tick", () => {
  const day = new Date(2026, 9, 19, 0, 0, 0).getTime();
  it("runs a slot late only while its window is open", async () => {
    await seed(deps.storage, [tracked("natgeo")]);
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    const late = createStoriesPass({ ...deps, fetchImpl, now: () => day + 10 * 3600_000 + 50 * 60_000 }); // 10:50, slot 0 (from 23:00) never ran
    expect((await late.tick()).ran).toBe(true);
    await seed(deps.storage, [tracked("natgeo")]);
    const closed = createStoriesPass({ ...deps, fetchImpl: fetchStub([]), now: () => day + 11 * 3600_000 + 5 * 60_000, random: () => 0.5 }); // 11:05
    expect(await closed.tick()).toEqual({ ran: false, reason: "not_due" });
  });
  it("re-arms the alarm for the next due time", async () => {
    await seed(deps.storage, [tracked("natgeo")]);
    const pass = createStoriesPass({ ...deps, now: () => day + 11 * 3600_000 + 5 * 60_000, random: () => 0.5 });
    expect(await pass.tick()).toEqual({ ran: false, reason: "not_due" });
    expect(alarms[STORIES_ALARM]).toEqual({ when: day + 11 * 3600_000 + 15 * 60_000 });
  });
  it("does nothing without a tracked profile", async () => {
    await seed(deps.storage, [tracked("natgeo", { trackStories: false })]);
    const fetchImpl = fetchStub([]);
    expect(await createStoriesPass({ ...deps, fetchImpl }).tick()).toEqual({ ran: false, reason: "nothing_tracked" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("resumes a persisted job whose step is due", async () => {
    const fetchImpl = fetchStub([["/stories/nasa/", html(fixture)]]);
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")], { stories: { job: { source: "pass", slot: 0, profileIds: ["instagram:natgeo", "instagram:nasa"], index: 1, added: 2, failed: 0, nextAt: Date.now() - 1000, startedAt: Date.now() - 60_000 }, daily: { day: "", passes: [] }, pendingMedia: [], jitter: {} } });
    expect((await createStoriesPass({ ...deps, fetchImpl }).tick()).ran).toBe(true);
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual(["https://www.instagram.com/stories/nasa/"]);
    expect(deps.storage.data[SPY_STATE_KEY].stories.job).toBeNull();
  });
});

describe("readProfile", () => {
  it("fetches the stories page with the session and reduces the new items", async () => {
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    const out = await createStoriesPass({ ...deps, fetchImpl }).readProfile(profile, settings);
    expect(fetchImpl.mock.calls[0][0]).toBe("https://www.instagram.com/stories/natgeo/");
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ credentials: "include" });
    expect(out.ok).toBe(true);
    expect(out.items.map((i) => i.input.id)).toEqual(["4010802020595923127", "4010802020595923128"]);
  });
  it("skips the pks the hub already has", async () => {
    const pass = createStoriesPass({ ...deps, fetchImpl: fetchStub([["/stories/natgeo/", html(fixture)]]) });
    const out = await pass.readProfile({ ...profile, storyPks: ["4010802020595923127"] }, settings);
    expect(out.items.map((i) => i.input.id)).toEqual(["4010802020595923128"]);
  });
  it("answers no items when the account has no story now", async () => {
    const page = '<html><script type="application/json">{"data":{"xdt_api__v1__feed__reels_media":{"reels_media":[]}}}</script></html>';
    const fetchImpl = fetchStub([["/stories/natgeo/", html(page)]]);
    const out = await createStoriesPass({ ...deps, fetchImpl }).readProfile(profile, settings);
    expect(out).toEqual({ ok: true, items: [], reelId: null });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("falls back to the reels_media API when the page has no reel", async () => {
    const fetchImpl = fetchStub([
      ["/stories/natgeo/", html(EMPTY_PAGE)],
      ["/api/v1/feed/reels_media/", { ok: true, status: 200, url: "", json: async () => apiFixture(), text: async () => "" }],
    ]);
    const out = await createStoriesPass({ ...deps, fetchImpl }).readProfile(profile, settings);
    expect(out.ok).toBe(true);
    expect(out.items.length).toBe(2);
    expect(fetchImpl.mock.calls[1][0]).toBe("https://www.instagram.com/api/v1/feed/reels_media/?reel_ids=7");
    expect(fetchImpl.mock.calls[1][1].headers["x-ig-app-id"]).toBe("936619743392459");
  });
  it("reports a page without the reel as a failure, not as empty", async () => {
    const fetchImpl = fetchStub([
      ["/stories/natgeo/", html(EMPTY_PAGE)],
      ["/api/v1/feed/reels_media/", { ok: true, status: 200, url: "", json: async () => ({}), text: async () => "" }],
    ]);
    expect(await createStoriesPass({ ...deps, fetchImpl }).readProfile(profile, settings)).toEqual({ ok: false, error: "no_reel" });
  });
  it("names a login wall and a rate limit", async () => {
    const limited = fetchStub([["/stories/", { ok: false, status: 429, url: "", text: async () => "", json: async () => ({}) }]]);
    expect((await createStoriesPass({ ...deps, fetchImpl: limited }).readProfile(profile, settings)).error).toBe("rate_limited");
    const wall = fetchStub([["/stories/", html("", "https://www.instagram.com/accounts/login/?next=%2Fstories%2Fnatgeo%2F")]]);
    expect((await createStoriesPass({ ...deps, fetchImpl: wall }).readProfile(profile, settings)).error).toBe("login_required");
    const down = fetchStub([["/stories/", () => { throw new TypeError("Failed to fetch"); }]]);
    expect((await createStoriesPass({ ...deps, fetchImpl: down }).readProfile(profile, settings)).error).toBe("network");
  });
});

describe("onCommand", () => {
  const reply = () => ({ progress: vi.fn(), result: vi.fn() });
  it("answers busy when a pass is running", async () => {
    await seed(deps.storage, [tracked("natgeo")], { stories: { job: { source: "pass", profileIds: ["instagram:natgeo"], index: 0, added: 0, failed: 0, nextAt: Date.now() + 30_000, startedAt: Date.now() } } });
    const fetchImpl = fetchStub([]);
    const r = reply();
    await createStoriesPass({ ...deps, fetchImpl }).onCommand({ requestId: "req-1", profileIds: ["instagram:natgeo"] }, r);
    expect(r.result).toHaveBeenCalledWith(false, { error: "busy" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("runs a manual pass for the given profiles and reports each one", async () => {
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")]);
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    const r = reply();
    await createStoriesPass({ ...deps, fetchImpl }).onCommand({ requestId: "req-1", profileIds: ["instagram:natgeo"] }, r);
    expect(r.progress).toHaveBeenCalledWith({ done: 1, total: 1, added: 2, failed: 0, current: "natgeo" });
    expect(r.result).toHaveBeenCalledWith(true, { added: 2, failed: 0 });
    expect(deps.storage.data[SPY_STATE_KEY].stories.daily.passes).toEqual([]);
  });
  it("says why when nothing can run", async () => {
    await seed(deps.storage, [tracked("natgeo", { trackStories: false })]);
    const r = reply();
    await createStoriesPass({ ...deps }).onCommand({ requestId: "req-1" }, r);
    expect(r.result).toHaveBeenCalledWith(false, { error: "nothing_tracked" });
  });
  it("refuses the hub's command with the routines off", async () => {
    await seed(deps.storage, [tracked("natgeo")]);
    await deps.storage.set({ [SPY_PREFS_KEY]: { daily: false } });
    const r = reply();
    await createStoriesPass({ ...deps }).onCommand({ requestId: "req-1" }, r);
    expect(r.result).toHaveBeenCalledWith(false, { error: "rotinas desligadas" });
  });
});

describe("routines switch", () => {
  it("starts no pass while off, and stops a pass in progress at its next step", async () => {
    await seed(deps.storage, [tracked("natgeo"), tracked("nasa")]);
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    const pass = createStoriesPass({ ...deps, fetchImpl, now: () => new Date(2026, 9, 19, 10, 50).getTime() });
    expect((await pass.runPass({ source: "pass", slot: 0 })).ok).toBe(true);
    expect(deps.storage.data[SPY_STATE_KEY].stories.job).toMatchObject({ index: 1 });
    await deps.storage.set({ [SPY_PREFS_KEY]: { daily: false } });
    expect(await pass.tick()).toEqual({ ran: true });
    expect(deps.storage.data[SPY_STATE_KEY].stories.job).toBeNull();
    expect(deps.logSpy.mock.calls.map((c) => c[2])).toContain("Stories: parou, rotinas desligadas");
    await seed(deps.storage, [tracked("natgeo")]);
    await deps.storage.set({ [SPY_PREFS_KEY]: { daily: false } });
    expect(await pass.tick()).toEqual({ ran: false, reason: "off" });
  });
});

// Facebook (socialMate 1.28): the bucket page of the profile's storyRef, shape measured 2026-11-02.
describe("Facebook stories", () => {
  const card = (id, extra = {}) => ({
    id: `UzpfSVND${id}`, creation_time: 1793635587,
    story_card_info: { story_card_id: id, reply_thread_expiration_time: 1793721987, feedback_summary: { total_reaction_count: 6 } },
    story_overlays: [{ __typename: "StoryOverlayMusicSticker" }, { link_sticker_style: "URL_ONLY", link_sticker_url: "https://0rly4u0.s.gy/gabimanifest" }],
    media_attribution_elements: [{ song_title: "Under The Same Rain", artist_name: "cloud cover" }],
    attachments: [{ media: { __typename: "Video", id: "2190627314826906", original_width: 1080, original_height: 1920,
      playable_url: "https://scontent.fbcdn.net/sd.mp4", previewImage: { uri: "https://scontent.fbcdn.net/cover.jpg" },
      videoDeliveryResponseFragment: { videoDeliveryResponseResult: {
        progressive_urls: [{ progressive_url: "https://scontent.fbcdn.net/sd.mp4", metadata: { quality: "SD" } }, { progressive_url: "https://scontent.fbcdn.net/hd.mp4", metadata: { quality: "HD" } }],
        dash_manifests: [{ manifest_xml: '<MPD mediaPresentationDuration="PT15.019S"></MPD>' }] } } } }],
    ...extra,
  });
  const bucket = (id, owner, cards) => ({ id, story_bucket_owner: { id: owner }, unified_stories_with_notes: { edges: cards.map((node) => ({ node })) } });
  const page = (...buckets) => `<html><script type="application/json">${JSON.stringify({ require: [[{ __bbox: { result: { data: { nodes: buckets } } } }]] })}</script></html>`;
  const fb = (over = {}) => ({ id: "facebook:61594402285534", platform: "facebook", key: "61594402285534", name: "It’s Gabriela Rivera",
    userId: "61594402285534", storyRef: "122095683255480076", removedAt: null, trackStories: true, storyPks: [], ...over });
  const fbHtml = (body) => html(body, "https://www.facebook.com/stories/122095683255480076/");

  it("reads the profile's bucket only, once per card, with its link, music, duration and reactions", async () => {
    const own = bucket("122095683255480076", "61594402285534", [card("2250705252993106")]);
    const fetchImpl = fetchStub([["/stories/122095683255480076/", fbHtml(page(own, bucket("4344988748879049", "100001038990070", [card("1111")]), own))]]);
    const pass = createStoriesPass({ ...deps, fetchImpl });
    const read = await pass.readProfile(fb());
    expect(fetchImpl.mock.calls[0][0]).toBe("https://www.facebook.com/stories/122095683255480076/");
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ credentials: "include" });
    expect(read).toMatchObject({ ok: true, reelId: "122095683255480076" });
    expect(read.items).toHaveLength(1);
    expect(read.items[0]).toEqual({
      input: { id: "2250705252993106", reelId: "122095683255480076", mediaType: 2, takenAt: 1793635587000, expiringAt: 1793721987000,
        durationMs: 15019, width: 1080, height: 1920, caption: null, links: [{ url: "https://0rly4u0.s.gy/gabimanifest", text: "0rly4u0.s.gy" }],
        music: { title: "Under The Same Rain", artist: "cloud cover" }, mentions: [], aiLabel: false, reactions: 6, mediaMime: "video/mp4" },
      cover: "https://scontent.fbcdn.net/cover.jpg",
      media: { url: "https://scontent.fbcdn.net/hd.mp4", mime: "video/mp4" },
    });
    expect((await pass.readProfile(fb({ storyPks: ["2250705252993106"] }))).items).toEqual([]);
  });

  it("answers no story without a storyRef or without the bucket, and a failure on a page without any", async () => {
    const fetchImpl = fetchStub([["/stories/122095683255480076/", fbHtml(page(bucket("999", "1", [card("1111")])))], ["/stories/7/", fbHtml(EMPTY_PAGE)]]);
    const pass = createStoriesPass({ ...deps, fetchImpl });
    expect(await pass.readProfile(fb({ storyRef: null }))).toEqual({ ok: true, items: [], reelId: null });
    expect(await pass.readProfile(fb())).toMatchObject({ ok: true, items: [] });
    expect(await pass.readProfile(fb({ storyRef: "7" }))).toEqual({ ok: false, error: "no_reel" });
    const login = createStoriesPass({ ...deps, fetchImpl: fetchStub([["/stories/", html("<html></html>", "https://www.facebook.com/login/?next=x")]]) });
    expect(await login.readProfile(fb())).toEqual({ ok: false, error: "login_required" });
  });

  it("skips the profiles of a paused platform and goes on with the others", async () => {
    vi.useFakeTimers();
    const fetchImpl = fetchStub([["/stories/natgeo/", html(fixture)]]);
    await seed(deps.storage, [fb(), tracked("natgeo")]);
    const pass = createStoriesPass({ ...deps, fetchImpl, isBlockedNow: (_at, platform) => platform === "facebook" });
    await pass.runPass({ source: "manual" });
    await vi.runAllTimersAsync();
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual(["https://www.instagram.com/stories/natgeo/"]);
    expect(history()).toContain("Stories de It’s Gabriela Rivera: pulado, o Facebook está em pausa");
  });

  it("blocks Facebook, not Instagram, on a Facebook login wall", async () => {
    const fetchImpl = fetchStub([["/stories/", html("<html></html>", "https://www.facebook.com/checkpoint/1/")]]);
    await seed(deps.storage, [fb()]);
    const pass = createStoriesPass({ ...deps, fetchImpl });
    await pass.runPass({ source: "manual" });
    expect(deps.blockPlatform).toHaveBeenCalledWith("facebook", "login_required", "facebook:61594402285534", { kind: "stories", source: "manual" });
    expect(history().at(-1)).toBe("Stories: parou, o Facebook pediu login · abra o Facebook no navegador");
  });
});

// TikTok (socialMate 1.29; window 1.31): the profile page says whether a story is up; the stories come from a small window.
describe("TikTok stories", () => {
  const tt = (over = {}) => ({ id: "tiktok:happymindmentor", platform: "tiktok", key: "happymindmentor", removedAt: null, trackStories: true, storyPks: [], ...over });
  const rec = (id, over = {}) => ({ id, create_time: 1793660000, video: "https://v16.tiktokcdn.com/v.mp4", image: null, cover: "https://p16.tiktokcdn.com/c.jpg",
    duration: 12, width: 1080, height: 1920, desc: "today's message", is_aigc: false, music: { title: "Healing Water", author: "Meditation", original: false }, ...over });

  it("reduces a video or photo story with its music, and skips a record without media", async () => {
    const { reduceTtStory } = await import("../lib/spyStories.js");
    expect(reduceTtStory(rec("7700000000000000001"))).toEqual({
      input: { id: "7700000000000000001", reelId: null, mediaType: 2, takenAt: 1793660000000, expiringAt: 1793746400000, durationMs: 12000,
        width: 1080, height: 1920, caption: "today's message", links: [], music: { title: "Healing Water", artist: "Meditation" }, mentions: [],
        aiLabel: false, mediaMime: "video/mp4" },
      cover: "https://p16.tiktokcdn.com/c.jpg", media: { url: "https://v16.tiktokcdn.com/v.mp4", mime: "video/mp4" },
    });
    expect(reduceTtStory(rec("7700000000000000002", { video: null, image: "https://p16.tiktokcdn.com/i.jpg", music: { title: "original sound", original: true } })).input)
      .toMatchObject({ mediaType: 1, durationMs: null, music: null, mediaMime: "image/jpeg" });
    expect(reduceTtStory(rec("7700000000000000003", { video: null }))).toBeNull();
  });

  it("opens no window when the page says there is no story, and reads the window's stories when there is", async () => {
    const page = (story) => `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": {
      statusCode: 0, userInfo: { user: { id: "7145819764362101765", UserStoryStatus: story ? 1 : 0 }, statsV2: { followerCount: "150858" } } } } })}</script>`;
    const ttHtml = (body) => html(body, "https://www.tiktok.com/@happymindmentor");
    const readTiktokStories = vi.fn(async () => [rec("7700000000000000001"), rec("7700000000000000004")]);
    const none = createStoriesPass({ ...deps, readTiktokStories, fetchImpl: fetchStub([["tiktok.com/@happymindmentor", ttHtml(page(false))]]) });
    expect(await none.readProfile(tt())).toEqual({ ok: true, items: [], reelId: null });
    expect(readTiktokStories).not.toHaveBeenCalled();
    const some = createStoriesPass({ ...deps, readTiktokStories, fetchImpl: fetchStub([["tiktok.com/@happymindmentor", ttHtml(page(true))]]) });
    expect((await some.readProfile(tt({ storyPks: ["7700000000000000004"] }))).items.map((i) => i.input.id)).toEqual(["7700000000000000001"]);
    const login = createStoriesPass({ ...deps, readTiktokStories, fetchImpl: fetchStub([["tiktok.com/", html("<html></html>", "https://www.tiktok.com/login?redirect=x")]]) });
    expect(await login.readProfile(tt())).toEqual({ ok: false, error: "login_required" });
  });

  it("a stories window that went hidden is a hidden reading, not a story-less page (socialMate 1.51)", async () => {
    const page = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": {
      statusCode: 0, userInfo: { user: { id: "7145819764362101765", UserStoryStatus: 1 }, statsV2: { followerCount: "150858" } } } } })}</script>`;
    const pass = createStoriesPass({ ...deps, readTiktokStories: async () => "hidden",
      fetchImpl: fetchStub([["tiktok.com/@happymindmentor", html(page, "https://www.tiktok.com/@happymindmentor")]]) });
    expect(await pass.readProfile(tt())).toEqual({ ok: false, error: "hidden" });
  });

  it("keeps the stories a visit or the tray brings for a tracked account, once", async () => {
    await seed(deps.storage, [tt(), tt({ id: "tiktok:other", key: "other", trackStories: false })]);
    const pass = createStoriesPass(deps);
    expect(await pass.receiveTiktok({ key: "happymindmentor", records: [rec("7700000000000000001")] })).toEqual({ ok: true, added: 1 });
    expect(await pass.receiveTiktok({ key: "happymindmentor", records: [rec("7700000000000000001")] })).toEqual({ ok: true, added: 0 });
    expect(await pass.receiveTiktok({ key: "other", records: [rec("7700000000000000009")] })).toEqual({ ok: true, ignored: true });
    expect(deps.sendStory).toHaveBeenCalledTimes(1);
    expect(deps.sendStory.mock.calls[0][1]).toBe("tiktok:happymindmentor");
  });
});
