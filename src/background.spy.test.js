import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";

const data = {};
const alarms = {};
let messageListener = null;
let tabsUpdatedListener = null;
let igResponseListener = null;
let focusListener = null;
const responseListeners = [];
const tabListeners = [];

function chromeStub() {
  const node = () => {
    const fn = () => Promise.resolve();
    return new Proxy(fn, {
      get(target, prop) {
        if (prop === "then") return undefined;
        if (!(prop in target)) target[prop] = node();
        return target[prop];
      },
      apply: () => Promise.resolve(),
    });
  };
  const stub = node();

  stub.storage.local.get = (key) =>
    new Promise((r) => {
      const keys = typeof key === "string" ? [key] : Array.isArray(key) ? key : Object.keys(key || {});
      const out = {};
      for (const k of keys) {
        if (k in data) out[k] = structuredClone(data[k]);
      }
      r(out);
    });

  stub.storage.local.set = (obj) =>
    new Promise((r) => {
      Object.assign(data, structuredClone(obj));
      r();
    });

  stub.alarms.create = (name, opts) => {
    alarms[name] = opts;
  };

  stub.alarms.clear = (name) => {
    delete alarms[name];
    return Promise.resolve(true);
  };

  stub.runtime.onMessage.addListener = (fn) => {
    messageListener = fn;
  };

  stub.windows.onFocusChanged.addListener = (fn) => {
    focusListener = fn;
  };

  stub.tabs.onUpdated.addListener = (fn) => {
    tabListeners.push(fn);
    tabsUpdatedListener = (...args) => tabListeners.forEach((f) => f(...args));
  };

  stub.webRequest.onCompleted.addListener = (fn) => {
    responseListeners.push(fn);
    igResponseListener = (...args) => responseListeners.forEach((f) => f(...args));
  };
  return stub;
}

let scheduleSpy, flushSpy, spyTick, measureFbProfile, measureTtProfile, measureCommand, advanceReelsJob, fetchWantedThumbs;

beforeAll(async () => {
  vi.stubGlobal("chrome", chromeStub());
  ({ scheduleSpy, flushSpy, spyTick, measureFbProfile, measureTtProfile, measureCommand, advanceReelsJob, fetchWantedThumbs } = await import("./background.js"));
});

beforeEach(() => {
  for (const k of Object.keys(data)) delete data[k];
  for (const k of Object.keys(alarms)) delete alarms[k];
  // The private build ships the routines switch off (lib/spyStore.js autoOn);
  // these tests describe a browser whose owner turned it on.
  data.fbw_spy_prefs = { daily: true };
});

function sendMessage(msg, sender = {}) {
  return new Promise((resolve) => {
    const handled = messageListener(msg, sender, resolve);
    if (!handled) resolve(undefined);
  });
}

describe("background spy area (phase E2/E3)", () => {
  describe("scheduleSpy", () => {
    it("clears alarm if sync is not configured", async () => {
      data.fbw_sync = { enabled: true, url: "", token: "" };
      data.fbw_spy_prefs = { daily: true };
      alarms["fbw-spy-tick"] = { delayInMinutes: 1 };

      await scheduleSpy();
      expect(alarms["fbw-spy-tick"]).toBeUndefined();
    });

    it("clears alarm if daily pass is switched off", async () => {
      data.fbw_sync = { enabled: true, url: "https://hub", token: "secret" };
      data.fbw_spy_prefs = { daily: false };
      alarms["fbw-spy-tick"] = { delayInMinutes: 1 };

      await scheduleSpy();
      expect(alarms["fbw-spy-tick"]).toBeUndefined();
    });

    it("schedules 1 min when profiles are due", async () => {
      data.fbw_sync = { enabled: true, url: "https://hub", token: "secret" };
      data.fbw_spy_prefs = { daily: true };
      data.fbw_spy = {
        profiles: {
          "instagram:nasa": {
            id: "instagram:nasa",
            platform: "instagram",
            key: "nasa",
            removedAt: null,
            lastMeasuredAt: null,
          },
        },
      };

      await scheduleSpy();
      expect(alarms["fbw-spy-tick"]).toEqual({ delayInMinutes: 1 });
    });

    it("does not postpone a tick already due within the minute", async () => {
      // Each capture rewrites the list and re-enters scheduleSpy every 20–40 s.
      data.fbw_sync = { enabled: true, url: "https://hub", token: "secret" };
      data.fbw_spy = { profiles: { "instagram:nasa": { id: "instagram:nasa", platform: "instagram", key: "nasa",
        removedAt: null, lastMeasuredAt: null } } };
      const get = chrome.alarms.get;
      chrome.alarms.get = async () => ({ name: "fbw-spy-tick", scheduledTime: Date.now() + 30000 });
      try {
        await scheduleSpy();
        expect(alarms["fbw-spy-tick"]).toBeUndefined();
      } finally { chrome.alarms.get = get; }
    });

    it("schedules the next daily pass between 23:00 and 23:29 when no profiles are due", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 9, 20, 12, 0));
      data.fbw_sync = { enabled: true, url: "https://hub", token: "secret" };
      data.fbw_spy_prefs = { daily: true };
      data.fbw_spy = {
        profiles: {
          "instagram:nasa": {
            id: "instagram:nasa",
            platform: "instagram",
            key: "nasa",
            removedAt: null,
            lastMeasuredAt: Date.now(),
            viewsReadAt: Date.now(),
          },
        },
      };

      try {
        await scheduleSpy();
        expect(alarms["fbw-spy-tick"].when).toBeGreaterThanOrEqual(new Date(2026, 9, 20, 23, 0).getTime());
        expect(alarms["fbw-spy-tick"].when).toBeLessThan(new Date(2026, 9, 20, 23, 30).getTime());
      } finally { vi.useRealTimers(); }
    });
  });

  describe("message handling", () => {
    it("FBW_SPY_SAVE queues op and sets optimistic active profile", async () => {
      data.fbw_sync = { enabled: true, url: "https://hub", token: "secret" };
      const res = await sendMessage({
        type: "FBW_SPY_SAVE",
        platform: "instagram",
        key: "NASA",
      });

      expect(res).toEqual({ ok: true, id: "instagram:nasa" });
      expect(data.fbw_spy_queue.ops).toHaveLength(1);
      expect(data.fbw_spy_queue.ops[0]).toMatchObject({
        op: "save",
        id: "instagram:nasa",
        platform: "instagram",
        key: "NASA",
      });
      expect(data.fbw_spy.profiles["instagram:nasa"]).toMatchObject({
        id: "instagram:nasa",
        platform: "instagram",
        key: "nasa",
        removedAt: null,
      });
    });

    it("FBW_SPY_SAVE parses profile URLs directly", async () => {
      const res = await sendMessage({
        type: "FBW_SPY_SAVE",
        url: "https://www.facebook.com/NASA",
      });

      expect(res).toEqual({ ok: true, id: "facebook:nasa" });
      expect(data.fbw_spy.profiles["facebook:nasa"]).toMatchObject({
        id: "facebook:nasa",
        platform: "facebook",
        key: "nasa",
      });
    });

    it("FBW_SPY_SAVE rejects invalid profiles", async () => {
      const res = await sendMessage({
        type: "FBW_SPY_SAVE",
        url: "https://www.youtube.com/@nasa",
      });

      expect(res).toEqual({ ok: false, error: "invalid_profile" });
    });

    it("FBW_SPY_REMOVE queues op and optimistically removes from fbw_spy", async () => {
      data.fbw_spy = {
        profiles: {
          "instagram:nasa": { id: "instagram:nasa", key: "nasa" },
        },
      };

      const res = await sendMessage({
        type: "FBW_SPY_REMOVE",
        id: "instagram:nasa",
      });

      expect(res).toEqual({ ok: true });
      expect(data.fbw_spy_queue.ops[0]).toMatchObject({
        op: "remove",
        id: "instagram:nasa",
      });
      expect(data.fbw_spy.profiles["instagram:nasa"]).toBeUndefined();
    });
  });

  describe("measureFbProfile", () => {
    it("measures Facebook profile successfully and queues snapshot", async () => {
      const fakeHtml = `
        "profile_social_context": {
          "content": [{ "text": { "text": "28M followers" } }]
        }
        "actors": [{ "id": "100044561550831", "name": "NASA" }]
      `;
      const fakeFetch = vi.fn(async () => ({
        status: 200,
        text: async () => fakeHtml,
      }));

      const profile = { id: "facebook:nasa", platform: "facebook", key: "nasa", hasAvatar: true };
      const res = await measureFbProfile(profile, "daily", fakeFetch);

      expect(res.ok).toBe(true);
      expect(res.snapshot).toMatchObject({
        profileId: "facebook:nasa",
        followers: 28_000_000,
        followersApprox: true,
        source: "daily",
      });
      expect(data.fbw_spy_queue.snapshots["facebook:nasa|" + res.snapshot.day]).toBeDefined();
    });

    it("blocks Facebook for 12 hours on 429 response", async () => {
      const fakeFetch = vi.fn(async () => ({
        status: 429,
        text: async () => "",
      }));

      const profile = { id: "facebook:nasa", platform: "facebook", key: "nasa" };
      const res = await measureFbProfile(profile, "daily", fakeFetch);

      expect(res.ok).toBe(false);
      expect(res.error).toBe("rate_limited");
      expect(data.fbw_spy_state.blocked.facebook).toBeGreaterThan(Date.now());
      expect(data.fbw_spy_queue.errors["facebook:nasa"]).toMatchObject({
        error: "rate_limited",
      });
    });

    it("records not_found without blocking on 404 response", async () => {
      const fakeFetch = vi.fn(async () => ({
        status: 404,
        text: async () => "",
      }));

      const profile = { id: "facebook:ghost", platform: "facebook", key: "ghost" };
      const res = await measureFbProfile(profile, "daily", fakeFetch);

      expect(res.ok).toBe(false);
      expect(res.error).toBe("not_found");
      expect(data.fbw_spy_state?.blocked?.facebook).toBeUndefined();
      expect(data.fbw_spy_queue.errors["facebook:ghost"]).toMatchObject({
        error: "not_found",
      });
    });
  });

  describe("on-visit trigger", () => {
    it("does not measure a visited Facebook profile with the routines off", async () => {
      data.fbw_spy_prefs = { daily: false };
      data.fbw_spy = { profiles: { "facebook:nasa": { id: "facebook:nasa", platform: "facebook", key: "nasa", removedAt: null, lastMeasuredAt: null } } };
      const fakeFetch = vi.fn(async () => ({ status: 200, text: async () => "" }));
      vi.stubGlobal("fetch", fakeFetch);
      tabsUpdatedListener(1, { url: "https://www.facebook.com/NASA" });
      await new Promise((r) => setTimeout(r, 60));
      expect(fakeFetch).not.toHaveBeenCalled();
    });

    it("triggers visit measurement for saved FB profile when not measured in last 6h", async () => {
      data.fbw_spy = {
        profiles: {
          "facebook:nasa": {
            id: "facebook:nasa",
            platform: "facebook",
            key: "nasa",
            removedAt: null,
            lastMeasuredAt: Date.now() - 7 * 3600 * 1000,
          },
        },
      };

      const fakeFetch = vi.fn(async () => ({
        status: 200,
        text: async () => '"profile_social_context":{"content":[{"text":{"text":"28M followers"}}]}',
      }));
      vi.stubGlobal("fetch", fakeFetch);

      tabsUpdatedListener(1, { url: "https://www.facebook.com/NASA" });

      await new Promise((r) => setTimeout(r, 60));
      expect(fakeFetch).toHaveBeenCalled();
    });

    it("ignores visit if measured recently", async () => {
      data.fbw_spy = {
        profiles: {
          "facebook:nasa": {
            id: "facebook:nasa",
            platform: "facebook",
            key: "nasa",
            removedAt: null,
            lastMeasuredAt: Date.now() - 1 * 3600 * 1000,
          },
        },
      };

      const fakeFetch = vi.fn();
      vi.stubGlobal("fetch", fakeFetch);

      tabsUpdatedListener(1, { url: "https://www.facebook.com/NASA" });
      await new Promise((r) => setTimeout(r, 60));
      expect(fakeFetch).not.toHaveBeenCalled();
    });
  });
});


