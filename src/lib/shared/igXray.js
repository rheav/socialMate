// Raio-x do perfil (ext 1.52 / hub 1.55): the vidIQ-style panel under an Instagram
// profile's header. A tracked profile shows the hub's numbers (GET
// /api/sync/spy/xray/:id: views gained per day, followers, the niche); any other
// profile shows what the page itself loaded. INLINED into the Instagram bridge — see
// ./README.md (no imports allowed in this file).
//
// The page numbers use the hub's definitions (socialmate-hub shared/xray.ts): typical
// reel = median views of the last 30 days' videos without pinned or paid posts, at
// least 5; engagement = median (likes + comments) ÷ views; rhythm = posts of the last
// 30 days per week; trend = the 10 newest reels with 3+ days against the 10 before;
// durations and hours over 90 days, hours in GMT-3. No request to Instagram.

export const XRAY_ID = "fbw-xray";
export const XRAY_STYLE_ID = "fbw-xray-style";
export const XRAY_MIN_KEY = "fbw_xray_min";
const XRAY_MIN_VIDEOS = 5;
const XRAY_LAST_N = 10; // page mode without a reel in the week: the latest reels loaded
const DAY_S = 86400;
const GMT3_S = 3 * 3600;
const XRAY_BUCKETS = [
  ["até 1:00", 0, 60], ["1:00–1:30", 60, 90], ["1:30–2:00", 90, 120], ["2:00–2:30", 120, 150], ["2:30+", 150, null],
];

function xrayMedian(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const xrayEngagement = (p) =>
  p.views > 0 && p.likes != null ? ((p.likes + (p.comments ?? 0)) / p.views) * 100 : null;

/** views ÷ typical, or null when either is unknown. */
export function xrayMultiple(views, typical) {
  return typical > 0 && Number.isFinite(views) ? views / typical : null;
}

/** "6,2×", "28×". */
export function fmtMultiple(x) {
  if (x == null || !Number.isFinite(x)) return "";
  return (x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace(".", ",")) + "×";
}

/** pt-BR short count: "940", "3,2 mil", "31 mil", "1,32 mi". */
export function fmtXrayCount(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, "").replace(".", ",") + " mi";
  if (a >= 1e4) return Math.round(n / 1e3) + " mil";
  if (a >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "").replace(".", ",") + " mil";
  return String(Math.round(n));
}

const xrayInt = (n) => new Intl.NumberFormat("pt-BR").format(Math.round(n));
const xrayLastN = (n) => (n === 1 ? "último reel" : `últimos ${n} reels`);
const xrayDm = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const xrayEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * The page-only raio-x from the profile's own posts as spyGridPosts gives them
 * ({ id, code, createdAt (s), mediaType, views, likes, comments, durationS, pinned,
 * paid, thumbUrl }). Same shape as the hub's, without followers or views gained, plus
 * `week`: the last 7 days' reels as the page shows them now (views, engagement, and
 * views ÷ `followers`, the count on the profile header) — what any profile can give.
 */
export function xrayFromPage(posts, nowSec, followers = null) {
  const within = (p, days) => p.createdAt >= nowSec - days * DAY_S && p.createdAt <= nowSec;
  const counted = posts.filter((p) => p.mediaType === "video" && !p.pinned && Number.isFinite(p.views));
  // A profile that posts rarely has an empty week and month: the window falls back to
  // its latest reels the page loaded, so the panel is never blank (span "last").
  const latest = counted.filter((p) => p.createdAt <= nowSec).sort((a, b) => b.createdAt - a.createdAt).slice(0, XRAY_LAST_N);
  const month = counted.filter((p) => !p.paid && within(p, 30));
  const typicalSpan = month.length >= XRAY_MIN_VIDEOS ? "30d" : "last";
  const base = typicalSpan === "30d" ? month : latest.filter((p) => !p.paid);
  const typical = base.length >= XRAY_MIN_VIDEOS ? xrayMedian(base.map((p) => p.views)) : null;
  const engaged = base.map(xrayEngagement).filter((e) => e != null);
  const engagement = engaged.length >= XRAY_MIN_VIDEOS ? xrayMedian(engaged) : null;
  const recent = posts.filter((p) => within(p, 30)).length;
  const settled = counted.filter((p) => p.createdAt <= nowSec - 3 * DAY_S).sort((a, b) => b.createdAt - a.createdAt);
  const trend = settled.length >= 20
    ? { recent: xrayMedian(settled.slice(0, 10).map((p) => p.views)), earlier: xrayMedian(settled.slice(10, 20).map((p) => p.views)) }
    : null;
  const inWeek = counted.filter((p) => within(p, 7));
  const span = inWeek.length || !latest.length ? "week" : "last";
  const windowReels = span === "week" ? inWeek : latest;
  const hits = windowReels
    .slice()
    .sort((a, b) => b.views - a.views)
    .slice(0, 3)
    .map((p) => ({
      id: p.id, code: p.code, createdAt: p.createdAt, views: p.views, multiple: xrayMultiple(p.views, typical),
      durationS: p.durationS ?? null, engagement: xrayEngagement(p), thumb: p.thumbUrl || null,
    }));
  const spread = counted.filter((p) => within(p, 90));
  const durations = XRAY_BUCKETS.map(([label, from, to]) => {
    const v = spread.filter((p) => p.durationS != null && p.durationS >= from && (to == null || p.durationS < to)).map((p) => p.views);
    return { label, from, to, posts: v.length, median: xrayMedian(v) };
  });
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const v = spread.filter((p) => new Date((p.createdAt - GMT3_S) * 1000).getUTCHours() === hour).map((p) => p.views);
    return { hour, posts: v.length, median: xrayMedian(v) };
  });
  const weekReels = windowReels.slice().sort((a, b) => a.createdAt - b.createdAt);
  const weekMedian = xrayMedian(weekReels.map((p) => p.views));
  const fol = Number.isFinite(followers) && followers > 0 ? followers : null;
  const week = {
    posts: posts.filter((p) => within(p, 7)).length,
    reels: weekReels.map((p) => ({
      id: p.id, code: p.code, createdAt: p.createdAt, views: p.views,
      engagement: xrayEngagement(p), multiple: xrayMultiple(p.views, typical),
    })),
    views: weekReels.reduce((sum, p) => sum + p.views, 0),
    median: weekMedian,
    engagement: xrayMedian(weekReels.map(xrayEngagement).filter((e) => e != null)),
    followers: fol,
    reach: weekMedian != null && fol ? weekMedian / fol : null,
    span,
    // span "last": when the newest reel of the window came out (null without reels).
    lastAt: weekReels.length ? weekReels.at(-1).createdAt : null,
    // The grid loaded back past 7 days ago (a pinned post can be old: it does not count).
    complete: posts.some((p) => !p.pinned && p.createdAt < nowSec - 7 * DAY_S),
  };
  return {
    at: nowSec * 1000, followers: null, gained: null, typical, typicalSpan, engagement,
    perWeek: recent ? recent / (30 / 7) : null, trend, hits, durations, hours, bench: [], videos: counted.length, week,
  };
}

