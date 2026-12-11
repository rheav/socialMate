import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  parsePlayerStats, parseCommentCount, commentsToken, aboutToken, parseRss, median, baselineOf, parseAbout,
  parsePlaylistBrowse, pickFormats, planChunks, fetchChunked, thumbUrls, createYoutube, parseCount,
  ERR, BLOCK_PAUSE_MS, STATS_TTL_MS,
} from "./youtube.js";

// Fixtures cut from the real 2026-12-11 captures of @CR3ALITY (RBo4v3nDLDI long, 4CvMO3A_HDg Short).
const FX = path.join(__dirname, "__fixtures__/youtube");
const json = (f) => JSON.parse(fs.readFileSync(path.join(FX, f), "utf8"));
const text = (f) => fs.readFileSync(path.join(FX, f), "utf8");

describe("parsers", () => {
  it("reads exact numbers from the player microformat, Short included", () => {
    const { long, short } = json("player-web.json");
    expect(parsePlayerStats(long)).toEqual({
      views: 18742, likes: 546, comments: null, publishedAt: "2026-12-05T18:11:30.000Z",
      durationS: 701, isShort: false, channelId: "UC_TCwFo6IPqCmiuLJ_N2W9g",
    });
    const s = parsePlayerStats(short);
    expect(s).toMatchObject({ views: 1154, likes: 88, isShort: true, durationS: 109, publishedAt: "2026-12-01T14:45:22.000Z" });
    expect(parsePlayerStats({ playabilityStatus: { status: "ERROR" } })).toBeNull();
  });

  it("builds the comments token the watch page carries and reads the count", () => {
    expect(commentsToken("RBo4v3nDLDI")).toBe("Eg0SC1JCbzR2M25ETERJGAYyJSIRIgtSQm80djNuRExESTAAeAJCEGNvbW1lbnRzLXNlY3Rpb24%3D");
    expect(parseCommentCount(json("next-comments.json"))).toBe(67);
    expect(parseCommentCount({})).toBeNull();
  });

  it("builds the about token from the channel id", () => {
    const t = decodeURIComponent(aboutToken("UC_TCwFo6IPqCmiuLJ_N2W9g", "00000000-0000-0000-0000-000000000000"));
    const bytes = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
    expect(t.startsWith("4qmFsgJ")).toBe(true); // the page's own token starts the same (field 80226972)
    expect(bytes).toContain("UC_TCwFo6IPqCmiuLJ_N2W9g");
  });

  it("reads the about panel", () => {
    expect(parseAbout(json("browse-about.json"))).toEqual({
      totalViews: 925883, subscribersText: "23.4K subscribers", subscribers: 23400, videoCount: 184,
      joinedAt: "2024-12-31T00:00:00.000Z", country: "United States", handle: "@CR3ALITY",
    });
  });

  it("reads the RSS playlists with exact views, likes and dates", () => {
    const long = parseRss(text("rss-UULF.xml"));
    const short = parseRss(text("rss-UUSH.xml"));
    expect(long).toHaveLength(15);
    expect(long[0]).toEqual({
      id: "RBo4v3nDLDI", title: "this is the one and ONLY shot you have. don't waste it on THIS",
      publishedAt: "2026-12-05T18:11:30.000Z", views: 18742, likes: 546, isShort: false,
    });
    expect(short[0]).toMatchObject({ id: "4CvMO3A_HDg", views: 1153, likes: 88, isShort: true });
    expect(parseRss("")).toEqual([]);
  });

  it("medians per format over the last 10", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(baselineOf(parseRss(text("rss-UULF.xml")))).toEqual({ median: 4996, n: 10 });
    expect(baselineOf(parseRss(text("rss-UUSH.xml")))).toEqual({ median: 1110, n: 10 });
    expect(baselineOf([])).toEqual({ median: null, n: 0 });
  });

  it("reads the uploads playlists: count and durations newest first", () => {
    const long = parsePlaylistBrowse(json("browse-VLUULF.json"));
    expect(long.count).toBe(45);
    expect(long.durations.slice(0, 3)).toEqual([702, 1586, 1717]); // 11:42, 26:26, 28:37
    expect(parsePlaylistBrowse(json("browse-VLUUSH.json")).count).toBe(139);
  });

  it("parses short counts", () => {
    expect(parseCount("4.3K")).toBe(4300);
    expect(parseCount("1,234 Comments")).toBe(1234);
    expect(parseCount("")).toBeNull();
  });
});