describe("Instagram path B", () => {
  const now = new Date(2026, 9, 3, 12).getTime();
  const profile = (key, lastMeasuredAt = null) => ({ id: `instagram:${key}`, platform: "instagram", key,
    lastMeasuredAt, hasAvatar: true, removedAt: null });
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": profile("nasa") } };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {}, igBatch: null };
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 90, ...opts }));
    chrome.tabs.update = vi.fn(async (id, opts) => ({ id, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.instagram.com/#socialmate-spy" }));
    chrome.tabs.remove = vi.fn(async () => {});
    chrome.tabs.sendMessage = vi.fn(async () => ({ ok: true, spy: true }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  const log = () => (data.fbw_spy_activity || []).map((e) => `${e.platform}|${e.tone}|${e.text}`);
  it("tries again in 5 min when the automatic batch's tab never answered, the profiles' attempts untouched (1.40)", async () => {
    chrome.tabs.sendMessage = vi.fn(async () => { throw new Error("no receiver"); });
    const tick = spyTick();
    await vi.advanceTimersByTimeAsync(21000);
    await tick;
    expect(log().at(-1)).toMatch(/^instagram\|warn\|Lote encerrado · 0 de 1 perfis \(0 lidos\) — a aba do Instagram não respondeu em 20 s; nova tentativa às \d\d:\d\d$/);
    expect(data.fbw_spy_state.attempts?.["instagram:nasa"]).toBeUndefined();
    expect(data.fbw_spy_state.igTabRetry).toMatchObject({ day: "2026-10-03", n: 1 });
    chrome.tabs.create.mockClear();
    await spyTick();
    expect(chrome.tabs.create).not.toHaveBeenCalled();
    // The network is back five minutes later: the batch opens.
    vi.setSystemTime(Date.now() + 5 * 60000);
    chrome.tabs.sendMessage = vi.fn(async () => ({ ok: true, spy: true }));
    await spyTick();
    expect(chrome.tabs.create).toHaveBeenCalledTimes(1);
  });

  it("spends the attempts once the day's three quick retries are used", async () => {
    data.fbw_spy_state.igTabRetry = { day: "2026-10-03", n: 3, until: now - 1 };
    chrome.tabs.sendMessage = vi.fn(async () => { throw new Error("no receiver"); });
    const tick = spyTick();
    await vi.advanceTimersByTimeAsync(21000);
    await tick;
    expect(log().at(-1)).toContain("abra o Instagram neste Chrome e confira se está logado");
    expect(data.fbw_spy_state.attempts["instagram:nasa"]).toMatchObject({ n: 1 });
  });

  it("starts a private background tab and persists the oldest-first batch capped at 20", async () => {
    data.fbw_spy.profiles = Object.fromEntries(Array.from({ length: 25 }, (_, i) => {
      const p = profile(`p${i}`, now - (i + 1) * 86400000); return [p.id, p];
    }));
    await spyTick();
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: "https://www.instagram.com/#socialmate-spy", active: false });
    expect(data.fbw_spy_state.igBatch).toMatchObject({ own: true, tabId: 90, current: "p24" });
    expect(data.fbw_spy_state.igBatch.pending).toHaveLength(20);
    expect(chrome.tabs.update).toHaveBeenCalledWith(90, { url: "https://www.instagram.com/p24/#socialmate-spy" });
  });

  it("queues visits with the hub metadata contract and throttles across tabs for ten minutes", async () => {
    const msg = { type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa",
      data: { userid: "123", username: "nasa", follower_count: 42, full_name: "NASA", is_private: false } };
    const sender = { tab: { id: 1 }, url: "https://www.instagram.com/nasa/", frameId: 0 };
    expect(await sendMessage(msg, sender)).toMatchObject({ ok: true });
    expect(data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"]).toMatchObject({ followers: 42, source: "visit" });
    expect(data.fbw_spy_queue.profiles["instagram:nasa"]).toMatchObject({ at: now, userId: "123", name: "NASA", private: false });
    await sendMessage({ ...msg, data: { ...msg.data, follower_count: 50 } }, { ...sender, tab: { id: 2 } });
    expect(data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"].followers).toBe(42);
    vi.setSystemTime(now + 600000);
    await sendMessage({ ...msg, data: { ...msg.data, follower_count: 51 } }, sender);
    expect(data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"].followers).toBe(51);
  });

  it("records owned-tab captures as daily, closes it, and preserves the daily navigation budget", async () => {
    await spyTick();
    const result = await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa",
      data: { userid: "123", username: "nasa", follower_count: 42 } },
      { tab: { id: 90 }, url: "https://www.instagram.com/nasa/#socialmate-spy", frameId: 0 });
    expect(result).toMatchObject({ ok: true });
    expect(data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"].source).toBe("daily");
    expect(Object.values(data.fbw_spy_queue.readings)).toEqual([expect.objectContaining({
      profileId: "instagram:nasa", kind: "followers", source: "daily", ok: true, followers: 42 })]);
    expect(data.fbw_spy_state.igDaily.count).toBe(1);
    // The page never completed, so its Reels tab was never asked for: the tab waits for the next step.
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(data.fbw_spy_state.igBatch).toBeNull();
    expect(chrome.tabs.remove).toHaveBeenCalledWith(90);
  });

  it("does not start after twenty navigations even if more profiles are due", async () => {
    data.fbw_spy_state.igDaily = { day: "2026-10-03", count: 20 };
    await spyTick();
    expect(chrome.tabs.create).not.toHaveBeenCalled();
    expect(alarms["fbw-spy-tick"].when).toBeGreaterThan(now);
  });

  it("stops an expired batch, counts pending attempts, and only closes its own tab", async () => {
    data.fbw_spy_state.igBatch = { tabId: 90, own: true, startedAt: now - 900001, pending: ["nasa"] };
    await spyTick();
    expect(data.fbw_spy_state.igBatch).toBeNull();
    expect(data.fbw_spy_state.attempts["instagram:nasa"].n).toBe(1);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(90);
  });

  it("waits between navigations and can resume from persisted state", async () => {
    data.fbw_spy.profiles["instagram:second"] = profile("second");
    await spyTick();
    const nextAt = data.fbw_spy_state.igBatch.nextAt;
    expect(nextAt - now).toBeGreaterThanOrEqual(20000);
    expect(nextAt - now).toBeLessThanOrEqual(40000);
    await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa",
      data: { username: "nasa", follower_count: 42 } },
      { tab: { id: 90 }, url: "https://www.instagram.com/nasa/#socialmate-spy", frameId: 0 });
    vi.clearAllTimers(); // suspension loses timers, not storage
    vi.setSystemTime(nextAt - 1);
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenCalledTimes(1);
    vi.clearAllTimers(); vi.setSystemTime(nextAt);
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/second/#socialmate-spy" });
    expect(data.fbw_spy_state.igDaily.count).toBe(2);
  });

  it("stops on a 429 from the owned tab and never navigates the next profile", async () => {
    data.fbw_spy.profiles["instagram:second"] = profile("second");
    await spyTick();
    igResponseListener({ tabId: 90, statusCode: 429 });
    await spyTick(); // serialize behind the response handler
    expect(data.fbw_spy_state.blocked.instagram).toBeGreaterThan(now);
    expect(data.fbw_spy_state.igBatch).toBeNull();
    expect(chrome.tabs.update).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(90);
  });

  it("does not navigate if 429 arrives during the ownership check", async () => {
    data.fbw_spy.profiles["instagram:second"] = profile("second");
    await spyTick();
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    chrome.tabs.get = vi.fn(async () => {
      igResponseListener({ tabId: 90, statusCode: 429 });
      return { id: 90, url: "https://www.instagram.com/nasa/#socialmate-spy" };
    });
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenCalledTimes(1);
    expect(data.fbw_spy_state.igBatch).toBeNull();
  });

  it("a concurrent confirmed removal wins over passive capture and remains queued", async () => {
    data.fbw_sync = {}; // keep the pending operation visible, with no upload
    const originalGet = chrome.storage.local.get;
    let removal;
    chrome.storage.local.get = async (keys) => {
      const value = await originalGet(keys);
      if (!removal && Array.isArray(keys) && keys[0] === "fbw_spy" && keys.includes("fbw_spy_queue") && keys.includes("fbw_spy_state")) {
        removal = sendMessage({ type: "FBW_SPY_REMOVE", id: "instagram:nasa" });
        for (let i = 0; i < 20; i++) await Promise.resolve();
      }
      return value;
    };
    try {
      await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa",
        data: { username: "nasa", follower_count: 9 } },
        { tab: { id: 1 }, url: "https://www.instagram.com/nasa/" });
      expect(await removal).toEqual({ ok: true });
      expect(data.fbw_spy.profiles["instagram:nasa"]).toBeUndefined();
      expect(data.fbw_spy_queue.ops).toContainEqual(expect.objectContaining({ op: "remove", platform: "instagram", key: "nasa" }));
    } finally { chrome.storage.local.get = originalGet; }
  });

  it("relinquishes a tab the user repurposed instead of navigating or closing it", async () => {
    data.fbw_spy_state.igBatch = { tabId: 90, own: true, startedAt: now, pending: ["nasa"], nextAt: now };
    chrome.tabs.get = vi.fn(async () => ({ id: 90, url: "https://example.com/" }));
    await spyTick();
    expect(data.fbw_spy_state.igBatch).toBeNull();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
  });

  it("does no automatic work when daily is disabled", async () => {
    data.fbw_spy_prefs = { daily: false };
    await spyTick();
    expect(chrome.tabs.create).not.toHaveBeenCalled();
  });

  it("rejects foreign senders and ignores unknown profiles", async () => {
    const msg = { type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa", data: { username: "nasa", follower_count: 9 } };
    await sendMessage(msg, { tab: { id: 1 }, url: "https://example.com/" });
    expect(data.fbw_spy_queue).toBeUndefined();
    await sendMessage({ ...msg, key: "other" }, { tab: { id: 1 }, url: "https://www.instagram.com/" });
    expect(data.fbw_spy_queue).toBeUndefined();
  });
});