// ---- "N× típico" on any reel's card (1.55) --------------------------------------
// A reel whose creator never went through the raio-x gets its typical the way vidIQ
// does it: the creator's Reels tab first page (12 reels, one request, the same query
// the raio-x sends on a grid tab) and the median of its views. Kept by creator for an
// hour in chrome.storage.local (XRAY_TYPICAL_KEY, shared by every tab), one request
// at a time, a gap between two, a cap per hour, and every read stops for 5 minutes
// when Instagram pushes back (the account was suspended over too many reads, 19/10).

export const XRAY_TYPICAL_KEY = "fbw_xray_typical";
export const XRAY_TYPICAL_TTL_MS = 3600_000;
export const XRAY_TYPICAL_PAUSE_MS = 5 * 60_000;
export const XRAY_TYPICAL_GAP_MS = 5000;
export const XRAY_TYPICAL_PER_HOUR = 30;
const XRAY_TYPICAL_RETRY_MS = 60_000; // no request went out (no page tokens yet)

/** The Reels tab's first page (`data` of the answer) → { typical, n }: the median of
 *  its reels' views (> 0), pinned and paid ones left out, as the raio-x counts. */
export function xrayTypicalFromReels(data) {
  const conn = data && (data.xdt_api__v1__clips__user__connection_v2 ||
    (data.fetch__XDTUserDict && data.fetch__XDTUserDict.clips_connection));
  const views = [];
  for (const e of ((conn && conn.edges) || []).slice(0, 12)) {
    const m = e && e.node && (e.node.media || e.node);
    if (!m || (m.timeline_pinned_user_ids || []).length || (m.clips_tab_pinned_user_ids || []).length) continue;
    if (m.is_paid_partnership === true) continue;
    const v = [m.play_count, m.ig_play_count, m.video_view_count, m.view_count].find((x) => typeof x === "number" && x > 0);
    if (v) views.push(v);
  }
  return { typical: xrayMedian(views), n: views.length };
}

/** What the main world brought back ({ status, url, text } or { noTokens }) →
 *  { kind: "ok", typical, n } | { kind: "blocked" } | { kind: "error" } | { kind: "retry" }. */
export function xrayTypicalAnswer({ status = 0, url = "", text = "", noTokens = false } = {}) {
  if (noTokens) return { kind: "retry" };
  if (status === 429 || status === 401 || status === 403 || /\/accounts\/login|\/challenge\//.test(url)) return { kind: "blocked" };
  let j = null;
  try { j = JSON.parse(String(text).replace(/^\s*for\s*\(;;\);/, "")); } catch {}
  if (status >= 200 && status < 300 && j && j.data && !j.errors) return { kind: "ok", ...xrayTypicalFromReels(j.data) };
  // Only an answer without data is read for Instagram's wait messages: a caption can say anything.
  if (/checkpoint|challenge_required|login_required|feedback_required|try again later|please wait|rate.?limit/i.test(String(text).slice(0, 4000))) return { kind: "blocked" };
  return { kind: "error" };
}

/** The creator to read now, or null: none during a pause, under the cap per hour, the
 *  gap after the last read; the newest wish first, a creator read within the hour skipped. */
export function xrayTypicalNext(store, wanted, now) {
  if (now < ((store && store.pausedUntil) || 0)) return null;
  const hour = ((store && store.hour) || []).filter((t) => now - t < 3600_000);
  if (hour.length >= XRAY_TYPICAL_PER_HOUR || (hour.length && now - Math.max(...hour) < XRAY_TYPICAL_GAP_MS)) return null;
  for (let i = wanted.length - 1; i >= 0; i--) {
    const c = store && store.by && store.by[wanted[i]];
    if (!c || now - c.at >= XRAY_TYPICAL_TTL_MS) return wanted[i];
  }
  return null;
}

/** The store after `key`'s answer (from xrayTypicalAnswer). A push-back pauses every
 *  read and keeps nothing for the creator (asked again after the pause); an error is
 *  kept for the hour as "no typical"; "retry" (no request went out) comes back in a minute. */
export function xrayTypicalDone(store, key, ans, now) {
  const by = {};
  for (const [k, c] of Object.entries((store && store.by) || {})) if (c && now - c.at < XRAY_TYPICAL_TTL_MS) by[k] = c;
  const hour = ((store && store.hour) || []).filter((t) => now - t < 3600_000);
  const pausedUntil = (store && store.pausedUntil) || 0;
  if (ans.kind === "retry") {
    by[key] = { at: now - XRAY_TYPICAL_TTL_MS + XRAY_TYPICAL_RETRY_MS, typical: null, n: 0, retry: true };
    return { by, hour, pausedUntil };
  }
  hour.push(now);
  if (ans.kind === "blocked") return { by, hour, pausedUntil: now + XRAY_TYPICAL_PAUSE_MS };
  by[key] = { at: now, typical: ans.kind === "ok" ? ans.typical : null, n: ans.kind === "ok" ? ans.n : 0 };
  return { by, hour, pausedUntil };
}

// ---- the verdict line, by fixed rule ------------------------------------------

const xrayPct = (a, b) => (b > 0 ? Math.round((a / b - 1) * 100) : null);

export function xrayVerdict(data, tracked) {
  const f = data.followers;
  const fDelta = f && f.now != null && f.weekAgo != null ? f.now - f.weekAgo : null;
  const tPct = data.trend ? xrayPct(data.trend.recent, data.trend.earlier) : null;
  const gPct = data.gained ? xrayPct(data.gained.week, data.gained.prevWeek) : null;
  const dir = gPct ?? tPct; // the week's views first, like the spec's headline; the 10×10 trend without them
  const reels = dir == null ? null : dir >= 10 ? "reels em alta" : dir <= -10 ? "reels esfriando" : "reels estáveis";
  const parts = [];
  if (fDelta != null) parts.push(`${fDelta >= 0 ? "+" : "−"}${xrayInt(Math.abs(fDelta))} seguidores na semana`);
  if (gPct != null) parts.push(`as views ganhas ${gPct >= 0 ? "subiram" : "caíram"} ${Math.abs(gPct)}% contra a semana anterior`);
  if (tPct != null) parts.push(`os 10 reels mais recentes renderam ${Math.abs(tPct)}% ${tPct >= 0 ? "mais" : "menos"} que os 10 anteriores`);
  let head;
  if (!tracked) {
    const w = data.week;
    const n = w ? w.reels.length : 0;
    const last = w && w.span === "last";
    if (last && w.lastAt) {
      const ago = Math.floor((data.at / 1000 - w.lastAt) / DAY_S);
      head = `Nenhum reel nos últimos 7 dias: o último saiu em ${xrayDm(new Date((w.lastAt - GMT3_S) * 1000).toISOString())}, há ${ago} ${ago === 1 ? "dia" : "dias"}.`;
      parts.unshift(`abaixo, ${n > 1 ? `os últimos ${n} reels` : "o último reel"} que a página carregou`);
    } else head = n ? `${n} ${n > 1 ? "reels" : "reel"} nos últimos 7 dias.` : "Nenhum reel nos últimos 7 dias.";
    const wPct = !last && w && w.median != null && data.typical ? xrayPct(w.median, data.typical) : null;
    const ref = data.typicalSpan === "last" ? "dos últimos reels" : "dos 30 dias";
    if (wPct != null) parts.unshift(Math.abs(wPct) < 5 ? `o reel típico da semana ficou igual ao ${ref}`
      : `o reel típico da semana ficou ${Math.abs(wPct)}% ${wPct >= 0 ? "acima" : "abaixo"} do ${ref}`);
    if (w && !last && !w.complete) parts.push("a página ainda não carregou a semana inteira: role a grade");
  } else {
    const fol = fDelta == null ? null : fDelta > 0 ? "Seguidores em alta" : fDelta < 0 ? "Perdendo seguidores" : "Seguidores parados";
    head = fol && reels ? `${fol}, ${reels}.` : fol ? `${fol}.` : reels ? `${reels[0].toUpperCase()}${reels.slice(1)}.` : "Poucas leituras ainda.";
  }
  const body = parts.length ? `${parts.join("; ")}.` : tracked ? "" : "Role a grade para ler mais reels.";
  return { head, body: body ? body[0].toUpperCase() + body.slice(1) : "" };
}

// ---- charts (SVG, drawn once) -------------------------------------------------

function xrayNiceTop(max) {
  const step = max / 3;
  const p = 10 ** Math.floor(Math.log10(step || 1));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= step) || 10 * p;
  return nice * 3;
}