describe("downloads", () => {
  const { short, long } = json("player-visionos-formats.json");

  it("picks 1080p H.264 + the original m4a", () => {
    const p = pickFormats(short);
    expect(p.quality).toBe("1080p");
    expect(p.video).toMatchObject({ itag: 137, size: 14843878 });
    expect(p.audio).toMatchObject({ itag: 140, size: 1764076 }); // "English (US) original", not a dub
    expect(p.best).toBe(true);
    expect(pickFormats(long)).toMatchObject({ quality: "1080p", video: { itag: 137 } });
  });

  it("steps down when the pair would pass the cap, and refuses past the smallest", () => {
    const p = pickFormats(long, { maxBytes: 100e6 });
    expect(p).toMatchObject({ quality: "720p", best: false, video: { itag: 136 } });
    expect(pickFormats(long, { maxBytes: 1e6 })).toMatchObject({ tooBig: true });
    expect(pickFormats([])).toBeNull();
  });

  it("plans 2 MB chunks", () => {
    expect(planChunks(5, 2)).toEqual([[0, 1], [2, 3], [4, 4]]);
    expect(planChunks(14843878)).toHaveLength(8);
    expect(planChunks(14843878).at(-1)).toEqual([14680064, 14843877]);
    expect(planChunks(0)).toEqual([]);
  });

  it("fetches in Range chunks and retries a chunk once", async () => {
    const data = Uint8Array.from({ length: 10 }, (_, i) => i);
    let failOnce = true;
    const fetchFn = vi.fn(async (url, init) => {
      const [, s, e] = init.headers.Range.match(/bytes=(\d+)-(\d+)/).map(Number);
      if (s === 4 && failOnce) { failOnce = false; return new Response("", { status: 503 }); }
      return new Response(data.slice(s, e + 1), { status: 206 });
    });
    const seen = [];
    const out = await fetchChunked("u", 10, { fetchFn, chunk: 4, onBytes: (d) => seen.push(d) });
    expect([...out]).toEqual([...data]);
    expect(fetchFn).toHaveBeenCalledTimes(4);
    expect(seen).toEqual([4, 8, 10]);
    const blocked = async () => new Response("", { status: 403 });
    await expect(fetchChunked("u", 10, { fetchFn: blocked, chunk: 4 })).rejects.toThrow(ERR.blocked);
  });

  it("thumbnails: maxres for long, the 9:16 cover for a Short", () => {
    expect(thumbUrls("RBo4v3nDLDI", false).url).toBe("https://i.ytimg.com/vi/RBo4v3nDLDI/maxresdefault.jpg");
    expect(thumbUrls("4CvMO3A_HDg", true).url).toBe("https://i.ytimg.com/vi/4CvMO3A_HDg/oardefault.jpg");
  });
});