describe("Instagram posts per day", () => {
  const now = new Date(2026, 9, 3, 12).getTime();
  const sender = { tab: { id: 7 }, url: "https://www.instagram.com/nasa/", frameId: 0 };
  const posts = [{ id: "3001", createdAt: 1791000000, mediaType: "photo", pinned: false },
    { id: "3002", createdAt: 1791000100, mediaType: "video", pinned: true }];
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": { id: "instagram:nasa", platform: "instagram",
      key: "nasa", removedAt: null } } };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {} };
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("queues the grid's posts of a saved profile and sends them to the hub", async () => {
    expect(await sendMessage({ type: "FBW_SPY_POSTS", platform: "instagram", key: "nasa", posts }, sender))
      .toEqual({ ok: true, queued: 2 });
    expect(Object.keys(data.fbw_spy_queue.posts)).toEqual(["instagram:nasa|3001", "instagram:nasa|3002"]);
    const fetcher = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }));
    vi.stubGlobal("fetch", fetcher);
    await flushSpy();
    const body = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(body.posts).toEqual(posts.map((p) => ({ profileId: "instagram:nasa", ...p,
      code: null, views: null, likes: null, comments: null, exactDate: true })));
    expect(data.fbw_spy_queue.posts).toEqual({});
  });

  it("keeps the newest numbers of a post still waiting in the queue, and says what was read", async () => {
    data.fbw_sync = {}; // keep the queue visible
    await sendMessage({ type: "FBW_SPY_POSTS", platform: "instagram", key: "nasa", posts: [posts[1]] }, sender);
    await sendMessage({ type: "FBW_SPY_POSTS", platform: "instagram", key: "nasa",
      posts: [{ ...posts[1], views: 777, likes: 5 }, { id: "3003", createdAt: 1791000200, mediaType: "photo" }] }, sender);
    expect(data.fbw_spy_queue.posts["instagram:nasa|3002"]).toMatchObject({ views: 777, likes: 5 });
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1)).toBe("@nasa: 2 posts lidos, 1 com visualizações");
  });

  it("refuses posts from another site, a subframe or for a profile that is not saved", async () => {
    const msg = { type: "FBW_SPY_POSTS", platform: "instagram", key: "nasa", posts };
    expect(await sendMessage(msg, { ...sender, url: "https://example.com/" })).toMatchObject({ ok: false });
    expect(await sendMessage(msg, { ...sender, frameId: 3 })).toMatchObject({ ok: false });
    expect(await sendMessage({ ...msg, key: "other" }, sender)).toMatchObject({ ok: false });
    expect(data.fbw_spy_queue).toBeUndefined();
  });
});

describe("first reading: more of a new Instagram profile's grid", () => {
  const now = new Date(2026, 9, 3, 12).getTime();
  const profile = (key) => ({ id: `instagram:${key}`, platform: "instagram", key, lastMeasuredAt: null, hasAvatar: true, removedAt: null });
  const batchTab = { tab: { id: 90 }, url: "https://www.instagram.com/nasa/#socialmate-spy", frameId: 0 };
  const complete = async () => {
    const current = data.fbw_spy_state.igBatch?.current || "nasa";
    tabsUpdatedListener(90, { status: "complete" }, { id: 90, url: `https://www.instagram.com/${current}/#socialmate-spy` });
    await spyTick(); // serialize behind the tab handler
  };
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": profile("nasa"), "instagram:natgeo": profile("natgeo") } };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {}, igBatch: null };
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 90, ...opts }));
    chrome.tabs.update = vi.fn(async (id, opts) => ({ id, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.instagram.com/nasa/#socialmate-spy" }));
    chrome.tabs.remove = vi.fn(async () => {});
    chrome.tabs.sendMessage = vi.fn(async () => ({ ok: true, spy: true }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("asks a profile never read in depth for up to 15 days of grid, and holds the batch for it", async () => {
    await spyTick({ manual: true });
    const current = data.fbw_spy_state.igBatch.current;
    await complete();
    const batchMsg = chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).find((m) => m.type === "FBW_SPY_IG_BATCH");
    // The whole week every time: grid back 15 days on the first reading, then the Reels tab back 7.
    expect(batchMsg).toMatchObject({ usernames: [current], deep: {
      grid: { maxPages: 8, untilSec: Math.floor(now / 1000) - 15 * 86400 },
      reels: { maxPages: 8, untilSec: Math.floor(now / 1000) - 7 * 86400 } } });
    expect(data.fbw_spy_state.igBatch.deep).toBe(current);
    expect(data.fbw_spy_state.igBatch.nextAt).toBeGreaterThanOrEqual(now + 120000);
    // The followers arrive first: the batch must not close the tab under the reading.
    await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: current,
      data: { username: current, follower_count: 42 } }, { ...batchTab, url: `https://www.instagram.com/${current}/#socialmate-spy` });
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
    expect(await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: current, ok: true, pages: 3, done: false, reelsPages: 1 }, batchTab))
      .toMatchObject({ ok: true });
    expect(data.fbw_spy_state.igSeeded[`instagram:${current}`]).toBe(now);
    expect(data.fbw_spy_state.igBatch.deep).toBeNull();
    expect(data.fbw_spy_state.igBatch.nextAt).toBeLessThanOrEqual(now + 40000);
    expect((data.fbw_spy_activity || []).map((e) => e.text))
      .toContain(`@${current}: primeira leitura feita · posts dos últimos 15 dias e visualizações dos reels da semana`);
  });

  it("keeps asking until the tab's bridge is listening (it loads after the page completes)", async () => {
    let calls = 0;
    chrome.tabs.sendMessage = vi.fn(async (_tab, msg) => {
      if (msg.type !== "FBW_SPY_IG_BATCH") return { ok: true, spy: true };
      calls += 1;
      if (calls < 3) throw new Error("Could not establish connection. Receiving end does not exist.");
      return { ok: true };
    });
    await spyTick({ manual: true });
    await complete();
    await vi.advanceTimersByTimeAsync(3000);
    const sent = chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).filter((m) => m.type === "FBW_SPY_IG_BATCH");
    expect(sent).toHaveLength(3);
    expect(sent.every((m) => m.deep?.reels)).toBe(true);
  });

  it("asks only the profile's page, not the page the tab showed before it", async () => {
    await spyTick({ manual: true });
    const current = data.fbw_spy_state.igBatch.current;
    // The tab's previous document (Instagram's home) finishes loading after the navigation started.
    tabsUpdatedListener(90, { status: "complete" }, { id: 90, url: "https://www.instagram.com/#socialmate-spy" });
    await spyTick();
    expect(chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).filter((m) => m.type === "FBW_SPY_IG_BATCH")).toHaveLength(0);
    expect(data.fbw_spy_state.igBatch.deepAsked ?? []).toEqual([]);
    tabsUpdatedListener(90, { status: "complete" }, { id: 90, url: `https://www.instagram.com/${current}/#socialmate-spy` });
    await spyTick();
    const sent = chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).filter((m) => m.type === "FBW_SPY_IG_BATCH");
    expect(sent).toHaveLength(1);
    expect(sent[0].deep?.reels).toBeTruthy();
  });

  // Seen live on 1.15.3 (20/10): the numbers come in the page's first second, before
  // "complete", which cleared the profile and skipped its Reels tab (12 of 18 at night).
  it("still reads the Reels tab when the followers arrive before the page completes", async () => {
    data.fbw_spy_state.igSeeded = { "instagram:nasa": 1, "instagram:natgeo": 1 };
    await spyTick({ manual: true });
    const current = data.fbw_spy_state.igBatch.current;
    const page = { ...batchTab, url: `https://www.instagram.com/${current}/#socialmate-spy` };
    await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: current,
      data: { username: current, follower_count: 42 } }, page);
    tabsUpdatedListener(90, { status: "complete" }, { id: 90, url: page.url });
    await spyTick();
    const deep = chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).find((m) => m.type === "FBW_SPY_IG_BATCH" && m.deep);
    expect(deep).toMatchObject({ usernames: [current], deep: { reels: { maxPages: 8 } } });
    expect(data.fbw_spy_state.igBatch.deep).toBe(current);
  });

  it("keeps the tab open for the last profile's Reels tab when its followers come first", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": profile("nasa") } };
    data.fbw_spy_state.igSeeded = { "instagram:nasa": 1 };
    await spyTick({ manual: true });
    const page = { ...batchTab, url: "https://www.instagram.com/nasa/#socialmate-spy" };
    await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa",
      data: { username: "nasa", follower_count: 42 } }, page);
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
    tabsUpdatedListener(90, { status: "complete" }, { id: 90, url: page.url });
    await spyTick();
    expect(chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).some((m) => m.type === "FBW_SPY_IG_BATCH" && m.deep?.reels)).toBe(true);
  });

  it("reads back 7 days on the grid of a profile already read in depth", async () => {
    data.fbw_spy_state.igSeeded = { "instagram:nasa": 1, "instagram:natgeo": 1 };
    await spyTick({ manual: true });
    await complete();
    const batchMsg = chrome.tabs.sendMessage.mock.calls.map((c) => c[1]).find((m) => m.type === "FBW_SPY_IG_BATCH");
    expect(batchMsg.deep.grid.untilSec).toBe(Math.floor(now / 1000) - 7 * 86400);
  });

  it("tells in plain words what a reading covered, or why it could not", async () => {
    data.fbw_spy_state.igSeeded = { "instagram:nasa": 1, "instagram:natgeo": 1 };
    await spyTick({ manual: true });
    const current = data.fbw_spy_state.igBatch.current;
    await complete();
    await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: current, ok: true, pages: 0, done: true, reelsPages: 0, reelsError: "no_reels_tab" }, batchTab);
    await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: current, ok: false, pages: 0, error: "no_grid" }, batchTab);
    const texts = (data.fbw_spy_activity || []).map((e) => e.text);
    expect(texts).toContain(`@${current}: semana em dia · posts dos últimos 7 dias (o perfil não tem reels)`);
    expect(texts).toContain(`@${current}: não deu para ler a semana inteira — a página do perfil não carregou os posts; tento de novo na próxima leitura`);
    expect(texts.join(" ")).not.toMatch(/grid|página(s)? \+|no_|DBG/);
  });

  it("reports each Reels tab reading to the hub, which ends the views windows there", async () => {
    data.fbw_spy_state.igSeeded = { "instagram:nasa": 1, "instagram:natgeo": 1 };
    await spyTick({ manual: true });
    const current = data.fbw_spy_state.igBatch.current;
    await complete();
    await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: current, ok: true, pages: 2, done: true, reelsPages: 3 }, batchTab);
    vi.setSystemTime(now + 1000);
    await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: current, ok: true, pages: 2, done: true, reelsPages: 0, reelsError: "no_reels" }, batchTab);
    expect(data.fbw_spy_state.igViewsAt).toEqual({ [`instagram:${current}`]: now }); // the failed one is not fresh
    const reels = Object.values(data.fbw_spy_queue.readings).filter((r) => r.kind === "reels");
    expect(reels).toEqual([
      { profileId: `instagram:${current}`, at: now, kind: "reels", source: "manual", ok: true, pages: 3 },
      { profileId: `instagram:${current}`, at: now + 1000, kind: "reels", source: "manual", ok: false, error: "no_reels" },
    ]);
  });

  it("ignores a done message from a tab that is not the batch's", async () => {
    await spyTick({ manual: true });
    expect(await sendMessage({ type: "FBW_SPY_IG_DEEP_DONE", key: "nasa", ok: true, pages: 1 },
      { tab: { id: 5 }, url: "https://www.instagram.com/nasa/", frameId: 0 })).toMatchObject({ ok: false });
    expect(data.fbw_spy_state.igSeeded).toBeUndefined();
  });
});