// Monotone cubic through the points (d3's curveMonotoneX): the curve never overshoots a point.
function xrayMonotone(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) {
    if (n === 1) m.push(0);
    else if (i === 0) m.push(d[0]);
    else if (i === n - 1) m.push(d[n - 2]);
    else if (d[i - 1] * d[i] <= 0) m.push(0);
    else {
      const h0 = pts[i][0] - pts[i - 1][0], h1 = pts[i + 1][0] - pts[i][0], p = (d[i - 1] * h1 + d[i] * h0) / (h0 + h1);
      m.push(2 * Math.sign(d[i]) * Math.min(Math.abs(d[i - 1]), Math.abs(d[i]), 0.5 * Math.abs(p)));
    }
  }
  let s = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1][0] - pts[i][0]) / 3;
    s += `C${pts[i][0] + h},${pts[i][1] + m[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - m[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return s;
}

/**
 * The area chart of both Raio-x (mockup fb-warmer 2026-12-11-youtube-area, option C):
 * vidIQ's newer chart (3-stop gradient, glow under the line) and an amber glow rising
 * under each point at 2× the typical or more. points, oldest first:
 * { v (null = no reading: the line skips it), code (click opens it), tip, date (axis label or "") }.
 * With a typical (or `ref`, the scale's reference) the scale stops at 4× it and a taller point is cut ("↑"). `values`
 * labels every point (hot and cut ones always). `key` keeps the gradient ids apart and
 * stable: the panel is rewritten only when its HTML changes.
 */
function xrayAreaSvg({ W, H = 170, L = 44, B = 22, T = 18, key, label, points, typical = null, ref = typical, values = true, fmt = fmtXrayCount, extra = "" }) {
  const n = points.length, pad = 16, id = `fx-ag-${key}`;
  const top = Math.max(1, ...points.map((p) => p.v ?? 0));
  const max = xrayNiceTop(ref > 0 ? Math.max(1, Math.min(top, ref * 4)) : top);
  const y = (v) => T + (H - T - B) * (1 - Math.min(v, max) / max);
  const base = y(0);
  const step = n > 1 ? (W - L - 2 * pad) / (n - 1) : 0;
  const xs = points.map((_, i) => (n > 1 ? L + pad + step * i : (L + W) / 2));
  const pts = points.map((p, i) => (p.v == null ? null : [xs[i], y(p.v)])).filter(Boolean);
  let s = `<svg class="fx-ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${xrayEsc(label)}">`;
  for (let i = 0; i <= 3; i++) {
    const t = (max / 3) * i;
    s += `<line class="fx-gl" x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 7}" y="${y(t) + 3.5}" text-anchor="end">${t ? fmt(t) : "0"}</text>`;
  }
  if (pts.length) {
    const line = xrayMonotone(pts), area = `${line}L${pts.at(-1)[0]},${base}L${pts[0][0]},${base}Z`;
    s += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa8d8" stop-opacity=".42"/><stop offset=".6" stop-color="#4fa8d8" stop-opacity=".1"/><stop offset="1" stop-color="#4fa8d8" stop-opacity="0"/></linearGradient>`
      + `<radialGradient id="${id}h" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#e0a548" stop-opacity=".55"/><stop offset=".55" stop-color="#cf8f2e" stop-opacity=".12"/><stop offset="1" stop-color="#cf8f2e" stop-opacity="0"/></radialGradient>`
      + `<clipPath id="${id}c"><path d="${area}"/></clipPath>`
      + `<filter id="${id}f" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3.5" flood-color="#4fa8d8" flood-opacity=".55"/></filter></defs>`
      + `<path d="${area}" fill="url(#${id})"/><g clip-path="url(#${id}c)">`;
    points.forEach((p, i) => {
      if (p.v != null && typical > 0 && p.v / typical >= 2) s += `<ellipse cx="${xs[i]}" cy="${y(p.v)}" rx="48" ry="${base - y(p.v) + 10}" fill="url(#${id}h)"/>`;
    });
    s += `</g><path class="fx-aln" d="${line}" filter="url(#${id}f)"/>`;
  }
  if (typical > 0) s += `<line class="fx-typ" x1="${L}" x2="${W}" y1="${y(typical)}" y2="${y(typical)}"/>`;
  points.forEach((p, i) => {
    const cx = xs[i];
    if (p.date) s += `<text x="${cx}" y="${base + 14}" text-anchor="middle">${p.date}</text>`;
    if (p.v == null) {
      s += `<circle class="fx-miss" cx="${cx}" cy="${base - 4}" r="3.5"><title>${xrayEsc(p.tip)}</title></circle>`;
      return;
    }
    const cy = y(p.v), mult = typical > 0 ? p.v / typical : null, hot = mult >= 2, cut = p.v > max;
    s += `<g class="fx-go"${xrayOpen(p.code)}><circle class="fx-hitz" cx="${cx}" cy="${cy}" r="13"/>`
      + (hot ? `<circle class="fx-hglow" cx="${cx}" cy="${cy}" r="9"/><circle class="fx-pt fx-pthot" cx="${cx}" cy="${cy}" r="4.5"/>` : `<circle class="fx-pt" cx="${cx}" cy="${cy}" r="3"/>`)
      + `<title>${xrayEsc(p.tip)}</title></g>`;
    if (values || hot || cut) {
      // The first and last labels lean inward so they stay inside the card.
      const anc = n > 1 && i === n - 1 ? "end" : n > 1 && i === 0 ? "start" : "middle";
      const lx = cx + (anc === "end" ? 6 : anc === "start" ? -6 : 0);
      s += `<text x="${lx}" y="${cy - (hot ? 11 : 9)}" text-anchor="${anc}" class="fx-lab fx-halo${hot ? " fx-labhot" : ""}">${cut ? "↑ " : ""}${fmt(p.v)}${hot ? ` · ${fmtMultiple(mult)}` : ""}</text>`;
    }
  });
  return s + extra + "</svg>";
}

