// YouTube's numbers strip (mockup 2026-12-11, section 7 option C): one brushed-metal
// bar with VPH · × · views · likes · comments, tinted from the left by the colour of
// the ×, and the exact date and time underneath. Also the id parsing of cards and
// URLs. INLINED into content/yt/yt-relay.js — see ./README.md (no imports here).
import { overlayIcon } from "./overlayUi.js";

const YT_ID = /^[\w-]{11}$/;

/** The video id of a /watch?v=, /shorts/, /embed/ or youtu.be link, or null. */
export function ytIdFromHref(href) {
  if (!href) return null;
  let u;
  try { u = new URL(href, "https://www.youtube.com"); } catch { return null; }
  const v = u.searchParams.get("v");
  if (/(^|\.)youtube\.com$/.test(u.hostname) && u.pathname === "/watch") return v && YT_ID.test(v) ? v : null;
  const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})(?:[/?#]|$)/) ||
    (u.hostname === "youtu.be" && u.pathname.match(/^\/([\w-]{11})$/));
  return m ? m[1] : null;
}

/** The id YouTube writes into a lockup's class list ("content-id-RBo4v3nDLDI"). */
export function ytIdFromClass(className) {
  const m = String(className || "").match(/(?:^|\s)content-id-([\w-]{11})(?:\s|$)/);
  return m ? m[1] : null;
}

/** "@CR3ALITY" from "/@CR3ALITY/shorts", or null. */
export function ytHandleFromHref(href) {
  const m = String(href || "").match(/\/@([^/?#]+)/);
  return m ? `@${decodeURIComponent(m[1])}` : null;
}

// vidIQ's scale in Nord colours: under 2× nothing, then blue, purple, crimson.
export const YT_TIERS = [
  { min: 10, key: "red", color: "#bf616a" },
  { min: 5, key: "purple", color: "#b48ead" },
  { min: 2, key: "blue", color: "#81a1c1" },
];

/** The tier of a ×, or null below 2× (and for no × at all). */
export function ytTier(x) {
  if (x == null || !Number.isFinite(x)) return null;
  return YT_TIERS.find((t) => x >= t.min) || null;
}

const ytNf = new Intl.NumberFormat("pt-BR");
/** "18.822" — exact, pt-BR grouping; "—" when unknown. */
export function ytInt(n) {
  return n == null || !Number.isFinite(n) ? "—" : ytNf.format(Math.round(n));
}

/** "3,8×", "21×". */
export function ytFmtX(x) {
  if (x == null || !Number.isFinite(x)) return "";
  return (x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace(".", ",")) + "×";
}

/** pt-BR short count for prose: "940", "1,1 mil", "31 mil", "1,32 mi". */
export function ytShortCount(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, "").replace(".", ",") + " mi";
  if (a >= 1e4) return Math.round(n / 1e3) + " mil";
  if (a >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "").replace(".", ",") + " mil";
  return String(Math.round(n));
}

const ytDtf = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
/** ISO (any offset) → "05/12/2026 15:11" in Brasília time; "" when invalid. */
export function ytDateTime(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const p = Object.fromEntries(ytDtf.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

/**
 * What the strip shows for one video. `stat` is FBW_YT_STATS's row, `baseline` is
 * FBW_YT_BASELINE's answer for its channel (undefined while it is on the way, null
 * when it failed). × compares with the median of the same format only.
 */
export function ytStripModel(stat, baseline, nowMs = Date.now()) {
  if (!stat) return null;
  const posted = Date.parse(stat.publishedAt || "");
  const views = Number.isFinite(stat.views) ? stat.views : null;
  const vph = views != null && Number.isFinite(posted) ? views / Math.max((nowMs - posted) / 3600e3, 1) : null;
  const fmt = baseline ? baseline[stat.isShort ? "short" : "long"] : null;
  const typical = fmt && fmt.median > 0 ? fmt.median : null;
  const x = typical && views != null ? views / typical : null;
  return {
    views, likes: stat.likes ?? null, comments: stat.comments ?? null, vph, typical, x,
    tier: ytTier(x), isShort: !!stat.isShort, date: ytDateTime(stat.publishedAt),
    xPending: baseline === undefined,
  };
}

const ytSeg = (icon, text, title, cls = "") =>
  `<span class="sw-yq-s${cls}"${title ? ` title="${title}"` : ""}>${icon ? overlayIcon(icon, 11) : ""}${text}</span>`;

/**
 * The strip's markup. variant: "wide" (grid card: five in the bar, the date
 * below), "narrow" (Shorts cards: VPH, × and views in the bar, the rest below),
 * "side" (the watch page's related column, ~150 px: VPH and × in the bar, the rest
 * wrapping below), "fit" (watch page: everything in one bar sized to its content).
 */
export function ytStripHTML(m, variant = "wide") {
  if (!m) return "";
  const fmtName = m.isShort ? "Short" : "longo";
  const xTitle = m.x != null ? `${ytFmtX(m.x)} o ${fmtName} típico do canal (${ytShortCount(m.typical)} views)`
    : m.xPending ? "Calculando o típico do canal…" : `Sem ${fmtName}s recentes no canal para comparar`;
  const vph = ytSeg("", `<b>${ytInt(m.vph)}</b><small>VPH</small>`, "VPH — views por hora desde a postagem (média)");
  const x = ytSeg("", `<b>${m.x != null ? ytFmtX(m.x) : m.xPending ? "…×" : "—×"}</b>`, xTitle, m.tier ? " sw-yq-xs" : "");
  const views = ytSeg("eye", `<b>${ytInt(m.views)}</b>`, "Views (exato)");
  const likes = ytSeg("heart", `<b>${ytInt(m.likes)}</b>`, "Curtidas");
  const comments = ytSeg("msg", `<b>${ytInt(m.comments)}</b>`, "Comentários");
  const date = m.date ? ytSeg("cal", `<b>${m.date}</b>`, "Publicado (horário de Brasília)") : "";
  const sep = "<i></i>";
  const bar = (segs) =>
    `<div class="sw-yq-bar${m.tier ? " sw-yq-tint" : ""}"${m.tier ? ` style="--c:${m.tier.color}"` : ""}>${segs.filter(Boolean).join(sep)}</div>`;
  if (variant === "fit") return `<div class="sw-yq sw-yq-fit">${bar([vph, x, views, likes, comments, date])}</div>`;
  if (variant === "side") return `<div class="sw-yq sw-yq-side">${bar([vph, x])}<div class="sw-yq-date">${views}${likes}${comments}${date}</div></div>`;
  if (variant === "narrow") return `<div class="sw-yq">${bar([vph, x, views])}<div class="sw-yq-date">${likes}${comments}${date}</div></div>`;
  return `<div class="sw-yq">${bar([vph, x, views, likes, comments])}<div class="sw-yq-date">${date}</div></div>`;
}

const METAL = "repeating-linear-gradient(90deg,rgb(255 255 255/.014) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgb(255 255 255/.13),rgb(255 255 255/.05)),#1b1f28";
// Copied from the approved mockup (section 7, option C). No backticks inside.
export const YT_STRIP_CSS = `
.sw-yq{margin-top:7px;color:#eceff4;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;line-height:1;text-align:left;cursor:default}
.sw-yq svg{display:block;flex:none;width:11px;height:11px;color:#aeb9cd}
.sw-yq-bar{display:flex;align-items:stretch;height:28px;border-radius:9px;overflow:hidden;background:${METAL};
  box-shadow:inset 0 1px 0 rgb(255 255 255/.16),inset 0 0 0 1px rgb(255 255 255/.06),0 4px 10px -6px rgb(0 0 0/.6)}
.sw-yq-fit .sw-yq-bar,.sw-yq-side .sw-yq-bar{display:inline-flex}
.sw-yq-side .sw-yq-date{flex-wrap:wrap;row-gap:5px}
.sw-yq-bar>i{flex:none;width:1px;margin:7px 0;background:rgb(255 255 255/.1)}
.sw-yq-s{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:4px;padding:0 9px;font-size:12px;white-space:nowrap}
.sw-yq-s b{font-weight:700;font-variant-numeric:tabular-nums}
.sw-yq-s small{font-size:11px;font-weight:700;color:#c3cbda}
.sw-yq-s.sw-yq-xs{color:#fff;text-shadow:0 1px 0 rgb(0 0 0/.35);background:radial-gradient(120% 150% at 50% 115%,color-mix(in oklab,var(--c) 85%,transparent),transparent 75%),linear-gradient(180deg,color-mix(in oklab,var(--c) 45%,transparent),color-mix(in oklab,var(--c) 22%,transparent));box-shadow:inset 0 -2px 0 var(--c),inset 0 1px 0 rgb(255 255 255/.18)}
.sw-yq-tint{background:linear-gradient(90deg,color-mix(in oklab,var(--c) 70%,transparent) 0,color-mix(in oklab,var(--c) 30%,transparent) 36%,transparent 70%),${METAL};
  box-shadow:inset 3px 0 0 var(--c),inset 0 1px 0 rgb(255 255 255/.18),inset 0 0 0 1px color-mix(in oklab,var(--c) 30%,rgb(255 255 255/.06)),0 8px 18px -10px var(--c)}
.sw-yq-tint .sw-yq-s:nth-child(3){color:#fff}
.sw-yq-date{display:flex;align-items:center;gap:4px;margin-top:5px;font-size:11px;color:#aeb9cd;white-space:nowrap}
.sw-yq-date .sw-yq-s{flex:none;padding:0;font-size:11px;gap:4px}
.sw-yq-date .sw-yq-s+.sw-yq-s{margin-left:8px}
.sw-yq-date b{font-weight:600;color:#d8dee9}`;