describe("spy queue acknowledgement", () => {
  it("has one upload owner even when two callers enter before storage resolves", async () => {
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy_queue = { ops: [{ op: "save", platform: "instagram", key: "nasa", at: 1 }], profiles: {}, snapshots: {}, errors: {} };
    const bodies = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }));
    const [first, second] = await Promise.all([flushSpy(), flushSpy()]);
    expect(first.ok).toBe(true);
    expect(second.skipped).toBe("busy");
    expect(bodies).toHaveLength(1);
  });

  it("removes acknowledged cloned entries while retaining captures arriving during upload", async () => {
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy_queue = { ops: [], profiles: { old: { id: "old", at: 1 } },
      snapshots: { "instagram:nasa|2026-10-03": { profileId: "instagram:nasa", day: "2026-10-03", measuredAt: 1, followers: 1 } },
      errors: { old: { id: "old", error: "network", at: 1 } } };
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      expect(JSON.parse(options.body).errors[0]).toMatchObject({ profileId: "old" });
      data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"].measuredAt = 2;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }));
    expect((await flushSpy()).ok).toBe(true);
    expect(data.fbw_spy_queue.profiles).toEqual({});
    expect(data.fbw_spy_queue.errors).toEqual({});
    expect(data.fbw_spy_queue.snapshots["instagram:nasa|2026-10-03"].measuredAt).toBe(2);
  });
});

// Regression coverage for the 2026-10-03 Spy review. Chrome and HTTP are the
// external boundaries; the worker, persistent queue and scheduling run for real.
describe("Spy collection and synchronization regressions", () => {
  const now = new Date(2026, 9, 3, 8).getTime();
  const fb = { id: "facebook:nasa", platform: "facebook", key: "nasa", removedAt: null,
    listUpdatedAt: 1, lastMeasuredAt: null };
  const emptyQueue = () => ({ ops: [], profiles: {}, snapshots: {}, errors: {} });
  const html = '"profile_social_context":{"text":"42 followers"}';
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: now, profiles: { [fb.id]: { ...fb } } };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {} };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it.each([
    [404, "", "not_found"], [200, "<html>no stats</html>", "parse_failed"],
    [429, "", "rate_limited"],
  ])("counts HTTP %s failures once before allowing another attempt", async (status, body, error) => {
    const fetcher = vi.fn(async () => ({ status, text: async () => body }));
    expect(await measureFbProfile(fb, "daily", fetcher)).toMatchObject({ ok: false, error });
    expect(data.fbw_spy_state.attempts[fb.id]).toEqual({ n: 1, at: now });
    expect((await measureFbProfile(fb, "daily", fetcher)).ok).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("coalesces simultaneous manual and daily Facebook measurements", async () => {
    let release;
    const started = new Promise((resolve) => { release = resolve; });
    let requested;
    const request = new Promise((resolve) => { requested = resolve; });
    const fetcher = vi.fn(async () => { requested(); await started; return { status: 200, text: async () => html }; });
    const first = measureFbProfile(fb, "daily", fetcher);
    await request;
    const second = measureFbProfile(fb, "visit", fetcher);
    release();
    expect((await first).ok).toBe(true);
    expect((await second).ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(data.fbw_spy_state.attempts[fb.id].n).toBe(1);
  });

  it("lets an explicit measure-one bypass the daily cooldown but not a platform block", async () => {
    data.fbw_spy_state.attempts = { [fb.id]: { n: 2, at: now - 60000 } };
    const fetcher = vi.fn(async () => ({ status: 200, text: async () => html }));
    vi.stubGlobal("fetch", fetcher);
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: fb.id })).toMatchObject({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
    data.fbw_spy_state.blocked = { facebook: now + 3600000 };
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: fb.id })).toMatchObject({ ok: false, code: "cooldown" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("ignores loading and title updates and collects once on completion", async () => {
    const fetcher = vi.fn(async () => ({ status: 200, text: async () => html }));
    vi.stubGlobal("fetch", fetcher);
    const tab = { id: 4, url: "https://www.facebook.com/nasa" };
    tabsUpdatedListener(4, { status: "loading" }, tab);
    tabsUpdatedListener(4, { title: "NASA" }, tab);
    for (let i = 0; i < 30; i++) await Promise.resolve();
    expect(fetcher).not.toHaveBeenCalled();
    tabsUpdatedListener(4, { status: "complete" }, tab);
    for (let i = 0; i < 60; i++) await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("resets yesterday's attempts even when a visit precedes the daily tick", async () => {
    data.fbw_spy_state = { day: "2026-10-02", attempts: {
      "facebook:other": { n: 2, at: now - 86400000 },
    }, blocked: {} };
    await measureFbProfile(fb, "visit", async () => ({ status: 200, text: async () => html }));
    expect(data.fbw_spy_state.day).toBe("2026-10-03");
    expect(data.fbw_spy_state.attempts).toEqual({ [fb.id]: { n: 1, at: now } });
  });

  it.each([
    [{ attempts: { [fb.id]: { n: 1, at: now } } }, now + 6 * 3600000],
    [{ blocked: { facebook: now + 12 * 3600000 } }, now + 12 * 3600000],
  ])("schedules the earliest retry or unblock within today", async (state, expected) => {
    Object.assign(data.fbw_spy_state, state);
    await scheduleSpy();
    expect(alarms["fbw-spy-tick"]).toEqual({ when: expected });
  });

  it("keeps a sync wakeup when a removal arrives during upload with daily disabled", async () => {
    data.fbw_spy_prefs = { daily: false };
    data.fbw_spy_queue = { ...emptyQueue(), ops: [{ op: "save", ...fb, at: 1 }] };
    let respond, requested;
    const request = new Promise((resolve) => { requested = resolve; });
    const bodies = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      if (bodies.length === 1) { requested(); return new Promise((resolve) => { respond = resolve; }); }
      return { ok: true, json: async () => ({ ok: true, profiles: [{ ...fb, removedAt: now, listUpdatedAt: now }] }) };
    }));
    const first = flushSpy(); await request;
    expect(await sendMessage({ type: "FBW_SPY_REMOVE", id: fb.id })).toEqual({ ok: true });
    respond({ ok: true, json: async () => ({ ok: true, profiles: [fb] }) });
    await first;
    expect(alarms["fbw-spy-sync"]).toBeDefined();
    await vi.advanceTimersByTimeAsync(4000);
    expect(bodies).toHaveLength(2);
    expect(bodies[1].ops[0]).toMatchObject({ op: "remove", id: fb.id });
    expect(data.fbw_spy_queue.ops).toEqual([]);
    expect(alarms["fbw-spy-sync"]).toBeUndefined();
  });

  it("splits a large offline backlog of snapshots into bounded requests", async () => {
    const pad = "x".repeat(1_500_000);
    data.fbw_spy_queue = { ...emptyQueue(), ops: [{ op: "save", ...fb, at: 1 }], snapshots: Object.fromEntries(
      [1, 2, 3, 4].map((d) => [`${fb.id}|2026-09-0${d}`, { profileId: fb.id, day: `2026-09-0${d}`, measuredAt: d, followers: d, note: pad }]),
    ) };
    const sizes = [];
    const bodies = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      sizes.push(options.body.length); bodies.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ ok: true, profiles: [fb] }) };
    }));
    expect((await flushSpy()).ok).toBe(true);
    expect(bodies.length).toBeGreaterThan(1);
    expect(Math.max(...sizes)).toBeLessThan(4_100_000);
    expect(bodies[0].ops).toHaveLength(1);
    expect(bodies.flatMap((b) => b.snapshots || [])).toHaveLength(4);
    expect(data.fbw_spy_queue.snapshots).toEqual({});
  });

  it("keeps the local list when a metadata-only upload reaches a hub that does not know it", async () => {
    data.fbw_spy_queue = { ...emptyQueue(), snapshots: { [`${fb.id}|2026-10-03`]: { profileId: fb.id, day: "2026-10-03", measuredAt: now, followers: 1 } } };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true, profiles: [] }) })));
    await flushSpy();
    expect(data.fbw_spy.profiles[fb.id]).toBeDefined();
  });

  it("rolls back an unaccepted save and reports rejection instead of a phantom profile", async () => {
    const existing = { id: "instagram:existing", platform: "instagram", key: "existing", listUpdatedAt: 1, removedAt: null };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ ok: true,
      results: { ops: { applied: 0, skipped: 0, invalid: 1 } }, max: 1, profiles: [existing] }) })));
    const result = await sendMessage({ type: "FBW_SPY_SAVE", platform: "instagram", key: "overflow" });
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(data.fbw_spy.profiles["instagram:overflow"]).toBeUndefined();
    expect(data.fbw_spy_queue.ops).toEqual([]);
  });

  it("measures one Instagram profile by hand: a manual batch of that profile alone", async () => {
    data.fbw_spy.profiles["instagram:nasa"] = { id: "instagram:nasa", platform: "instagram", key: "nasa", removedAt: null };
    data.fbw_spy.profiles["instagram:natgeo"] = { id: "instagram:natgeo", platform: "instagram", key: "natgeo", removedAt: null };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {}, igBatch: null };
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 90, ...opts }));
    chrome.tabs.update = vi.fn(async (id, opts) => ({ id, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.instagram.com/#socialmate-spy" }));
    chrome.tabs.sendMessage = vi.fn(async () => ({ ok: true, spy: true }));
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:nasa" })).toMatchObject({ ok: true });
    expect(data.fbw_spy_state.igBatch).toMatchObject({ pending: ["nasa"], current: "nasa", manualAt: expect.any(Number) });
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/nasa/#socialmate-spy" });
  });
});