function xrayGainedSvg(gained) {
  const W = 600, H = 168, L = 44, B = 36, T = 14, days = gained.days, n = days.length;
  // The brackets sit under the same x as the points (xrayAreaSvg's 16 px padding).
  const step = n > 1 ? (W - L - 32) / (n - 1) : 0, px = (i) => L + 16 + step * i;
  const brk = (i0, i1, label) => {
    const a = px(i0) - step / 2 + 2, b = px(i1 - 1) + step / 2 - 2, yy = H - 14;
    return `<path class="fx-brk" d="M${a} ${yy - 4}v4H${b}v-4"/><text x="${(a + b) / 2}" y="${yy + 12}" text-anchor="middle" class="fx-lab">${label}</text>`;
  };
  return xrayAreaSvg({
    W, H, L, B, T, key: "g", label: `Views ganhas por dia, ${n} dias`, values: false,
    points: days.map((d, i) => ({
      v: d.views ?? null,
      tip: d.views == null ? `${xrayDm(d.day)} · sem leitura (o dia seguinte soma os dois)` : `${xrayDm(d.day)} · +${fmtXrayCount(d.views)} views`,
      date: i % 5 === 0 || i === n - 1 ? xrayDm(d.day) : "",
    })),
    extra: brk(n - 14, n - 7, `semana anterior · ${fmtXrayCount(gained.prevWeek)}`) + brk(n - 7, n, `esta semana · ${fmtXrayCount(gained.week)}`),
  });
}

function xrayFollowersSvg(series) {
  const W = 380, H = 168, L = 8, R = 54, T = 16, B = 22;
  const t = (d) => Date.parse(d + "T12:00:00Z");
  const t0 = t(series[0].day), t1 = t(series.at(-1).day);
  const max = xrayNiceTop(Math.max(...series.map((p) => p.followers)));
  const px = (d) => L + (W - L - R) * ((t(d) - t0) / (t1 - t0 || 1));
  const py = (v) => T + (H - T - B) * (1 - v / max);
  const pts = series.map((p) => `${px(p.day).toFixed(1)} ${py(p.followers).toFixed(1)}`);
  let s = `<svg class="fx-ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Seguidores por dia">`;
  for (let i = 0; i <= 2; i++) s += `<line class="fx-gl" x1="${L}" x2="${W - R}" y1="${py((max / 2) * i)}" y2="${py((max / 2) * i)}"/>`;
  s += `<path class="fx-ar" d="M${pts[0]}L${pts.join("L")}V${py(0)}H${px(series[0].day)}z"/><path class="fx-ln" d="M${pts.join("L")}"/>`;
  s += series.map((p) => `<circle cx="${px(p.day)}" cy="${py(p.followers)}" r="9" fill="transparent"><title>${xrayDm(p.day)} · ${xrayInt(p.followers)} seguidores</title></circle>`).join("");
  const e = series.at(-1), f = series[0];
  s += `<circle class="fx-dot" cx="${px(e.day)}" cy="${py(e.followers)}" r="4.5"/><text class="fx-lab" x="${px(e.day) + 9}" y="${py(e.followers) + 4}">${xrayInt(e.followers)}</text>`;
  s += `<text x="${L}" y="${py(f.followers) - 8}">${xrayInt(f.followers)}</text><text x="${L}" y="${H - 6}">${xrayDm(f.day)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${xrayDm(e.day)}</text>`;
  return s + "</svg>";
}

// A reel the panel cites opens on click, but carries no /reel/ link: every grid
// scanner (ours and other extensions') takes a[href*="/reel/"] for a grid tile and
// would hang its badges on the panel. The bridge opens it (action "open").
const xrayOpen = (code) => (code && /^[\w-]+$/.test(code) ? ` data-fx-act="open" data-fx-code="${code}"` : "");

// One point per reel of the week, oldest first, with the account's typical reel as a line.
// A 100× hit would flatten every other point: the scale stops at 4× the typical reel.
function xrayWeekSvg(reels, typical) {
  const ref = typical || xrayMedian(reels.map((r) => r.views)) || 1;
  let lastDay = "";
  const points = reels.map((r) => {
    const at = new Date((r.createdAt - GMT3_S) * 1000).toISOString();
    const day = at.slice(0, 10), date = day !== lastDay ? xrayDm(day) : "";
    lastDay = day;
    const tip = [`${xrayDm(day)} ${Number(at.slice(11, 13))}h · ${fmtXrayCount(r.views)} views`, r.multiple != null ? `${fmtMultiple(r.multiple)} o típico` : null,
      r.engagement > 0 ? `1 em cada ${Math.round(100 / r.engagement)} reage` : null].filter(Boolean).join(" · ");
    return { v: r.views, code: r.code, tip, date };
  });
  return xrayAreaSvg({ W: 960, key: "w", label: "Views dos reels dos últimos 7 dias", points, typical, ref, values: reels.length <= 14 });
}

const XRAY_FOLLOW = {
  idle: ["Acompanhar perfil", false],
  saving: ["Salvando…", true],
  saved: ["Acompanhado · números amanhã", true],
  error: ["Não salvou · tentar de novo", false],
};
const xrayFollowButton = (state) => {
  const [label, off] = XRAY_FOLLOW[state] || XRAY_FOLLOW.idle;
  return `<button type="button" class="fx-pri" data-fx-act="follow"${off ? " disabled" : ""}>${label}</button>`;
};
const xrayChip = (x) => (x != null && x >= 1.5 ? `<span class="fx-xc${x >= 2 ? " fx-hot" : ""}">${fmtMultiple(x)}</span>` : "");
const xrayDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const xrayDelta = (up, txt) => `<span class="fx-dl ${up ? "fx-up" : "fx-down"}">${txt}</span>`;

/**
 * The panel's inner HTML. view = { mode: "tracked" | "page", key, data, hubUrl }:
 * tracked data is the hub's raio-x (with bench and hit thumbs), page data is
 * xrayFromPage's. Actions are buttons with data-fx-act ("min", "follow").
 */