describe("runtime", () => {
  const playerLong = json("player-web.json").long;
  const comments = json("next-comments.json");
  const ok = (body) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200 });

  it("stats: player + comments, cached for an hour", async () => {
    let t = 0;
    const fetchFn = vi.fn(async (url) => ok(url.includes("/player") ? playerLong : comments));
    const yt = createYoutube({ fetchFn, now: () => t });
    const a = await yt.stats(["RBo4v3nDLDI", "bad id"]);
    expect(a.RBo4v3nDLDI).toMatchObject({ views: 18742, comments: 67 });
    expect(Object.keys(a)).toEqual(["RBo4v3nDLDI"]);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[0][1]).toMatchObject({ credentials: "omit", method: "POST" });
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).context.client.hl).toBe("en");
    await yt.stats(["RBo4v3nDLDI"]);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    t = STATS_TTL_MS + 1;
    await yt.stats(["RBo4v3nDLDI"]);
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it("never has more than 2 requests in flight", async () => {
    let active = 0, peak = 0;
    const fetchFn = async (url) => {
      active++; peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return ok(url.includes("/player") ? playerLong : comments);
    };
    const yt = createYoutube({ fetchFn });
    await yt.stats(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd"]);
    expect(peak).toBe(2);
  });

  it.each([
    ["429", () => new Response("", { status: 429 })],
    ["empty body", () => ok("")],
    ["bot wall", () => ok({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Sign in to confirm you’re not a bot" } })],
  ])("pauses 5 minutes after a push-back (%s)", async (_, res) => {
    let t = 0;
    const fetchFn = vi.fn(async () => res());
    const yt = createYoutube({ fetchFn, now: () => t });
    await expect(yt.stats(["RBo4v3nDLDI"])).rejects.toThrow(ERR.blocked);
    const calls = fetchFn.mock.calls.length;
    await expect(yt.baseline("UC_TCwFo6IPqCmiuLJ_N2W9g")).rejects.toThrow(ERR.blocked);
    expect(fetchFn).toHaveBeenCalledTimes(calls); // nothing sent while paused
    t = BLOCK_PAUSE_MS + 1;
    fetchFn.mockImplementation(async (url) => ok(url.includes("/player") ? playerLong : comments));
    expect((await yt.stats(["RBo4v3nDLDI"])).RBo4v3nDLDI.views).toBe(18742);
  });

  it("baseline from both RSS playlists; a channel without Shorts gives n 0", async () => {
    const fetchFn = vi.fn(async (url) => (url.includes("UUSH") ? new Response("", { status: 404 }) : ok(text("rss-UULF.xml"))));
    const yt = createYoutube({ fetchFn });
    expect(await yt.baseline("UC_TCwFo6IPqCmiuLJ_N2W9g")).toEqual({ long: { median: 4996, n: 10 }, short: { median: null, n: 0 } });
    await expect(yt.baseline("@CR3ALITY")).rejects.toThrow(ERR.badId);
  });

  it("channel: about + feeds + uploads playlists", async () => {
    const fetchFn = vi.fn(async (url, init) => {
      if (url.includes("UULF")) return ok(text("rss-UULF.xml"));
      if (url.includes("UUSH")) return ok(text("rss-UUSH.xml"));
      const body = JSON.parse(init.body);
      if (body.continuation) return ok(json("browse-about.json"));
      return ok(json(body.browseId.startsWith("VLUULF") ? "browse-VLUULF.json" : "browse-VLUUSH.json"));
    });
    const yt = createYoutube({ fetchFn, now: () => Date.parse("2026-12-11T12:00:00Z") });
    const c = await yt.channel("UC_TCwFo6IPqCmiuLJ_N2W9g");
    expect(c).toMatchObject({
      totalViews: 925883, subscribersText: "23.4K subscribers", videoCount: 184, longCount: 45, shortCount: 139,
      joinedAt: "2024-12-31T00:00:00.000Z", avgLongDurationS: 1399, // 23:19
      baseline: { long: { median: 4996, n: 10 }, short: { median: 1110, n: 10 } },
    });
    expect(c.pace91.long).toEqual({ count: 5, perWeek: 0.4, atLeast: false });
    expect(c.series.short).toHaveLength(10);
    expect(fetchFn).toHaveBeenCalledTimes(5);
  });

  it("download plan: visitorData from a WEB answer, then VISIONOS formats", async () => {
    const formats = json("player-visionos-formats.json").short;
    const bodies = [];
    const fetchFn = vi.fn(async (url, init) => {
      const body = JSON.parse(init.body);
      bodies.push({ body, headers: init.headers });
      if (body.context.client.clientName === "WEB") return ok({ responseContext: { visitorData: "VD1" }, playabilityStatus: { status: "UNPLAYABLE" } });
      return ok({ playabilityStatus: { status: "OK" }, streamingData: { adaptiveFormats: formats } });
    });
    const yt = createYoutube({ fetchFn });
    const plan = await yt.downloadPlan("4CvMO3A_HDg");
    expect(plan.quality).toBe("1080p");
    expect(bodies[1].body.context.client).toMatchObject({ clientName: "VISIONOS", visitorData: "VD1" });
    expect(bodies[1].headers["X-Goog-Visitor-Id"]).toBe("VD1");
  });

  it("download plan: a refused visitor is replaced once, then it is a block", async () => {
    const fetchFn = vi.fn(async (url, init) => {
      const body = JSON.parse(init.body);
      if (body.context.client.clientName === "WEB") return ok({ responseContext: { visitorData: "VD" } });
      return ok({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Sign in to confirm you’re not a bot" } });
    });
    const yt = createYoutube({ fetchFn });
    await expect(yt.downloadPlan("4CvMO3A_HDg")).rejects.toThrow(ERR.blocked);
    expect(fetchFn).toHaveBeenCalledTimes(4); // WEB, VISIONOS, fresh WEB, VISIONOS
    expect(yt.isBlocked()).toBe(true);
  });
});