describe("Facebook reels in the daily reading", () => {
  const now = new Date(2026, 9, 3, 8).getTime();
  const fb = { id: "facebook:61589642519378", platform: "facebook", key: "61589642519378", removedAt: null,
    listUpdatedAt: 1, lastMeasuredAt: null, reels: { status: "done", count: 2, recent: ["2209826979599001"] } };
  const reelNode = (id, created) => ({ profile_reel_node: { node: { __typename: "Story", creation_time: created, actors: [{ id: "6" }],
    attachments: [{ media: { __typename: "Video", id, created_time: created, play_count_reduced: "1.2K" } }] } } });
  const reelsHtml = (ids) => `"profile_social_context":{"text":"1.5M followers"}<script type="application/json" data-sjs>${JSON.stringify({
    x: { aggregated_fb_shorts: { edges: ids.map((id, i) => reelNode(id, 1791000000 - i)), page_info: { end_cursor: "C", has_next_page: true } } },
  })}</script>`;
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: now, profiles: { [fb.id]: { ...fb } } };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {} };
    data.fbw_spy_queue = undefined;
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("reads followers and the newest reels from the reels tab in one request", async () => {
    const fetcher = vi.fn(async () => ({ status: 200, text: async () => reelsHtml(["2209826979599002", "2209826979599001"]) }));
    expect((await measureFbProfile(fb, "daily", fetcher)).ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe("https://www.facebook.com/profile.php?id=61589642519378&sk=reels_tab");
    const q = data.fbw_spy_queue;
    expect(Object.keys(q.reels).sort()).toEqual([`${fb.id}|2209826979599001`, `${fb.id}|2209826979599002`]);
    expect(Object.values(q.snapshots)[0]).toMatchObject({ followers: 1_500_000 });
    const readings = Object.values(q.readings).map((r) => [r.kind, r.source, r.ok, r.followers ?? r.reelsAdded]);
    expect(readings).toEqual(expect.arrayContaining([["followers", "daily", true, 1_500_000], ["reels", "daily", true, 1]]));
  });

  it("records a failed reading with its reason and origin", async () => {
    await measureFbProfile(fb, "visit", async () => ({ status: 404, text: async () => "" }));
    expect(Object.values(data.fbw_spy_queue.readings)).toEqual([
      expect.objectContaining({ profileId: fb.id, kind: "followers", source: "visit", ok: false, error: "not_found" }),
    ]);
  });

  it("sends reels, reading states and readings to the hub and clears them", async () => {
    data.fbw_spy_queue = { ops: [], profiles: {}, snapshots: {}, errors: {},
      reels: { [`${fb.id}|2209826979599002`]: { profileId: fb.id, id: "2209826979599002", createdAt: 1, duration: null, views: 5 } },
      reelsStatus: { [fb.id]: { profileId: fb.id, status: "running", at: 1 } },
      readings: { [`${fb.id}|1|reels`]: { profileId: fb.id, at: 1, kind: "reels", source: "initial", ok: true, reelsAdded: 1 } } };
    const bodies = [];
    vi.stubGlobal("fetch", vi.fn(async (_u, o) => { bodies.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ ok: true, profiles: [fb] }) }; }));
    expect((await flushSpy()).ok).toBe(true);
    expect(bodies[0]).toMatchObject({ reels: [expect.objectContaining({ id: "2209826979599002" })],
      reelsStatus: [{ profileId: fb.id, status: "running", at: 1 }], readings: [expect.objectContaining({ kind: "reels" })] });
    expect(data.fbw_spy_queue).toMatchObject({ reels: {}, reelsStatus: {}, readings: {} });
  });
});

describe("Facebook first full reels reading", () => {
  const now = new Date(2026, 9, 3, 8).getTime();
  const pid = "facebook:61589642519378";
  const fb = (reels) => ({ id: pid, platform: "facebook", key: "61589642519378", removedAt: null, listUpdatedAt: 1,
    lastMeasuredAt: now, reels });
  const rows = (from, n) => Array.from({ length: n }, (_, i) => ({ id: String(2209826979590000 + from + i), createdAt: 1, duration: null, views: 1 }));
  let pages;
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {} };
    data.fbw_spy_queue = undefined;
    pages = [];
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 77, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.facebook.com/profile.php?id=61589642519378&sk=reels_tab#socialmate-reels" }));
    chrome.tabs.remove = vi.fn(async () => {});
    chrome.tabs.sendMessage = vi.fn(async (_tab, msg) => { pages.push(msg); return pages.length <= script.length ? script[pages.length - 1] : { ok: false, error: "x" }; });
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });
  let script = [];
  const run = async (steps) => { for (let i = 0; i < steps; i++) { await advanceReelsJob(); vi.setSystemTime(Date.now() + 41_000); } };

  it("pages through every reel in its own tab, slowly, and marks the reading done", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "pending", count: 0, recent: [] }) } };
    script = [
      { ok: true, rows: rows(0, 10), hasNext: true, cursor: "C1", collectionId: "COLL" },
      { ok: true, rows: rows(10, 10), hasNext: true, cursor: "C2", collectionId: "COLL" },
      { ok: true, rows: rows(20, 3), hasNext: false, cursor: null, collectionId: "COLL" },
    ];
    await run(5);
    expect(chrome.tabs.create).toHaveBeenCalledWith(expect.objectContaining({ active: false,
      url: "https://www.facebook.com/profile.php?id=61589642519378&sk=reels_tab#socialmate-reels" }));
    expect(pages.map((m) => [m.type, m.cursor ?? null, m.collectionId ?? null])).toEqual([
      ["FBW_SPY_REELS_PAGE", null, null], ["FBW_SPY_REELS_PAGE", "C1", "COLL"], ["FBW_SPY_REELS_PAGE", "C2", "COLL"],
    ]);
    const q = data.fbw_spy_queue;
    expect(Object.keys(q.reels)).toHaveLength(23);
    expect(q.reelsStatus[pid]).toMatchObject({ status: "done" });
    expect(Object.values(q.readings)).toEqual([expect.objectContaining({ kind: "reels", source: "initial", ok: true, reelsAdded: 23, pages: 3 })]);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(77);
    expect(data.fbw_spy_state.reelsJob).toBeNull();
  });

  it("waits at least twenty seconds between pages", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "pending", count: 0, recent: [] }) } };
    script = [{ ok: true, rows: rows(0, 10), hasNext: true, cursor: "C1", collectionId: "COLL" }, { ok: true, rows: rows(10, 1), hasNext: false }];
    await advanceReelsJob();
    await advanceReelsJob();
    vi.setSystemTime(now + 19_000);
    await advanceReelsJob();
    expect(pages).toHaveLength(1);
  });

  it("stops for the day after thirty pages and resumes from the saved cursor", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "pending", count: 0, recent: [] }) } };
    script = Array.from({ length: 40 }, (_, i) => ({ ok: true, rows: rows(i * 10, 10), hasNext: true, cursor: `C${i + 1}`, collectionId: "COLL" }));
    await run(40);
    expect(pages).toHaveLength(30);
    expect(data.fbw_spy_state.reelsJob).toBeNull();
    expect(data.fbw_spy_state.reelsProgress[pid]).toEqual({ cursor: "C30", collectionId: "COLL" });
    expect(Object.values(data.fbw_spy_queue.readings)[0]).toMatchObject({ ok: true, pages: 30, reelsAdded: 300 });
    vi.setSystemTime(new Date(2026, 9, 4, 8).getTime());
    pages = []; script = [{ ok: true, rows: rows(900, 2), hasNext: false }];
    await run(3);
    expect(pages[0]).toMatchObject({ cursor: "C30", collectionId: "COLL" });
  });

  it("catches up after a busy day and stops at the first reel it already had", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "done", count: 50, recent: [String(2209826979590015)] }) } };
    data.fbw_spy_state.reelsCatchup = { [pid]: true };
    script = [
      { ok: true, rows: rows(0, 10), hasNext: true, cursor: "C1", collectionId: "COLL" },
      { ok: true, rows: rows(10, 10), hasNext: true, cursor: "C2", collectionId: "COLL" },
    ];
    await run(5);
    expect(pages).toHaveLength(2);
    expect(Object.values(data.fbw_spy_queue.readings)[0]).toMatchObject({ kind: "reels", source: "catchup", ok: true, reelsAdded: 19 });
    expect(data.fbw_spy_state.reelsCatchup[pid]).toBeUndefined();
  });

  it("pauses Facebook and logs the failure when the session is gone", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "pending", count: 0, recent: [] }) } };
    script = [{ ok: false, error: "login_required" }];
    await run(3);
    expect(data.fbw_spy_state.blocked.facebook).toBeGreaterThan(now);
    expect(Object.values(data.fbw_spy_queue.readings)).toEqual([expect.objectContaining({ kind: "reels", ok: false, error: "login_required" })]);
    expect(chrome.tabs.remove).toHaveBeenCalledWith(77);
  });

  it("keeps the worker waking every minute while reels are still to be read", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "pending", count: 0, recent: [] }) } };
    await scheduleSpy();
    expect(alarms["fbw-spy-tick"]).toEqual({ delayInMinutes: 1 });
  });

  it("does not measure followers again when the reels tab it opened loads", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: { ...fb({ status: "running", count: 0, recent: [] }), lastMeasuredAt: null } } };
    const fetcher = vi.fn(async () => ({ status: 200, text: async () => "" }));
    vi.stubGlobal("fetch", fetcher);
    tabsUpdatedListener(77, { status: "complete" }, { id: 77, url: "https://www.facebook.com/profile.php?id=61589642519378&sk=reels_tab#socialmate-reels" });
    for (let i = 0; i < 40; i++) await Promise.resolve();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("asks for a catch-up when every reel of the daily page is new", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fb({ status: "done", count: 9, recent: ["2209826979500000"] }) } };
    const node = (id) => ({ profile_reel_node: { node: { __typename: "Story", creation_time: 1, actors: [{ id: "6" }],
      attachments: [{ media: { __typename: "Video", id, created_time: 1 } }] } } });
    const html = `"profile_social_context":{"text":"10 followers"}<script type="application/json">${JSON.stringify({ x: { id: "COLL",
      aggregated_fb_shorts: { edges: rows(0, 10).map((r) => node(r.id)), page_info: { end_cursor: "C", has_next_page: true } } } })}</script>`;
    await measureFbProfile({ ...fb(), lastMeasuredAt: null, reels: data.fbw_spy.profiles[pid].reels }, "daily", async () => ({ status: 200, text: async () => html }));
    expect(data.fbw_spy_state.reelsCatchup).toEqual({ [pid]: true });
  });
});

