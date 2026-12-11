// YouTube, background side (socialMate 1.56, contract docs/superpowers/specs/2026-12-11-youtube/CONTRATO.md).
// Everything here is read without a tab and without cookies, the way the 2026-12-11 research measured it
// (~/Code/apps/socialmate-hub/docs/research/2026-12-11-youtube-spy/video.md and canal.md):
//
//   stats     POST /youtubei/v1/player (WEB, 12 KB): microformat has exact views, likes, publish time, Short flag.
//             POST /youtubei/v1/next with the comments token (built from the id): exact comment count.
//   baseline  RSS ?playlist_id=UULF… (long) and UUSH… (Shorts): 15 each, exact views and dates.
//   channel   the "about" panel (POST /browse, token built from the id): exact total views, join date, video count;
//             POST /browse VLUULF… / VLUUSH… (the uploads playlists): how many long videos and Shorts, durations.
//   download  POST /player as VISIONOS with a visitorData: plain googlevideo links, video and audio apart,
//             fetched in 2 MB Range chunks (a whole-file GET is throttled to ~2× real time) and joined by ffmpeg.
//
// Always `hl: "en"`: with pt YouTube translates titles and rewrites numbers. No module-level chrome use, so the
// offscreen document can import the chunk fetcher and the tests can run the parsers.

const WEB = { clientName: "WEB", clientVersion: "2.20261209.09.00", hl: "en", gl: "US" };
const VISIONOS = {
  clientName: "VISIONOS", clientVersion: "1.02", deviceMake: "Apple", deviceModel: "RealityDevice17,1",
  osName: "visionOS", osVersion: "26.5.23O471", hl: "en", gl: "US",
};
const CLIENT_IDS = { WEB: "1", VISIONOS: "101" };
const API = "https://www.youtube.com/youtubei/v1/";

export const STATS_TTL_MS = 60 * 60 * 1000;
export const BASELINE_TTL_MS = 6 * 60 * 60 * 1000;
export const CHANNEL_TTL_MS = 60 * 60 * 1000;
export const BLOCK_PAUSE_MS = 5 * 60 * 1000;
export const CHUNK_BYTES = 2 * 1024 * 1024;
// Video + audio are held in the offscreen document and copied into ffmpeg's memory (input + output), so the
// pair is capped: the best H.264 up to 1080p whose pair fits, else the next lower one.
export const MAX_DOWNLOAD_BYTES = 300 * 1024 * 1024;
const MAX_HEIGHT = 1080;

export const ERR = {
  blocked: "O YouTube pediu uma pausa. Tente de novo em alguns minutos.",
  network: "Sem resposta do YouTube. Confira a internet e tente de novo.",
  notFound: "Vídeo não encontrado ou indisponível.",
  noFormats: "O YouTube não liberou o arquivo deste vídeo.",
  tooBig: "Vídeo longo demais para baixar aqui, mesmo na menor qualidade.",
  badId: "Endereço de vídeo ou canal inválido.",
};

export class YtError extends Error {}

// ---- pure parsers -------------------------------------------------------------------------------

const toInt = (v) => {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(/[^\d]/g, ""));
  return Number.isFinite(n) && /\d/.test(String(v)) ? n : null;
};

/** "4.3K" / "1.2M" / "1,234" → number (approximate for the suffixed forms). */
export function parseCount(text) {
  const m = String(text ?? "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([KMB])?/i);
  if (!m) return null;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] || "").toUpperCase()] || 1;
  return Math.round(Number(m[1]) * mult);
}

const iso = (s) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** /player (any client that returns microformat) → the numbers the strip shows. */
export function parsePlayerStats(json) {
  const mf = json?.microformat?.playerMicroformatRenderer;
  const vd = json?.videoDetails || {};
  if (!mf) return null;
  return {
    views: toInt(mf.viewCount ?? vd.viewCount), // a Short has no videoDetails.viewCount
    likes: toInt(mf.likeCount),
    comments: null,
    publishedAt: iso(mf.publishDate || mf.uploadDate),
    durationS: toInt(vd.lengthSeconds ?? mf.lengthSeconds),
    isShort: mf.isShortsEligible === true,
    channelId: mf.externalChannelId || vd.channelId || null,
  };
}

// protobuf helpers (tokens YouTube's own page builds the same way)
const enc = new TextEncoder();
const varint = (n) => {
  const b = [];
  while (n > 127) { b.push((n & 127) | 128); n = Math.floor(n / 128); }
  b.push(n);
  return b;
};
const ld = (field, bytes) => [...varint(field * 8 + 2), ...varint(bytes.length), ...bytes];
const vi = (field, n) => [...varint(field * 8), ...varint(n)];
const str = (s) => [...enc.encode(s)];
const b64 = (arr) => btoa(String.fromCharCode(...arr));