export function xrayPanelHTML(view) {
  const { data } = view;
  const tracked = view.mode === "tracked";
  const bench = Object.fromEntries((data.bench || []).map((m) => [m.key, m]));
  const niche = (m) => (m ? `${m.percentile >= 50 ? "Acima" : "Abaixo"} de ${m.percentile >= 50 ? m.percentile : 100 - m.percentile}% do nicho` : "");
  const v = xrayVerdict(data, tracked);
  const meta = tracked ? "Acompanhado · números do Hub" : `Só o que esta página carregou · ${data.videos} reels · sem histórico`;

  let tiles = "";
  if (tracked) {
    const g = data.gained, f = data.followers;
    const gPct = g ? xrayPct(g.week, g.prevWeek) : null;
    tiles += g
      ? `<div class="fx-tile" title="Quanto os reels cresceram em views nos últimos 7 dias, somando todos"><h3>Views ganhas · 7 dias</h3><div class="fx-n">+${fmtXrayCount(g.week)} ${gPct != null ? xrayDelta(gPct >= 0, `${Math.abs(gPct)}%`) : ""}</div><p>Semana anterior: ${fmtXrayCount(g.prevWeek)}</p></div>`
      : `<div class="fx-tile"><h3>Views ganhas · 7 dias</h3><div class="fx-n">—</div><p>Aparece depois da 2ª leitura</p></div>`;
    const fd = f && f.now != null && f.weekAgo != null ? f.now - f.weekAgo : null;
    const fPct = fd != null ? xrayPct(f.now, f.weekAgo) : null;
    tiles += `<div class="fx-tile"><h3>Seguidores</h3><div class="fx-n">${f && f.now != null ? xrayInt(f.now) : "—"} ${fPct != null ? xrayDelta(fd >= 0, `${fPct >= 0 ? "+" : "−"}${Math.abs(fPct)}%`) : ""}</div><p>${fd != null ? `${fd >= 0 ? "+" : "−"}${xrayInt(Math.abs(fd))} em 7 dias` : "Sem a leitura de 7 dias atrás"}</p></div>`;
  } else {
    const w = data.week;
    const n = w.reels.length;
    const span = w.span === "last" ? xrayLastN(n) : "7 dias";
    tiles += `<div class="fx-tile" title="Soma das views dos reels ${w.span === "last" ? `mais recentes que a página carregou (nenhum nos últimos 7 dias)` : "postados nos últimos 7 dias"}, como estão agora"><h3>Views · ${span}</h3><div class="fx-n">${n ? fmtXrayCount(w.views) : "—"}</div><p>${n ? `${n} ${n > 1 ? "reels" : "reel"} · típico ${fmtXrayCount(w.median)}` : "Nenhum reel na semana"}</p></div>`;
    const r = w.reach;
    tiles += `<div class="fx-tile" title="Reel típico da semana ÷ seguidores: quanto do próprio público um reel alcança"><h3>Views ÷ seguidores</h3><div class="fx-n">${r != null ? (r >= 1 ? fmtMultiple(r) : `${Math.round(r * 100)}%`) : "—"}</div><p>${w.followers ? `de ${fmtXrayCount(w.followers)} seguidores` : "Seguidores ainda não lidos"}</p></div>`;
  }
  const typ = data.typical;
  tiles += `<div class="fx-tile" title="Metade dos reels fica acima, metade abaixo. O selo × na grade compara cada reel com este número.${bench.medianViews ? ` No nicho: ${fmtXrayCount(bench.medianViews.nicheMedian)} views.` : ""}"><h3>Reel típico</h3><div class="fx-n">${typ != null ? `${fmtXrayCount(typ)} <small>views</small>` : "—"}</div><p>${typ != null ? niche(bench.medianViews) || (data.typicalSpan === "last" ? "Mediana dos últimos reels" : "Mediana de 30 dias") : `Menos de ${XRAY_MIN_VIDEOS} reels carregados`}</p></div>`;
  const weekEr = !tracked && data.week.engagement != null;
  const erSpan = !tracked && data.week.span === "last" ? xrayLastN(data.week.reels.length) : "7 dias";
  const er = weekEr ? data.week.engagement : data.engagement;
  const pctTxt = (x) => `${x.toFixed(1).replace(".", ",")}%`;
  const erNote = er > 0 ? `1 em cada ${Math.round(100 / er)} reage` : "Poucos reels com curtidas";
  tiles += `<div class="fx-tile" title="(curtidas + comentários) ÷ views, mediana dos reels${weekEr ? (data.week.span === "last" ? " mais recentes" : " dos últimos 7 dias") : ""}. ${erNote}."><h3>Engajamento${weekEr ? ` · ${erSpan}` : ""}</h3><div class="fx-n">${er != null ? pctTxt(er) : "—"}</div><p>${weekEr && data.engagement != null && data.typicalSpan !== "last" ? `30 dias: ${pctTxt(data.engagement)}` : erNote}</p></div>`;
  const pw = data.perWeek;
  tiles += `<div class="fx-tile" title="Posts por semana nos últimos 30 dias${bench.postsPerWeek ? `. No nicho: ${Math.round(bench.postsPerWeek.nicheMedian)} por semana` : ""}"><h3>Ritmo</h3><div class="fx-n">${pw != null ? `${pw < 10 ? pw.toFixed(1).replace(".", ",").replace(",0", "") : Math.round(pw)} <small>posts/semana</small>` : "—"}</div><p>${niche(bench.postsPerWeek) || "Últimos 30 dias"}</p></div>`;

  const c1 = data.gained
    ? xrayGainedSvg(data.gained)
    : `<div class="fx-empty-ch">Aparece depois da segunda leitura: o Hub precisa ver o mesmo reel em dois dias para saber quanto ele cresceu.</div>`;
  const series = data.followers?.series || [];
  const c2 = series.length >= 2
    ? xrayFollowersSvg(series)
    : `<div class="fx-empty-ch">Um ponto por dia; a linha aparece com duas leituras.</div>`;

  const hits = data.hits.length
    ? data.hits.map((h) => {
        const day = new Date((h.createdAt - GMT3_S) * 1000).toISOString().slice(0, 10);
        const meta2 = [xrayDm(day), h.durationS ? xrayDur(h.durationS) : null, h.engagement > 0 ? `1 em cada ${Math.round(100 / h.engagement)} reage` : null].filter(Boolean).join(" · ");
        const img = h.thumb ? `<img src="${xrayEsc(h.thumb)}" alt="" loading="lazy">` : `<i></i>`;
        return `<div class="fx-hit fx-go"${xrayOpen(h.code)} role="link" tabindex="0">${img}<span><b>${fmtXrayCount(h.views)} views</b><small>${meta2}</small></span>${xrayChip(h.multiple)}</div>`;
      }).join("")
    : `<p class="fx-note">${tracked || data.week.span !== "last" ? "Nenhum reel nos últimos 7 dias." : "A página ainda não carregou reels: role a grade."}</p>`;

  const ok = data.durations.filter((b) => b.posts >= XRAY_MIN_VIDEOS && b.median != null);
  const best = ok.reduce((a, b) => (!a || b.median > a.median ? b : a), null);
  const second = ok.filter((b) => b !== best).sort((a, b) => b.median - a.median)[0];
  const dmax = Math.max(1, ...data.durations.map((b) => b.median ?? 0));
  const durs = data.durations.map((b) => `<div class="fx-dur${b.posts < XRAY_MIN_VIDEOS ? " fx-few" : ""}${b === best ? " fx-best" : ""}" title="${b.label} · ${b.posts} reels${b.posts && b.posts < XRAY_MIN_VIDEOS ? " (poucos para comparar)" : ""}"><span>${b.label}</span><span><i style="width:${Math.max(2, ((b.median ?? 0) / dmax) * 100).toFixed(1)}%"></i></span><b>${b.posts ? fmtXrayCount(b.median) : "–"}</b></div>`).join("");
  const durNote = !best ? "Poucos reels por faixa para comparar." : !second ? `Quase tudo tem <b>${best.label}</b>.` : `Reels de <b>${best.label}</b> rendem ${fmtMultiple(best.median / second.median)} os de ${second.label}.`;

  const hv = data.hours.filter((h) => h.posts >= 3 && h.median != null).sort((a, b) => a.median - b.median);
  const hbest = hv.at(-1);
  const hrs = data.hours.map((h) => {
    const rank = hv.indexOf(h);
    return rank >= 0
      ? `<i style="--fx-o:${(0.18 + 0.82 * (rank / (hv.length - 1 || 1))).toFixed(2)}" title="${h.hour}h · ${h.posts} reels · típico de ${fmtXrayCount(h.median)} views"></i>`
      : `<i class="fx-na" title="${h.hour}h · ${h.posts ? `${h.posts} reel${h.posts > 1 ? "s" : ""} (poucos para comparar)` : "nenhum reel"}"></i>`;
  }).join("");
  const hrNote = hbest ? `Melhor hora: <b>${hbest.hour}h</b> (${hbest.posts} reels, típico de ${fmtXrayCount(hbest.median)} views). Horário de Brasília.` : "Poucos reels por hora para comparar.";

  const foot = tracked ? "Reel típico e × contados pelo Hub"
    : data.week.complete || data.week.span === "last" ? "Views como estão agora · role a grade para ler mais reels" : "A semana ainda não carregou inteira · role a grade";
  const charts = tracked
    ? `<div class="fx-row2"><div class="fx-card"><h4>Views ganhas por dia <span>${data.gained ? `${data.gained.days.length} dias` : ""}</span></h4>${c1}</div>`
      + `<div class="fx-card"><h4>Seguidores <span>${series.length >= 2 ? `${series.length} leituras` : ""}</span></h4>${c2}</div></div>`
    : `<div class="fx-card"><h4>${data.week.span === "last" ? `${xrayLastN(data.week.reels.length).replace(/^ú/, "Ú")} que a página carregou` : "Reels dos últimos 7 dias"} <span>views de cada um${data.typical ? ` · tracejado = reel típico (${fmtXrayCount(data.typical)})` : ""}</span></h4>${data.week.reels.length
      ? xrayWeekSvg(data.week.reels, data.typical)
      : `<div class="fx-empty-ch">Nenhum reel nos últimos 7 dias entre os que a página carregou.</div>`}</div>`;
  const hub = view.hubUrl ? `<a href="${xrayEsc(view.hubUrl.replace(/\/+$/, ""))}/#spy/perfis" target="_blank" rel="noopener">Abrir no Hub ↗</a>` : "";

  // The Hub's colour leak (shell.css .sb-light): the biggest reel's cover behind the panel.
  // A 32×40 canvas painted once in syncXrayPanel and stretched: no CSS filter on the page.
  const lit = (data.hits || []).find((h) => h.thumb);
  const light = lit ? `<canvas class="fx-light" width="32" height="40" data-src="${xrayEsc(lit.thumb)}" aria-hidden="true"></canvas>` : "";

  return `${light}<div class="fx-top"><span class="fx-mark"><i></i>Raio-x do perfil</span><span class="fx-meta">${meta}</span><span class="fx-sp"></span>`
    + (tracked ? "" : xrayFollowButton(view.follow))
    + `<button type="button" class="fx-ic" data-fx-act="min" title="Recolher / abrir os gráficos" aria-label="Recolher / abrir os gráficos"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button></div>`
    + `<div class="fx-verdict"><b>${v.head}</b><span>${v.body}</span></div>`
    + `<div class="fx-tiles">${tiles}</div>`
    + `<div class="fx-more">${charts}`
    + `<div class="fx-row3"><div class="fx-card"><h4>${tracked || data.week.span !== "last" ? "Estouros da semana" : "Estouros dos últimos reels"} <span>views ÷ reel típico</span></h4><div class="fx-hits">${hits}</div></div>`
    + `<div class="fx-card"><h4>Duração que rende <span>views do reel típico</span></h4><div class="fx-durs">${durs}</div><p class="fx-note">${durNote}</p></div>`
    + `<div class="fx-card"><h4>Hora da postagem <span>views do reel típico</span></h4><div class="fx-hrs">${hrs}</div><div class="fx-hrs-ax"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div><p class="fx-note">${hrNote}</p></div>`
    + `</div></div><div class="fx-foot"><span>${foot}</span>${hub}</div>`;
}