describe("Medir agora measures every profile on demand", () => {
  const now = new Date(2026, 9, 3, 15).getTime();
  const ig = (key, lastMeasuredAt) => ({ id: `instagram:${key}`, platform: "instagram", key, lastMeasuredAt,
    hasAvatar: true, removedAt: null });
  const fb = (key, lastMeasuredAt) => ({ id: `facebook:${key}`, platform: "facebook", key, lastMeasuredAt,
    removedAt: null, reels: { status: "done", count: 0, recent: [] } });
  const observe = (key) => sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key,
    data: { username: key, follower_count: 42 } },
    { tab: { id: 90 }, url: `https://www.instagram.com/${key}/#socialmate-spy`, frameId: 0 });
  let fbRequests;
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy_state = { day: "2026-10-03", attempts: {}, blocked: {}, igBatch: null };
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 90, ...opts }));
    chrome.tabs.update = vi.fn(async (id, opts) => ({ id, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.instagram.com/#socialmate-spy" }));
    chrome.tabs.remove = vi.fn(async () => {});
    chrome.tabs.sendMessage = vi.fn(async () => ({ ok: true, spy: true }));
    fbRequests = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      if (String(url).includes("facebook.com")) {
        fbRequests.push(String(url));
        return { status: 200, url, text: async () => '"profile_social_context":{"text":"42 followers"}' };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }));
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("re-reads Instagram profiles already measured today or waiting for a retry", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {
      "instagram:nasa": ig("nasa", now - 3600000), "instagram:natgeo": ig("natgeo", now - 7200000) } };
    data.fbw_spy_state.attempts = { "instagram:nasa": { n: 2, at: now - 60000 } };
    await spyTick({ manual: true });
    expect(chrome.tabs.create).toHaveBeenCalledTimes(1);
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo", "nasa"]);
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/natgeo/#socialmate-spy" });
  });

  it("keeps going through the batch and records the reading as manual", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {
      "instagram:nasa": ig("nasa", now - 3600000), "instagram:natgeo": ig("natgeo", now - 7200000) } };
    await spyTick({ manual: true });
    expect(await observe("natgeo")).toMatchObject({ ok: true });
    expect(Object.values(data.fbw_spy_queue.readings)).toEqual([expect.objectContaining({
      profileId: "instagram:natgeo", source: "manual", ok: true })]);
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/nasa/#socialmate-spy" });
    expect(await observe("nasa")).toMatchObject({ ok: true });
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(data.fbw_spy_state.igBatch).toBeNull();
  });

  it("widens a running daily batch instead of ignoring the click", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {
      "instagram:nasa": ig("nasa", null), "instagram:natgeo": { ...ig("natgeo", now - 3600000), viewsReadAt: now - 3 * 3600000 } } };
    await spyTick();
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["nasa"]);
    await spyTick({ manual: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["nasa", "natgeo"]);
    expect(await observe("nasa")).toMatchObject({ ok: true });
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/natgeo/#socialmate-spy" });
  });

  it("still respects an Instagram pause and the daily navigation cap", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000) } };
    data.fbw_spy_state.blocked = { instagram: now + 3600000 };
    await spyTick({ manual: true });
    data.fbw_spy_state.blocked = {};
    data.fbw_spy_state.igDaily = { day: "2026-10-03", count: 20 };
    await spyTick({ manual: true });
    expect(chrome.tabs.create).not.toHaveBeenCalled();
  });

  const log = () => (data.fbw_spy_activity || []).map((e) => `${e.platform}|${e.tone}|${e.text}`);

  it("tells the panel each step of a manual pass, with counts and outcomes", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000),
      "facebook:a": { ...fb("a", now - 3600000), name: "Página A" } } };
    await spyTick({ manual: true });
    await observe("nasa");
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick(); // the page never completed: the next step closes the batch
    vi.clearAllTimers();
    expect(log()).toEqual([
      "null|info|Medir agora: pedido recebido",
      "facebook|info|1 perfil na fila · 1 por minuto",
      "facebook|ok|Página A: 42 seguidores · Medir agora",
      "instagram|info|Lote manual com 1 perfil · abrindo aba do Instagram em segundo plano, 1 perfil a cada 20–40 s",
      "instagram|info|Abrindo @nasa (1 de 1)",
      "instagram|ok|@nasa: 42 seguidores · Medir agora",
      "instagram|ok|Lote concluído · 1 de 1 perfis (1 lido) · aba fechada",
    ]);
  });

  it("counts a profile whose page never answered as a failure, by its handle", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {
      "instagram:nasa": { ...ig("nasa", now - 3600000), name: "NASA" }, "instagram:natgeo": ig("natgeo", now - 7200000) } };
    await spyTick({ manual: true });
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(data.fbw_spy_state.igBatch.failed).toBe(1);
    await observe("nasa");
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(log()).toContain("instagram|warn|@natgeo: a página abriu mas não trouxe os números");
    expect(log().at(-1)).toBe("instagram|warn|Lote concluído · 2 de 2 perfis (1 lido, 1 com falha) · aba fechada");
  });

  it("uses the daily Instagram cap set in Options", async () => {
    data.fbw_spy_prefs = { daily: true, igLimit: 1 };
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000),
      "instagram:natgeo": ig("natgeo", now - 7200000) } };
    await spyTick({ manual: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo"]);
    expect(log()).toContain("instagram|info|Lote manual com 1 perfil (1 fica para amanhã: limite de 1 por dia, ajustável em Opções) · abrindo aba do Instagram em segundo plano, 1 perfil a cada 20–40 s");
    await observe("natgeo");
    data.fbw_spy_prefs = { daily: true, igLimit: 3 };
    vi.setSystemTime(now + 60000);
    await spyTick({ manual: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["nasa", "natgeo"]);
  });

  it("skips profiles whose views were read in the last 2 h, here or by another browser", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000), "instagram:natgeo": ig("natgeo", now - 7200000),
      // Read in another browser: the hub's list says when.
      "instagram:spacex": { ...ig("spacex", now - 3600000), viewsReadAt: now - 1800000 } } };
    data.fbw_spy_state.igViewsAt = { "instagram:nasa": now - 3600000, "instagram:natgeo": now - 3 * 3600000 };
    await spyTick({ manual: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo"]);
    expect(log()).toContain("instagram|info|Lote manual com 1 perfil (2 com views lidas nas últimas 2 h ficam de fora) · abrindo aba do Instagram em segundo plano, 1 perfil a cada 20–40 s");
  });

  it("puts never-read views first and keeps a profile the user visits while the batch runs", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {
      "instagram:nasa": { ...ig("nasa", now - 3 * 3600000), viewsReadAt: now - 3 * 3600000 },
      // Visited a minute ago, views never read: it used to go last, and a cap cut it.
      "instagram:natgeo": ig("natgeo", now - 60000) } };
    await spyTick({ manual: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo", "nasa"]);
    // The user opens @nasa in a tab of their own: its followers are read, not its views.
    vi.setSystemTime(now + 5000);
    expect(await sendMessage({ type: "FBW_SPY_OBSERVE", platform: "instagram", key: "nasa", data: { username: "nasa", follower_count: 42 } },
      { tab: { id: 5 }, url: "https://www.instagram.com/nasa/", frameId: 0 })).toMatchObject({ ok: true });
    expect(await observe("natgeo")).toMatchObject({ ok: true });
    vi.clearAllTimers(); vi.setSystemTime(data.fbw_spy_state.igBatch.nextAt);
    await spyTick();
    expect(chrome.tabs.update).toHaveBeenLastCalledWith(90, { url: "https://www.instagram.com/nasa/#socialmate-spy" });
  });

  it("says so when every Instagram profile had its views read in the last 2 h", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000) } };
    data.fbw_spy_state.igViewsAt = { "instagram:nasa": now - 60000 };
    await spyTick({ manual: true });
    expect(chrome.tabs.create).not.toHaveBeenCalled();
    expect(log()).toContain("instagram|info|Medir agora: todos os perfis do Instagram tiveram as views lidas nas últimas 2 h");
  });

  it("explains why a click did not open Instagram", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000) } };
    data.fbw_spy_state.igDaily = { day: "2026-10-03", count: 20 };
    await spyTick({ manual: true });
    expect(log()).toContain("instagram|warn|Limite de 20 leituras do Instagram hoje já atingido · Medir agora volta amanhã (o limite se ajusta em Opções)");
    data.fbw_spy_state.blocked = { instagram: now + 3600000 };
    data.fbw_spy_state.blockedReason = { instagram: "login_required" };
    await spyTick({ manual: true });
    expect(log().at(-1)).toMatch(/^instagram\|warn\|Medir agora não abriu o Instagram: em pausa até \d\d:\d\d \(a rede pediu login/);
  });

  it("says when the batch tab never answered", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000) } };
    chrome.tabs.sendMessage = vi.fn(async () => { throw new Error("no receiver"); });
    const tick = spyTick({ manual: true });
    await vi.advanceTimersByTimeAsync(21000);
    await tick;
    expect(log().at(-1)).toBe("instagram|warn|Lote encerrado · 0 de 1 perfis (0 lidos) — a aba do Instagram não respondeu em 20 s; abra o Instagram neste Chrome e confira se está logado");
  });

  it("records the hub upload result and logs only the first failure and the recovery", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: {} };
    data.fbw_spy_queue = { ops: [], profiles: {}, snapshots: {}, errors: {}, readings: { r: { profileId: "x", at: 1 } } };
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await flushSpy({ attempt: 9 });
    await flushSpy({ attempt: 9 });
    expect(data.fbw_spy_hub).toMatchObject({ ok: false, status: 0, at: now });
    expect(log()).toEqual(["hub|error|Envio ao hub falhou (hub fora do ar ou sem rede) · os registros ficam guardados e o envio é tentado de novo"]);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })));
    await flushSpy();
    expect(data.fbw_spy_hub).toMatchObject({ ok: true, sent: 1 });
    expect(log().at(-1)).toBe("hub|ok|Envio ao hub voltou a funcionar · 1 registro enviado");
  });

  it("refuses Medir agora with the routines off; one Instagram profile by hand still runs, and only it", async () => {
    data.fbw_spy_prefs = { daily: false };
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000),
      "instagram:natgeo": ig("natgeo", now - 7200000), "facebook:a": fb("a", now - 3600000) } };
    expect(await spyTick({ manual: true })).toMatchObject({ ok: false, error: "disabled" });
    expect(chrome.tabs.create).not.toHaveBeenCalled();
    expect(fbRequests).toHaveLength(0);
    expect(log()).toContain("null|warn|Rotinas desligadas · ligue no topo da aba Spy para medir todos os perfis");
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:natgeo" })).toMatchObject({ ok: true });
    expect(chrome.tabs.create).toHaveBeenCalledTimes(1);
    expect(data.fbw_spy_state.igBatch).toMatchObject({ pending: ["natgeo"], manualAt: expect.any(Number) });
    await scheduleSpy();
    expect(alarms["fbw-spy-tick"]).toEqual({ delayInMinutes: 1 });
    expect(await observe("natgeo")).toMatchObject({ ok: true });
    expect(Object.values(data.fbw_spy_queue.readings)).toEqual([expect.objectContaining({ profileId: "instagram:natgeo", source: "manual", ok: true })]);
    vi.clearAllTimers(); vi.setSystemTime((data.fbw_spy_state.igBatch?.nextAt ?? now) + 1);
    await spyTick();
    expect(fbRequests).toHaveLength(0);
    expect(chrome.tabs.update).not.toHaveBeenCalledWith(90, { url: "https://www.instagram.com/nasa/#socialmate-spy" });
    expect(data.fbw_spy_state.igBatch).toBeNull();
    await scheduleSpy();
    expect(alarms["fbw-spy-tick"]).toBeUndefined();
  });

  it("one Instagram profile by hand is read even with its views read minutes ago (socialMate 1.39)", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": { ...ig("nasa", now - 60000), viewsReadAt: now - 60000 } } };
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:nasa" })).toMatchObject({ ok: true });
    expect(data.fbw_spy_state.igBatch).toMatchObject({ pending: ["nasa"], manualAt: expect.any(Number) });
  });

  it("a click on a profile while its batch runs does not queue it twice", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": ig("nasa", now - 3600000), "instagram:natgeo": ig("natgeo", now - 7200000) } };
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:natgeo" })).toMatchObject({ ok: true });
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:natgeo" })).toMatchObject({ ok: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo"]);
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "instagram:nasa" })).toMatchObject({ ok: true });
    expect(data.fbw_spy_state.igBatch.pending).toEqual(["natgeo", "nasa"]);
    expect(chrome.tabs.create).toHaveBeenCalledTimes(1);
  });

  it("measures every Facebook profile, one per tick, even when all were measured today", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "facebook:a": fb("a", now - 3600000), "facebook:b": fb("b", now - 3600000) } };
    await spyTick({ manual: true });
    expect(fbRequests).toHaveLength(1);
    expect(alarms["fbw-spy-tick"]).toEqual({ delayInMinutes: 1 });
    await spyTick();
    expect(fbRequests).toHaveLength(2);
    expect(fbRequests.map((u) => u.match(/facebook\.com\/(\w+)/)[1]).sort()).toEqual(["a", "b"]);
    await spyTick();
    expect(fbRequests).toHaveLength(2);
    expect(data.fbw_spy_state.fbManual ?? null).toBeNull();
  });
});