/** The watch page's comments continuation, rebuilt from the id (equal to the captured one). */
export function commentsToken(videoId) {
  const inner = [...ld(4, str(videoId)), ...vi(6, 0), ...vi(15, 2)];
  const bytes = [...ld(2, ld(2, str(videoId))), ...vi(3, 6), ...ld(6, [...ld(4, inner), ...ld(8, str("comments-section"))])];
  return encodeURIComponent(b64(bytes));
}

/** The "…more" panel of a channel, from its id; any UUID works (measured). */
export function aboutToken(channelId, uuid = crypto.randomUUID()) {
  const url = (s) => s.replace(/\+/g, "-").replace(/\//g, "_");
  const inner = ld(110, ld(3, ld(19, ld(1, str(uuid)))));
  const params = encodeURIComponent(url(b64(inner)));
  return encodeURIComponent(url(b64(ld(80226972, [...ld(2, str(channelId)), ...ld(3, str(params))]))));
}

/** /next continuation → exact comment count; null when comments are off. */
export function parseCommentCount(json) {
  for (const ep of json?.onResponseReceivedEndpoints || []) {
    const items = ep.reloadContinuationItemsCommand?.continuationItems || ep.appendContinuationItemsAction?.continuationItems || [];
    for (const it of items) {
      const h = it.commentsHeaderRenderer;
      if (!h) continue;
      const runs = h.commentsCount?.runs || h.countText?.runs || [];
      const n = parseCount(runs.map((r) => r.text).join(""));
      if (n != null) return n;
    }
  }
  return null;
}

const xmlText = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** RSS feed (channel or UULF/UUSH playlist) → newest first, exact numbers. */
export function parseRss(xml) {
  const entries = String(xml || "").split("<entry>").slice(1);
  return entries.map((e) => {
    const tag = (re) => (e.match(re) || [])[1];
    const link = tag(/<link rel="alternate" href="([^"]+)"/) || "";
    return {
      id: tag(/<yt:videoId>([^<]+)</),
      title: xmlText(tag(/<title>([^<]*)</) || ""),
      publishedAt: iso(tag(/<published>([^<]+)</)),
      views: toInt(tag(/<media:statistics views="(\d+)"/)),
      likes: toInt(tag(/<media:starRating count="(\d+)"/)),
      isShort: link.includes("/shorts/"),
    };
  }).filter((x) => x.id);
}