export const XRAY_CSS = `
#${XRAY_ID}{--fx-sky:#8ecae6;--fx-good:#b2dba4;--fx-amber:#f2cf94;--fx-bad:#f0a8a0;--fx-ink:#232833;--fx-fg:#eceff4;--fx-soft:#c3cbda;--fx-muted:#aeb9cd;--fx-mark:#4fa8d8;
  --fx-serif:"Charter","Iowan Old Style","Palatino",Georgia,serif;--fx-card:rgb(38 46 62/.3);--fx-line:rgb(255 255 255/.11);
  --fx-sheen:linear-gradient(162deg,rgb(255 255 255/.085),transparent 32%,transparent 70%,rgb(255 255 255/.035));
  --fx-edge:inset 0 1px 0 rgb(255 255 255/.17),inset 0 -1px 0 rgb(0 0 0/.32),0 16px 34px -22px rgb(0 0 0/.65);
  --fx-metal:linear-gradient(180deg,rgb(255 255 255/.13),rgb(255 255 255/.05));
  --fx-metal-edge:inset 0 1px 0 rgb(255 255 255/.16),inset 0 0 0 1px rgb(255 255 255/.06),0 4px 10px -6px rgb(0 0 0/.6);
  position:relative;isolation:isolate;overflow:hidden;box-sizing:border-box;margin:4px 0 16px;padding:14px 14px 12px;border-radius:18px;color:var(--fx-fg);text-align:left;
  font:500 12.5px/1.4 "Geist",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  background:#12151d;
  box-shadow:inset 0 0 0 1px rgb(255 255 255/.07),inset 0 1px 0 rgb(255 255 255/.14),inset 0 -1px 0 rgb(0 0 0/.5),0 18px 40px -18px rgb(0 0 0/.7)}
#${XRAY_ID}::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;
  background:linear-gradient(162deg,rgb(255 255 255/.07),transparent 26%,transparent 72%,rgb(255 255 255/.035)),
    repeating-linear-gradient(90deg,rgb(255 255 255/.012) 0 1px,transparent 1px 3px),
    radial-gradient(120% 75% at 35% 18%,transparent 30%,rgb(10 12 18/.78))}
#${XRAY_ID} .fx-light{position:absolute;left:-14%;top:-14%;width:128%;height:128%;z-index:-2;pointer-events:none;opacity:.8}
#${XRAY_ID} *{box-sizing:border-box;margin:0}
#${XRAY_ID} button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}
#${XRAY_ID} a{color:inherit;text-decoration:none}
#${XRAY_ID} .fx-top{display:flex;align-items:center;gap:10px;margin-bottom:11px}
#${XRAY_ID} .fx-mark{display:inline-flex;align-items:center;gap:8px;font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgb(216 222 233/.72);text-shadow:0 1px 0 rgb(0 0 0/.55)}
#${XRAY_ID} .fx-mark i{width:7px;height:7px;border-radius:50%;background:var(--fx-sky);box-shadow:0 0 8px rgb(142 202 230/.6)}
#${XRAY_ID} .fx-meta{color:var(--fx-muted);font-size:11.5px}
#${XRAY_ID} .fx-sp{flex:1}
#${XRAY_ID} .fx-ic{width:28px;height:28px;border-radius:8px;background:var(--fx-metal);box-shadow:var(--fx-metal-edge);color:var(--fx-soft);display:grid;place-items:center}
#${XRAY_ID} .fx-ic:hover{background:linear-gradient(180deg,rgb(255 255 255/.18),rgb(255 255 255/.07));color:#fff}
#${XRAY_ID} .fx-ic svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s cubic-bezier(.22,1,.36,1)}
#${XRAY_ID}[data-min="1"] .fx-ic svg{transform:rotate(180deg)}
#${XRAY_ID}[data-min="1"] .fx-more{display:none}
#${XRAY_ID} .fx-verdict{margin:0 2px 12px;font-size:13.5px}
#${XRAY_ID} .fx-verdict b{font:600 16px/1.3 var(--fx-serif);color:#f0f2f8;margin-right:8px}
#${XRAY_ID} .fx-verdict span{color:var(--fx-soft)}
#${XRAY_ID} .fx-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
#${XRAY_ID} .fx-tile{padding:11px 12px 12px;border-radius:14px;border:1px solid var(--fx-line);background:var(--fx-sheen),var(--fx-card);box-shadow:var(--fx-edge);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);min-width:0}
#${XRAY_ID} .fx-tile h3{font-size:10.5px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:#a6b3c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#${XRAY_ID} .fx-n{display:flex;align-items:baseline;gap:7px;margin-top:6px;font:700 23px/1.1 var(--fx-serif);color:#f0f2f8;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap}
#${XRAY_ID} .fx-n small{font:500 12px "Geist",ui-sans-serif,system-ui,sans-serif;color:var(--fx-soft)}
#${XRAY_ID} .fx-tile p{margin-top:6px;font-size:11.5px;color:var(--fx-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#${XRAY_ID} .fx-dl{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 7px;border-radius:999px;font:600 11.5px "Geist",ui-sans-serif,system-ui,sans-serif;background:var(--fx-metal);box-shadow:var(--fx-metal-edge);color:var(--fx-fg)}
#${XRAY_ID} .fx-dl::before{content:"";border:4px solid transparent}
#${XRAY_ID} .fx-up::before{border-bottom:6px solid var(--fx-good);border-top:0}
#${XRAY_ID} .fx-down::before{border-top:6px solid var(--fx-bad);border-bottom:0}
#${XRAY_ID} .fx-empty{grid-column:span 2;display:flex;flex-direction:column;justify-content:space-between;background:rgb(255 255 255/.02)}
#${XRAY_ID} .fx-empty .fx-n{font:500 13px/1.4 "Geist",ui-sans-serif,system-ui,sans-serif;color:var(--fx-soft);white-space:normal;letter-spacing:0}
#${XRAY_ID} .fx-pri{align-self:flex-start;height:28px;padding:0 12px;margin-top:8px;border-radius:8px;background:var(--fx-metal);box-shadow:var(--fx-metal-edge);color:#fff;font-weight:600;font-size:12px}
#${XRAY_ID} .fx-pri:not(:disabled):hover{background:linear-gradient(180deg,rgb(255 255 255/.18),rgb(255 255 255/.07))}
#${XRAY_ID} .fx-pri:disabled{opacity:.6;cursor:default}
#${XRAY_ID} .fx-more{margin-top:8px;display:grid;gap:8px}
#${XRAY_ID} .fx-row2{display:grid;grid-template-columns:1.55fr 1fr;gap:8px}
#${XRAY_ID} .fx-row3{display:grid;grid-template-columns:1.25fr 1fr 1.1fr;gap:8px}
#${XRAY_ID} .fx-card{padding:12px 13px 11px;border-radius:14px;border:1px solid var(--fx-line);background:var(--fx-sheen),var(--fx-card);box-shadow:var(--fx-edge);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);min-width:0}
#${XRAY_ID} .fx-card h4{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgb(216 222 233/.62);text-shadow:0 1px 0 rgb(0 0 0/.5)}
#${XRAY_ID} .fx-card h4 span{font-weight:500;letter-spacing:0;text-transform:none;text-shadow:none;color:var(--fx-muted);font-size:11.5px}
#${XRAY_ID} .fx-note{margin-top:7px;font-size:11.5px;color:var(--fx-muted)}
#${XRAY_ID} .fx-note b{color:var(--fx-fg);font-weight:600}
#${XRAY_ID} svg.fx-ch{display:block;width:100%;height:auto;margin-top:8px;overflow:visible}
#${XRAY_ID} .fx-ch text{font:500 10.5px "Geist",ui-sans-serif,system-ui,sans-serif;fill:var(--fx-muted);font-variant-numeric:tabular-nums}
#${XRAY_ID} .fx-gl{stroke:rgb(255 255 255/.07);stroke-width:1}
#${XRAY_ID} .fx-typ{stroke:rgb(255 255 255/.5);stroke-width:1;stroke-dasharray:4 4}
#${XRAY_ID} .fx-top .fx-pri{margin-top:0;height:26px}
#${XRAY_ID} .fx-miss{fill:none;stroke:rgb(255 255 255/.32);stroke-dasharray:2 2}
#${XRAY_ID} .fx-aln{fill:none;stroke:#8ecae6;stroke-width:2.25;stroke-linecap:round;stroke-linejoin:round}
#${XRAY_ID} .fx-pt{fill:#8ecae6;stroke:#1e2430;stroke-width:1.5}
#${XRAY_ID} .fx-pt.fx-pthot{fill:#f2cf94;stroke-width:2}
#${XRAY_ID} .fx-hglow{fill:#e0a548;opacity:.18}
#${XRAY_ID} .fx-hitz{fill:transparent}
#${XRAY_ID} .fx-go:hover .fx-pt{fill:#fff}
#${XRAY_ID} .fx-go:hover .fx-pt.fx-pthot{fill:#fbe7c0}
#${XRAY_ID} .fx-ch .fx-halo{paint-order:stroke;stroke:rgb(22 27 37/.9);stroke-width:3.5px;stroke-linejoin:round}
#${XRAY_ID} .fx-ch .fx-labhot{fill:#fbe7c0}
#${XRAY_ID} .fx-ln{fill:none;stroke:var(--fx-mark);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
#${XRAY_ID} .fx-ar{fill:var(--fx-mark);opacity:.12}
#${XRAY_ID} .fx-dot{fill:var(--fx-mark);stroke:#1e2430;stroke-width:2}
#${XRAY_ID} .fx-ch .fx-lab{fill:var(--fx-fg);font-weight:600}
#${XRAY_ID} .fx-brk{stroke:rgb(255 255 255/.28);stroke-width:1;fill:none}
#${XRAY_ID} .fx-empty-ch{display:grid;place-items:center;text-align:center;height:150px;margin-top:8px;border-radius:10px;color:var(--fx-muted);font-size:12px;box-shadow:inset 0 0 0 1px rgb(255 255 255/.07);padding:0 30px}
#${XRAY_ID} .fx-hits{display:grid;gap:7px;margin-top:9px}
#${XRAY_ID} .fx-go[data-fx-act]{cursor:pointer}
#${XRAY_ID} .fx-hit{display:grid;grid-template-columns:40px 1fr auto;gap:10px;align-items:center}
#${XRAY_ID} .fx-hit img,#${XRAY_ID} .fx-hit>i{width:40px;height:54px;border-radius:7px;object-fit:cover;background:#2a2d32;display:block}
#${XRAY_ID} .fx-hit b{display:block;font:700 15px/1.2 var(--fx-serif);color:#f0f2f8;font-variant-numeric:tabular-nums}
#${XRAY_ID} .fx-hit small{color:var(--fx-muted);font-size:11.5px}
#${XRAY_ID} .fx-xc{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:999px;background:var(--fx-metal);box-shadow:var(--fx-metal-edge);font-weight:600;font-size:11.5px;font-variant-numeric:tabular-nums}
#${XRAY_ID} .fx-xc.fx-hot{box-shadow:inset 0 1px 0 rgb(255 255 255/.16),inset 0 0 0 1px color-mix(in oklab,var(--fx-amber) 55%,transparent),0 4px 10px -6px rgb(0 0 0/.6);color:#fbe7c0}
#${XRAY_ID} .fx-xc.fx-hot::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--fx-amber)}
#${XRAY_ID} .fx-durs{display:grid;gap:6px;margin-top:10px}
#${XRAY_ID} .fx-dur{display:grid;grid-template-columns:66px 1fr 54px;gap:8px;align-items:center;font-size:11.5px;color:var(--fx-muted);font-variant-numeric:tabular-nums}
#${XRAY_ID} .fx-dur>span:nth-child(2){display:block;height:10px;border-radius:6px;background:rgb(0 0 0/.22);box-shadow:inset 0 1px 3px rgb(0 0 0/.4)}
#${XRAY_ID} .fx-dur i{display:block;height:100%;border-radius:6px;background:var(--fx-sky);box-shadow:0 0 8px rgb(142 202 230/.5)}
#${XRAY_ID} .fx-dur.fx-few i{opacity:.4}
#${XRAY_ID} .fx-dur.fx-best{color:var(--fx-fg)}
#${XRAY_ID} .fx-dur b{font-weight:600;text-align:right}
#${XRAY_ID} .fx-hrs{display:grid;grid-template-columns:repeat(24,1fr);gap:2px;margin-top:12px}
#${XRAY_ID} .fx-hrs i{display:block;height:26px;border-radius:5px;background:var(--fx-sky);opacity:var(--fx-o,.1);box-shadow:inset 0 1px 0 rgb(255 255 255/.25)}
#${XRAY_ID} .fx-hrs i.fx-na{background:rgb(0 0 0/.22);box-shadow:inset 0 1px 3px rgb(0 0 0/.4);opacity:1}
#${XRAY_ID} .fx-hrs-ax{display:flex;justify-content:space-between;margin-top:5px;font-size:10.5px;color:var(--fx-muted)}
#${XRAY_ID} .fx-foot{display:flex;justify-content:space-between;gap:10px;margin-top:10px;padding:0 2px;font-size:11.5px;color:var(--fx-muted)}
#${XRAY_ID} .fx-foot a{color:var(--fx-sky)}
@media (prefers-reduced-motion:reduce){#${XRAY_ID} .fx-ic svg{transition:none}}
`;