describe("the week's top 3: views kept current and thumbnails", () => {
  const now = new Date(2026, 9, 5, 12).getTime();
  const nowS = Math.floor(now / 1000);
  const pid = "facebook:61589642519378";
  const fbProfile = (reels) => ({ id: pid, platform: "facebook", key: "61589642519378", removedAt: null, listUpdatedAt: 1,
    lastMeasuredAt: null, reels });
  const reelNode = (id, created, thumb) => ({ profile_reel_node: { node: { __typename: "Story", creation_time: created, actors: [{ id: "6" }],
    attachments: [{ media: { __typename: "Video", id, created_time: created, play_count_reduced: "1.2K",
      ...(thumb ? { preferred_thumbnail: { image: { uri: thumb } } } : {}) } }] } } });
  const reelsHtml = (nodes, hasNext) => `"profile_social_context":{"text":"1.5M followers"}<script type="application/json" data-sjs>${JSON.stringify({
    x: { id: "COL", aggregated_fb_shorts: { edges: nodes, page_info: { end_cursor: "C", has_next_page: hasNext } } },
  })}</script>`;
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy_state = { day: "2026-10-05", attempts: {}, blocked: {} };
    data.fbw_spy_queue = undefined;
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("pages a Facebook profile's reels back 7 days today when the daily page does not reach it", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fbProfile({ status: "running", count: 50, recent: [] }) } };
    data.fbw_spy_state.reelsProgress = { [pid]: { cursor: "OLD", collectionId: "COL" } };
    const busy = reelsHtml([reelNode("2209826979599001", nowS - 3600), reelNode("2209826979599002", nowS - 2 * 86400)], true);
    expect((await measureFbProfile(data.fbw_spy.profiles[pid], "daily", async () => ({ status: 200, text: async () => busy }))).ok).toBe(true);
    expect(data.fbw_spy_state.reelsRefresh[pid]).toEqual({ day: "2026-10-05" });

    const script = [
      { ok: true, rows: [{ id: "2209826979599003", createdAt: nowS - 4 * 86400, views: 10 }], hasNext: true, cursor: "P2", collectionId: "COL" },
      { ok: true, rows: [{ id: "2209826979599004", createdAt: nowS - 8 * 86400, views: 20 }], hasNext: true, cursor: "P3", collectionId: "COL" },
    ];
    const asked = [];
    chrome.tabs.create = vi.fn(async (opts) => ({ id: 77, ...opts }));
    chrome.tabs.get = vi.fn(async (id) => ({ id, url: "https://www.facebook.com/profile.php?id=61589642519378&sk=reels_tab#socialmate-reels" }));
    chrome.tabs.remove = vi.fn(async () => {});
    chrome.tabs.sendMessage = vi.fn(async (_t, msg) => { asked.push(msg); return script[asked.length - 1] ?? { ok: false, error: "x" }; });
    for (let i = 0; i < 4; i++) { await advanceReelsJob(); vi.setSystemTime(Date.now() + 41_000); }
    expect(asked.map((m) => m.cursor)).toEqual([null, "P2"]); // the week, before the first reading's old pages
    expect(data.fbw_spy_state.reelsRefresh[pid]).toBeUndefined();
    // Then the first reading goes on from where it was, untouched.
    expect(data.fbw_spy_state.reelsJob).toMatchObject({ mode: "initial", cursor: "OLD", collectionId: "COL" });
    expect(Object.keys(data.fbw_spy_queue.reels)).toEqual(expect.arrayContaining([`${pid}|2209826979599003`, `${pid}|2209826979599004`]));
  });

  it("asks nothing more when the daily page already reaches 7 days back", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { [pid]: fbProfile({ status: "done", count: 2, recent: ["2209826979599009"] }) } };
    const calm = reelsHtml([reelNode("2209826979599001", nowS - 3600), reelNode("2209826979599002", nowS - 9 * 86400)], true);
    await measureFbProfile(data.fbw_spy.profiles[pid], "daily", async () => ({ status: 200, text: async () => calm }));
    expect(data.fbw_spy_state.reelsRefresh?.[pid]).toBeUndefined();
  });

  it("makes the thumbnails the hub asks for from the addresses the readings saw", async () => {
    data.fbw_spy = { fetchedAt: now, profiles: { "instagram:nasa": { id: "instagram:nasa", platform: "instagram", key: "nasa", removedAt: null } } };
    await sendMessage({ type: "FBW_SPY_POSTS", platform: "instagram", key: "nasa", posts: [
      { id: "3001", createdAt: nowS - 60, mediaType: "video", views: 9, thumbUrl: "https://cdn/a.jpg" },
      { id: "3002", createdAt: nowS - 90, mediaType: "video", views: 3, thumbUrl: "https://cdn/b.jpg" },
    ] }, { tab: { id: 7 }, url: "https://www.instagram.com/nasa/", frameId: 0 });
    expect(JSON.stringify(data.fbw_spy_queue.posts)).not.toContain("cdn/a.jpg"); // addresses never go to the hub
    const made = [];
    const n = await fetchWantedThumbs([{ id: "instagram:nasa", wantThumbs: ["3001", "3999"] }],
      async (url) => { made.push(url); return "data:image/webp;base64,AAAA"; });
    expect(n).toBe(1);
    expect(made).toEqual(["https://cdn/a.jpg"]);
    expect(data.fbw_spy_queue.thumbs).toEqual({ "instagram:nasa|3001": { profileId: "instagram:nasa", id: "3001", thumb: "data:image/webp;base64,AAAA" } });
    // Not retried for a while once tried.
    expect(await fetchWantedThumbs([{ id: "instagram:nasa", wantThumbs: ["3001"] }], async () => "data:image/webp;base64,BBBB")).toBe(0);
  });
});

describe("stories in the spy queue", () => {
  beforeEach(() => {
    data.fbw_sync = { url: "https://hub", token: "secret" };
    data.fbw_spy = { fetchedAt: Date.now(), profiles: {} };
    data.fbw_spy_state = { day: "2026-10-19", attempts: {}, blocked: {} };
  });
  it("sends the stories kind and keeps the hub's stories settings", async () => {
    data.fbw_spy_queue = { stories: { 7: { profileId: "instagram:nasa", id: "7", mediaType: 1 } } };
    const fetcher = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, results: { stories: { added: 1 } }, profiles: [],
      settings: { stories: { passesPerDay: 3, keepDays: 14 } } }) }));
    vi.stubGlobal("fetch", fetcher);
    await flushSpy();
    const body = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(body.stories).toEqual([{ profileId: "instagram:nasa", id: "7", mediaType: 1 }]);
    expect(data.fbw_spy_queue.stories).toEqual({});
    expect(data.fbw_spy_state.storiesSettings).toEqual({ passesPerDay: 3, keepDays: 14 });
  });
});