export function median(nums) {
  const a = nums.filter((n) => typeof n === "number" && Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** Median views of the latest `n` of one format. */
export function baselineOf(items, n = 10) {
  const last = (items || []).slice(0, n);
  return { median: median(last.map((x) => x.views)), n: last.length };
}

/** About panel → channel facts (exact total views, rounded subscribers). */
export function parseAbout(json) {
  const items = json?.onResponseReceivedEndpoints?.[0]?.appendContinuationItemsAction?.continuationItems || [];
  const a = items.find((x) => x.aboutChannelRenderer)?.aboutChannelRenderer?.metadata?.aboutChannelViewModel;
  if (!a) return null;
  const joined = String(a.joinedDateText?.content || "").replace(/^Joined\s+/i, "");
  return {
    totalViews: toInt(a.viewCountText),
    subscribersText: a.subscriberCountText || null,
    subscribers: parseCount(a.subscriberCountText),
    videoCount: parseCount(a.videoCountText), // exact below 1K, "1K videos" above
    joinedAt: joined ? iso(joined + " UTC") : null,
    country: a.country || null,
    handle: (String(a.canonicalChannelUrl || "").match(/\/(@[^/?#]+)/) || [])[1] || null,
  };
}

const findAll = (node, key, out = []) => {
  if (Array.isArray(node)) for (const x of node) findAll(x, key, out);
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) (k === key ? out.push(v) : findAll(v, key, out));
  }
  return out;
};

/** /browse of an uploads playlist (VLUULF…/VLUUSH…) → its size and the newest videos' durations (badge "11:42"). */
export function parsePlaylistBrowse(json) {
  const runs = json?.header?.playlistHeaderRenderer?.numVideosText?.runs || [];
  const clock = (t) => {
    const p = String(t).split(":").map(Number);
    return p.length >= 2 && p.every(Number.isFinite) ? p.reduce((acc, x) => acc * 60 + x, 0) : null;
  };
  const durations = findAll(json?.contents, "lockupViewModel")
    .map((l) => findAll(l, "thumbnailBadgeViewModel").map((b) => b?.text).find((t) => /^\d+(:\d\d){1,2}$/.test(t || "")))
    .filter(Boolean)
    .map(clock);
  return { count: parseCount(runs.map((r) => r.text).join("")), durations };
}

const vHeight = (f) => Math.min(f.width || 0, f.height || 0) || f.height || 0; // a Short's 1080×1920 is "1080p"
const sizeOf = (f) => toInt(f.contentLength) ?? (f.averageBitrate && f.approxDurationMs ? Math.round((f.averageBitrate / 8) * (f.approxDurationMs / 1000)) : null);

/** Best H.264 ≤1080p + original-language m4a (itag 140) that fit under maxBytes together. */
export function pickFormats(formats, { maxBytes = MAX_DOWNLOAD_BYTES } = {}) {
  const fs = (formats || []).filter((f) => f.url);
  const m4a = fs.filter((f) => f.itag === 140);
  const audio = m4a.find((f) => /original/i.test(f.audioTrack?.displayName || "")) ||
    m4a.find((f) => !f.audioTrack || f.audioTrack.audioIsDefault) || m4a[0] ||
    fs.find((f) => /^audio\/mp4/.test(f.mimeType || ""));
  if (!audio) return null;
  const aSize = sizeOf(audio);
  const videos = fs
    .filter((f) => /^video\/mp4;.*avc1/.test(f.mimeType || "") && vHeight(f) <= MAX_HEIGHT && sizeOf(f))
    .sort((x, y) => vHeight(y) - vHeight(x) || sizeOf(y) - sizeOf(x));
  if (!videos.length || aSize == null) return null;
  const video = videos.find((f) => sizeOf(f) + aSize <= maxBytes);
  if (!video) return { tooBig: true, smallest: sizeOf(videos.at(-1)) + aSize };
  return {
    video: { url: video.url, size: sizeOf(video), itag: video.itag },
    audio: { url: audio.url, size: aSize, itag: audio.itag },
    quality: `${vHeight(video)}p`,
    best: vHeight(videos[0]) === vHeight(video), // false = stepped down to stay under the cap
  };
}

/** [start, end] inclusive byte ranges of `chunk` bytes covering `size`. */
export function planChunks(size, chunk = CHUNK_BYTES) {
  const out = [];
  for (let s = 0; s < size; s += chunk) out.push([s, Math.min(size, s + chunk) - 1]);
  return out;
}

/** Fetch `size` bytes of `url` in Range chunks, one at a time; each chunk retried once. */
export async function fetchChunked(url, size, { fetchFn = fetch, chunk = CHUNK_BYTES, onBytes } = {}) {
  const out = new Uint8Array(size);
  let done = 0;
  for (const [s, e] of planChunks(size, chunk)) {
    let buf = null;
    for (let attempt = 0; attempt < 2 && !buf; attempt++) {
      const r = await fetchFn(url, { headers: { Range: `bytes=${s}-${e}` }, credentials: "omit" }).catch(() => null);
      if (r && (r.status === 206 || r.status === 200)) {
        const b = new Uint8Array(await r.arrayBuffer());
        if (b.length === e - s + 1) buf = b;
        else if (r.status === 200 && s === 0 && b.length === size) buf = b.subarray(s, e + 1); // server ignored Range
      } else if (r && (r.status === 403 || r.status === 429)) {
        throw new YtError(ERR.blocked);
      }
    }
    if (!buf) throw new YtError(ERR.network);
    out.set(buf, s);
    done += buf.length;
    onBytes?.(done, size);
  }
  return out;
}

export function thumbUrls(videoId, isShort) {
  const base = `https://i.ytimg.com/vi/${videoId}/`;
  return isShort
    ? { url: base + "oardefault.jpg", fallbackUrl: base + "maxresdefault.jpg" }
    : { url: base + "maxresdefault.jpg", fallbackUrl: base + "hqdefault.jpg" };
}

const VIDEO_ID = /^[\w-]{11}$/;
const CHANNEL_ID = /^UC[\w-]{22}$/;

// ---- request headers ----------------------------------------------------------------------------
// Our fetches leave with `Origin: chrome-extension://…`, and youtube.com answers a POST like that with a 403
// "Sorry..." page (measured 2026-12-11 in the built extension; the same request from curl is a 200). So our own
// requests to YouTube and googlevideo say they come from www.youtube.com, as the page's own do. The page's
// requests are left alone (excludedInitiatorDomains), like the TikTok Referer rule in background.js.
export const YT_HEADERS_RULE_ID = 9102;
export const ytHeadersRule = {
  id: YT_HEADERS_RULE_ID,
  priority: 1,
  action: {
    type: "modifyHeaders",
    requestHeaders: [
      { header: "origin", operation: "set", value: "https://www.youtube.com" },
      { header: "referer", operation: "set", value: "https://www.youtube.com/" },
    ],
  },
  condition: {
    requestDomains: ["youtube.com", "googlevideo.com", "ytimg.com"],
    excludedInitiatorDomains: ["youtube.com"],
    resourceTypes: ["xmlhttprequest", "media", "image", "other"],
  },
};

/** Installs the rule once per worker life (session rules die with the browser). */
export function headersInstaller(dnr) {
  let ready = null;
  return () => {
    if (!dnr?.updateSessionRules) return Promise.resolve();
    ready ??= dnr.updateSessionRules({ removeRuleIds: [YT_HEADERS_RULE_ID], addRules: [ytHeadersRule] })
      .catch(() => { ready = null; }); // a later request retries the install
    return ready;
  };
}

// ---- runtime --------------------------------------------------------------------------------------

/** at most `n` promises from `fn`s at once */
function limiter(n) {
  let active = 0;
  const waiting = [];
  const next = () => {
    if (active >= n || !waiting.length) return;
    active++;
    const { fn, resolve, reject } = waiting.shift();
    fn().then(resolve, reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { waiting.push({ fn, resolve, reject }); next(); });
}

/**
 * storage: { get(key) -> Promise<value|undefined>, set(key, value) -> Promise } (chrome.storage.session in the
 * worker, so the cache outlives the worker's 30 s sleeps). fetchFn and now are injectable for the tests.
 */
export function createYoutube({ fetchFn = (...a) => fetch(...a), storage = null, now = () => Date.now(), prepare = null } = {}) {
  const slot = limiter(2);
  const mem = new Map();
  let blockedUntil = 0;

  async function cached(key, ttl, load) {
    let hit = mem.get(key);
    if (!hit && storage) hit = await storage.get(key).catch(() => undefined);
    if (hit && now() - hit.at < ttl) return hit.value;
    const value = await load();
    const entry = { at: now(), value };
    mem.set(key, entry);
    if (storage) await storage.set(key, entry).catch(() => {});
    return value;
  }

  function block() {
    blockedUntil = now() + BLOCK_PAUSE_MS;
    throw new YtError(ERR.blocked);
  }

  /** One request to YouTube: anonymous, at most 2 in flight, paused for 5 min after a push-back. */
  async function request(url, init = {}, { allow404 = false, botCheck = true } = {}) {
    if (now() < blockedUntil) throw new YtError(ERR.blocked);
    if (prepare) await prepare();
    return slot(async () => {
      if (now() < blockedUntil) throw new YtError(ERR.blocked);
      const res = await fetchFn(url, { credentials: "omit", ...init }).catch(() => null);
      if (!res) throw new YtError(ERR.network);
      if (res.status === 429) block();
      if (res.status === 404 && allow404) return "";
      if (!res.ok) throw new YtError(res.status === 404 ? ERR.notFound : ERR.network);
      const text = await res.text();
      if (!text.trim()) block();
      if (botCheck && /confirm you.{1,3}re not a bot/i.test(text)) block();
      return text;
    });
  }

  async function api(endpoint, body, client = WEB, visitorData = null, opts) {
    const headers = {
      "Content-Type": "application/json",
      "X-Youtube-Client-Name": CLIENT_IDS[client.clientName],
      "X-Youtube-Client-Version": client.clientVersion,
    };
    if (visitorData) headers["X-Goog-Visitor-Id"] = visitorData;
    const context = { client: visitorData ? { ...client, visitorData } : client };
    const text = await request(`${API}${endpoint}?prettyPrint=false`, {
      method: "POST", headers, body: JSON.stringify({ context, ...body }),
    }, opts);
    try { return JSON.parse(text); } catch { throw new YtError(ERR.network); }
  }

  async function oneStats(id) {
    return cached(`yt:s:${id}`, STATS_TTL_MS, async () => {
      const [player, comments] = await Promise.all([
        api("player", { videoId: id, contentCheckOk: true, racyCheckOk: true }),
        api("next", { continuation: commentsToken(id) }).catch((e) => {
          if (e.message === ERR.blocked) throw e;
          return null; // the numbers still show without the comment count
        }),
      ]);
      const stats = parsePlayerStats(player);
      if (!stats) throw new YtError(ERR.notFound);
      stats.comments = comments ? parseCommentCount(comments) : null;
      return stats;
    });
  }

  /** FBW_YT_STATS: { ids } → { [id]: stats }. Ids that failed are left out; a block fails the whole call. */
  async function stats(ids) {
    const list = [...new Set((ids || []).filter((x) => VIDEO_ID.test(String(x))))];
    const out = {};
    let failure = null;
    await Promise.all(list.map((id) => oneStats(id).then((s) => { out[id] = s; }, (e) => {
      if (!failure || e.message === ERR.blocked) failure = e;
    })));
    if (failure && !Object.keys(out).length) throw failure;
    return out;
  }

  const ucTail = (channelId) => channelId.slice(2);

  async function rss(channelId, prefix) {
    return cached(`yt:r:${prefix}:${channelId}`, BASELINE_TTL_MS, async () =>
      parseRss(await request(`https://www.youtube.com/feeds/videos.xml?playlist_id=${prefix}${ucTail(channelId)}`, {}, { allow404: true })));
  }

  /** FBW_YT_BASELINE */
  async function baseline(channelId) {
    if (!CHANNEL_ID.test(String(channelId))) throw new YtError(ERR.badId);
    const [long, short] = await Promise.all([rss(channelId, "UULF"), rss(channelId, "UUSH")]);
    return { short: baselineOf(short), long: baselineOf(long) };
  }

  /** FBW_YT_CHANNEL: what the Raio-x shows, nothing that needs history. */
  async function channel(channelId) {
    if (!CHANNEL_ID.test(String(channelId))) throw new YtError(ERR.badId);
    return cached(`yt:c:${channelId}`, CHANNEL_TTL_MS, async () => {
      const [about, long, short, longPl, shortPl] = await Promise.all([
        api("browse", { continuation: aboutToken(channelId) }).then(parseAbout),
        rss(channelId, "UULF"),
        rss(channelId, "UUSH"),
        api("browse", { browseId: `VLUULF${ucTail(channelId)}` }).then(parsePlaylistBrowse).catch(() => null),
        api("browse", { browseId: `VLUUSH${ucTail(channelId)}` }).then(parsePlaylistBrowse).catch(() => null),
      ]);
      const since = now() - 91 * 864e5;
      const pace = (items) => {
        const n = items.filter((x) => x.publishedAt && Date.parse(x.publishedAt) >= since).length;
        // the feed holds 15: all 15 inside the window means "at least"
        return { count: n, perWeek: Math.round((n / 13) * 10) / 10, atLeast: n === items.length && n >= 15 };
      };
      const series = (items) => items.slice(0, 10).map(({ id, title, views, likes, publishedAt }) => ({ id, title, views, likes, publishedAt }));
      const longDur = (longPl?.durations || []).slice(0, 10);
      return {
        channelId,
        ...(about || {}),
        longCount: longPl?.count ?? null,
        shortCount: shortPl?.count ?? null,
        avgLongDurationS: longDur.length ? Math.round(longDur.reduce((a, b) => a + b, 0) / longDur.length) : null,
        pace91: { long: pace(long), short: pace(short) },
        baseline: { long: baselineOf(long), short: baselineOf(short) },
        series: { long: series(long), short: series(short) },
      };
    });
  }

  /** Download plan: visitorData (from a WEB /player answer) → VISIONOS /player → picked formats. */
  async function downloadPlan(videoId, { maxBytes = MAX_DOWNLOAD_BYTES } = {}) {
    if (!VIDEO_ID.test(String(videoId))) throw new YtError(ERR.badId);
    const visitorFor = (fresh) => cached("yt:visitor", fresh ? -1 : 6 * 3600e3, async () => {
      const v = (await api("player", { videoId }))?.responseContext?.visitorData;
      if (!v) throw new YtError(ERR.noFormats);
      return v;
    });
    let player = null;
    // A stale visitorData gets the bot wall; one fresh visitor before calling it a block.
    for (const fresh of [false, true]) {
      player = await api("player", { videoId, contentCheckOk: true, racyCheckOk: true }, VISIONOS, await visitorFor(fresh), { botCheck: false });
      if (player?.playabilityStatus?.status !== "LOGIN_REQUIRED") break;
    }
    const status = player?.playabilityStatus?.status;
    if (status === "LOGIN_REQUIRED") block();
    if (status && status !== "OK") throw new YtError(ERR.notFound);
    const picked = pickFormats(player?.streamingData?.adaptiveFormats, { maxBytes });
    if (!picked) throw new YtError(ERR.noFormats);
    if (picked.tooBig) throw new YtError(ERR.tooBig);
    return picked;
  }

  return { stats, baseline, channel, downloadPlan, isBlocked: () => now() < blockedUntil };
}