/**
 * Keeps one panel right after the profile's header. view null removes it. The
 * HTML is rewritten only when it changes (Instagram watches its own subtree);
 * `min` is the collapsed state, `onAction(name, button)` gets the buttons' clicks.
 */
// Draws the cover once, small and blurred, into the light's canvas (the same image the
// hit row already loads, so it comes from the cache). Tainting does not matter: nothing reads it.
function paintXrayLight(canvas) {
  const src = canvas?.dataset.src;
  const ctx = src && canvas.getContext?.("2d");
  if (!ctx) return;
  const img = new Image();
  img.onload = () => {
    ctx.filter = "blur(3px) saturate(1.7) brightness(.62)";
    // cover: crop the image to the canvas's 4:5
    const r = Math.max(32 / img.naturalWidth, 40 / img.naturalHeight);
    const w = img.naturalWidth * r, h = img.naturalHeight * r;
    ctx.drawImage(img, (32 - w) / 2, (40 - h) / 2, w, h);
  };
  img.src = src;
}

export function syncXrayPanel(doc, view, { min = false, onAction } = {}) {
  const existing = doc.getElementById(XRAY_ID);
  const header = view ? doc.querySelector("main header") : null;
  if (!view || !header || !header.parentElement) {
    existing?.remove();
    return null;
  }
  let style = doc.getElementById(XRAY_STYLE_ID);
  if (!style) {
    style = doc.createElement("style");
    style.id = XRAY_STYLE_ID;
    (doc.head || doc.documentElement).appendChild(style);
  }
  if (style.textContent !== XRAY_CSS) style.textContent = XRAY_CSS;
  // A panel another isolated world made (before an extension reload) has a dead listener.
  let panel = existing && existing.__fbwXrayFire ? existing : null;
  if (existing && !panel) existing.remove();
  if (!panel) {
    panel = doc.createElement("section");
    panel.id = XRAY_ID;
    const fire = (e) => {
      const btn = e.target.closest?.("[data-fx-act]");
      if (!btn || !panel.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      panel.__fbwXrayAction?.(btn.dataset.fxAct, btn);
    };
    panel.__fbwXrayFire = fire;
    panel.addEventListener("click", fire);
    // The hit rows are role="link" without being links: Enter opens them too.
    panel.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches?.('[role="link"][data-fx-act]')) fire(e); });
  }
  panel.__fbwXrayAction = onAction;
  const html = xrayPanelHTML(view);
  if (panel.__fbwXrayHtml !== html) {
    panel.innerHTML = html;
    panel.__fbwXrayHtml = html;
    paintXrayLight(panel.querySelector("canvas.fx-light"));
  }
  if (panel.dataset.key !== view.key) panel.dataset.key = view.key;
  if (panel.dataset.mode !== view.mode) panel.dataset.mode = view.mode;
  const m = min ? "1" : "";
  if ((panel.dataset.min || "") !== m) panel.dataset.min = m;
  if (header.nextElementSibling !== panel) header.insertAdjacentElement("afterend", panel);
  return panel;
}