describe("TikTok grid (socialMate 1.29)", () => {
  const now = new Date(2026, 10, 2, 21).getTime();
  const sender = { tab: { id: 7 }, url: "https://www.tiktok.com/@happymindmentor", frameId: 0 };
  const rec = (id, over = {}) => ({ id, username: "happymindmentor", create_time: 1793641740, images: false, pinned: false,
    play_count: 6221, digg_count: 395, comment_count: 7, share_count: 29, collect_count: 122, repost_count: 0, duration: 147,
    desc: "Remember", is_aigc: false, music: { title: "Dawn Of Life", original: false }, hashtags: ["manifestation"], subtitle: true,
    cover: "https://p16.tiktokcdn.com/c.jpg", ...over });
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    data.fbw_sync = {}; // keep the queue visible
    data.fbw_spy_prefs = { daily: true };
    data.fbw_spy = { fetchedAt: now, profiles: { "tiktok:happymindmentor": { id: "tiktok:happymindmentor", platform: "tiktok", key: "happymindmentor", removedAt: null } } };
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("queues a saved profile's videos with TikTok's numbers, audio, AI mark and hashtags, and skips other accounts", async () => {
    const res = await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "happymindmentor",
      records: [rec("7703287306530098455"), rec("7413061437838445856", { images: true, pinned: true }), rec("1111111", { username: "someone" })] }, sender);
    expect(res).toEqual({ ok: true, posts: 2 });
    expect(data.fbw_spy_queue.posts["tiktok:happymindmentor|7703287306530098455|" + now]).toMatchObject({
      profileId: "tiktok:happymindmentor", mediaType: "video", views: 6221, likes: 395, comments: 7, shares: 29, saves: 122,
      reposts: 0, durationS: 147, caption: "Remember", aiLabel: "NONE", audio: "Dawn Of Life", audioOriginal: false,
      hashtags: ["manifestation"], hasCaptions: true });
    expect(data.fbw_spy_queue.posts["tiktok:happymindmentor|7413061437838445856|" + now]).toMatchObject({ mediaType: "photo", pinned: true, durationS: null });
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1)).toBe("Vídeos de @happymindmentor: 2 lidos · lido pela sua visita");
  });

  it("ignores a profile that is not saved, and a visit with the routines off", async () => {
    expect(await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "other", records: [rec("1", { username: "other" })] }, sender)).toMatchObject({ ignored: true });
    data.fbw_spy_prefs = { daily: false };
    expect(await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "happymindmentor", records: [rec("7703287306530098455")] }, sender)).toMatchObject({ ignored: true });
    expect(data.fbw_spy_queue).toBeUndefined();
  });

  it("reads the daily grid in a small unfocused window of ours, closed once the videos arrive (socialMate 1.31)", async () => {
    const page = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": {
      statusCode: 0, userInfo: { user: { id: "7145819764362101765", uniqueId: "happymindmentor", nickname: "Hanna Hattson" },
        statsV2: { followerCount: "150858", followingCount: "126", heartCount: "1394474", videoCount: "522" } } } } })}</script>`;
    const fetchImpl = async () => ({ ok: true, status: 200, url: "https://www.tiktok.com/@happymindmentor", text: async () => page });
    const opened = [];
    chrome.windows.create = async (opts) => { opened.push(opts); return { id: 5, tabs: [{ id: 77 }] }; };
    const removed = [];
    chrome.windows.remove = async (id) => { removed.push(id); };
    const profile = data.fbw_spy.profiles["tiktok:happymindmentor"];
    const work = measureTtProfile(profile, "daily", fetchImpl);
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    expect(opened[0]).toMatchObject({ url: "https://www.tiktok.com/@happymindmentor#socialmate-spy", focused: false });
    expect(await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "happymindmentor", records: [rec("7703287306530098455")] },
      { ...sender, tab: { id: 77 } })).toEqual({ ok: true, posts: 1 });
    expect(await work).toMatchObject({ ok: true, snapshot: { followers: 150858, hearts: 1394474 } });
    expect(removed).toEqual([5]);
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1)).toBe("Vídeos de @happymindmentor: 1 lido · passada diária");
  });

  it("on TikTok's challenge page, opens the window first and reads the profile again, one window only (socialMate 1.39)", async () => {
    const waf = `<body>Please wait... <p id="wci" class="_wafchallengeid"></p></body>`;
    const page = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": {
      statusCode: 0, userInfo: { user: { id: "7145819764362101765", uniqueId: "happymindmentor" }, statsV2: { followerCount: "150858" } } } } })}</script>`;
    const bodies = [waf, page];
    const fetchImpl = vi.fn(async () => { const body = bodies.shift(); return { ok: true, status: 200, url: "https://www.tiktok.com/@happymindmentor", text: async () => body }; });
    const opened = [];
    chrome.windows.create = async (opts) => { opened.push(opts); return { id: 5, tabs: [{ id: 77 }] }; };
    chrome.windows.remove = async () => {};
    const work = measureTtProfile(data.fbw_spy.profiles["tiktok:happymindmentor"], "daily", fetchImpl);
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "happymindmentor", records: [rec("7703287306530098455")] }, { ...sender, tab: { id: 77 } });
    expect(await work).toMatchObject({ ok: true, snapshot: { followers: 150858 } });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(opened).toHaveLength(1);
  });

  it("a grid whose window went hidden waits for the browser instead of failing, and is read when a browser window gets the focus (socialMate 1.51)", async () => {
    const page = `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": {
      statusCode: 0, userInfo: { user: { id: "7145819764362101765", uniqueId: "happymindmentor" }, statsV2: { followerCount: "150858" } } } } })}</script>`;
    const fetchImpl = async () => ({ ok: true, status: 200, url: "https://www.tiktok.com/@happymindmentor", text: async () => page });
    const opened = [];
    chrome.windows.create = async (opts) => { opened.push(opts); return { id: 5 + opened.length, tabs: [{ id: 76 + opened.length }] }; };
    chrome.windows.remove = async () => {};
    let vis = "hidden";
    chrome.scripting.executeScript = async () => [{ result: vis }];
    const work = measureTtProfile(data.fbw_spy.profiles["tiktok:happymindmentor"], "daily", fetchImpl);
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    await vi.advanceTimersByTimeAsync(46_000);
    expect(await work).toMatchObject({ ok: true, snapshot: { followers: 150858 } });
    expect(data.fbw_spy_state.ttGridWait).toEqual({ "tiktok:happymindmentor": { n: 1, at: expect.any(Number) } });
    expect(Object.values(data.fbw_spy_queue.readings || {}).filter((x) => x.kind === "reels")).toEqual([]);
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1))
      .toBe("Vídeos de @happymindmentor: a janela ficou escondida; leio quando você voltar ao navegador");

    // The owner comes back to the browser a few minutes later: the grid is read in a window that stays on screen.
    vis = "visible";
    await vi.advanceTimersByTimeAsync(120_000);
    focusListener(1);
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(opened).toHaveLength(2));
    expect(await sendMessage({ type: "FBW_SPY_TT_POSTS", key: "happymindmentor", records: [rec("7703287306530098455")] },
      { ...sender, tab: { id: 78 } })).toEqual({ ok: true, posts: 1 });
    await vi.waitFor(() => expect(data.fbw_spy_state.ttGridWait).toEqual({}));
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1)).toBe("Vídeos de @happymindmentor: 1 lido · passada diária");
  });

  it("a grid hidden 4 times is reported unread; our own window's focus and a second focus open nothing more (socialMate 1.51)", async () => {
    data.fbw_spy_state = { ttGridWait: { "tiktok:happymindmentor": { n: 3, at: now - 120_000 } } };
    const opened = [];
    chrome.windows.create = async (opts) => { opened.push(opts); return { id: 9, tabs: [{ id: 90 }] }; };
    chrome.windows.remove = async () => {};
    chrome.scripting.executeScript = async () => [{ result: "hidden" }];
    focusListener(9); // our own window: ignored
    focusListener(1);
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    focusListener(1); // a second focus while it runs: no second window
    await vi.advanceTimersByTimeAsync(46_000);
    await vi.waitFor(() => expect(data.fbw_spy_state.ttGridWait).toEqual({}));
    expect(opened).toHaveLength(1);
    expect(Object.values(data.fbw_spy_queue.readings).filter((x) => x.kind === "reels"))
      .toEqual([expect.objectContaining({ profileId: "tiktok:happymindmentor", ok: false, error: "no_reels" })]);
    expect((data.fbw_spy_activity || []).map((e) => e.text).at(-1))
      .toBe("Vídeos de @happymindmentor: a janela ficou escondida 4 vezes; tento na próxima passada");
  });

  it("the stories and video windows say \"hidden\" when they stayed hidden; the video one holds 2 min for the browser (socialMate 1.51)", async () => {
    const { readTtItem, readTtStoriesWindow } = await import("./background/spy.js");
    chrome.windows.create = async () => ({ id: 5, tabs: [{ id: 77 }] });
    chrome.windows.remove = async () => {};
    chrome.scripting.executeScript = async () => [{ result: "hidden" }];
    const asked = vi.fn(async () => ({ record: null }));
    chrome.tabs.sendMessage = asked;
    const item = readTtItem("https://www.tiktok.com/@happymindmentor/video/7702419881362230550", "7702419881362230550");
    await vi.advanceTimersByTimeAsync(121_000);
    expect(await item).toBe("hidden");
    expect(asked.mock.calls.length).toBeGreaterThan(100); // not 25: it waited for the browser
    const stories = readTtStoriesWindow(data.fbw_spy.profiles["tiktok:happymindmentor"]);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(await stories).toBe("hidden");
  });

  it("the Hub's Ler agora (relay spy.measure) reads the profile and answers with the outcome (socialMate 1.39)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ status: 404, text: async () => "" })));
    const result = vi.fn();
    await measureCommand({ profileId: "tiktok:happymindmentor" }, { result });
    expect(result).toHaveBeenCalledWith(false, { error: "not_found" });
    await measureCommand({ profileId: "tiktok:someone" }, { result });
    expect(result).toHaveBeenLastCalledWith(false, { error: "unknown_profile" });
  });

  it("the ↻ of a TikTok profile in the Spy list measures it on TikTok, not in the Instagram batch (socialMate 1.39)", async () => {
    const fetcher = vi.fn(async () => ({ status: 404, text: async () => "" }));
    vi.stubGlobal("fetch", fetcher);
    expect(await sendMessage({ type: "FBW_SPY_MEASURE_ONE", id: "tiktok:happymindmentor" })).toMatchObject({ ok: false, error: "not_found" });
    expect(fetcher.mock.calls[0][0]).toBe("https://www.tiktok.com/@happymindmentor");
  });
});
