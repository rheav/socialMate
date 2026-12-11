// "Baixar este frame" (socialMate 1.56): the camera button on the PLAYER rails of
// Instagram, Facebook, TikTok and YouTube. INLINED into content scripts — see
// src/lib/shared/README.md before editing (no imports allowed in this file).
//
// Measured 2026-12-11 (socialmate-hub docs/research/2026-12-11-youtube-spy/frame.md):
// the page's own <video> is MSE on every network, and drawing it on a canvas does
// NOT taint, so the exact frame on screen is always available at once. The player
// may be playing a lower rendition than the best file the page knows, so a caller
// can pass that file as `alt`: it is opened in a hidden <video> at the same instant
// and wins only when it really is larger. Any failure, or more than FRAME_ALT_MS,
// falls back to the page's frame.

export const FRAME_ALT_MS = 8000;

const framePad = (n, w = 2) => String(n).padStart(w, "0");

/** 12.4 → "00m12s400" — the file-name suffix. */
export function frameStamp(timeS) {
  const ms = Math.max(0, Math.round((Number(timeS) || 0) * 1000));
  return `${framePad(Math.floor(ms / 60000))}m${framePad(Math.floor(ms / 1000) % 60)}s${framePad(ms % 1000, 3)}`;
}

/** 12.4 → "00:12,4" — the clock in the label (tenths, pt-BR comma). */
export function frameClock(timeS) {
  const ds = Math.max(0, Math.round((Number(timeS) || 0) * 10));
  return `${framePad(Math.floor(ds / 600))}:${framePad(Math.floor(ds / 10) % 60)},${ds % 10}`;
}

/** "00:12,4 · 1080×1920" — what the paused camera and the menu header say. */
export function frameLabel(timeS, w, h) {
  return `${frameClock(timeS)} · ${w}×${h}`;
}

/** The network's own download name with its extension swapped for "-<stamp>.png". */
export function frameFilename(base, timeS) {
  return `${String(base || "frame").replace(/\.[a-z0-9]{2,4}$/i, "")}-${frameStamp(timeS)}.png`;
}

export const FRAME_MENU_W = 236;
const FRAME_MENU_H = 140;
/** The menu opens to the RIGHT of the camera (the rails sit on the video's left edge), flipping left near the window's edge. */
export function frameMenuPos(rect, view) {
  const right = rect.right + 10;
  const left = right + FRAME_MENU_W > view.width - 8 ? rect.left - 10 - FRAME_MENU_W : right;
  return {
    top: Math.max(8, Math.min(view.height - FRAME_MENU_H, rect.top - 4)),
    left: Math.max(8, left),
  };
}

const FRAME_TAG = (t, w, h) => `<span class="sw-frame-tag"><b>${frameClock(t)}</b> · ${w}×${h}</span>`;

// The doubled class outranks RAIL_CSS's hover rule whatever order the two sheets land in.
export const FRAME_CSS = `
.sw-rb.sw-frame-on{color:#8ecae6;background:rgba(142,202,230,.2)}
.sw-rb.sw-rb.sw-frame-on .sw-rb-lbl{opacity:1;transform:translate(0,-50%)}
.sw-rb.sw-rb.sw-menu-open .sw-rb-lbl{opacity:0}
.sw-frame-tag{color:#aeb9cd;font-variant-numeric:tabular-nums}
.sw-frame-tag b{color:#8ecae6;font-weight:700}
.fbw-frame-menu{position:fixed;z-index:2147483600;display:grid;gap:2px;width:${FRAME_MENU_W}px;padding:4px;border-radius:12px;
  box-sizing:border-box;background:rgba(35,40,51,.97);border:1px solid rgba(217,224,238,.16);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 10px 28px rgba(0,0,0,.4);
  font:600 12px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;color:#eceff4}
.fbw-frame-menu .hd{padding:6px 9px 7px;margin-bottom:2px;color:#7d889c;font-size:11px;font-variant-numeric:tabular-nums;
  border-bottom:1px solid rgba(217,224,238,.1)}
.fbw-frame-menu .hd b{color:#8ecae6}
.fbw-frame-menu button{height:28px;border:0;border-radius:8px;background:transparent;color:#aeb9cd;text-align:left;
  padding:0 9px;cursor:pointer;font:inherit}
.fbw-frame-menu button:hover{background:rgba(255,255,255,.08);color:#eceff4}`;

export function ensureFrameStyle() {
  if (document.getElementById("fbw-frame-style")) return;
  const s = document.createElement("style");
  s.id = "fbw-frame-style";
  s.textContent = FRAME_CSS;
  (document.head || document.documentElement).appendChild(s);
}

// One frame of `src` on a canvas, or null when it has none yet. getImageData
// throws on a tainted canvas, so a cross-origin miss fails HERE, not at toBlob.
function frameDraw(src) {
  const width = src.videoWidth;
  const height = src.videoHeight;
  if (!width || !height) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(src, 0, 0, width, height);
  ctx.getImageData(0, 0, 1, 1);
  return { canvas, width, height };
}

// The alt file at `timeS` in a detached <video>; the URL lets the browser fetch
// only the ranges that seek needs (TikTok: ~6 s against 13–23 s for the whole file).
function frameAlt(alt, timeS, ms = FRAME_ALT_MS) {
  const v = document.createElement("video");
  v.muted = true;
  v.preload = "auto";
  if (alt.crossOrigin) v.crossOrigin = alt.crossOrigin;
  let timer = 0;
  return new Promise((ok, no) => {
    timer = setTimeout(() => no(new Error("alt timeout")), ms);
    v.onerror = () => no(new Error("alt error"));
    v.onloadedmetadata = () => {
      const end = Number.isFinite(v.duration) ? v.duration - 0.05 : Infinity;
      v.currentTime = Math.max(0, Math.min(timeS + (alt.offsetS || 0), end));
    };
    v.onseeked = () => {
      try { const f = frameDraw(v); if (f) ok(f); else no(new Error("alt empty")); } catch (e) { no(e); }
    };
    v.src = alt.src;
  }).finally(() => {
    clearTimeout(timer);
    v.onerror = v.onloadedmetadata = v.onseeked = null;
    v.removeAttribute("src");
    v.load(); // drops the connection and the decoder
  });
}

/**
 * The frame on screen at the moment of the call, as a PNG. Paused or playing: the
 * page's video is drawn synchronously, before the first await, so a playing video
 * gives the instant of the click. `alt` = { src, crossOrigin, offsetS, w?, h? }:
 * the same video at a higher resolution (w×h, when known, skips a file that is not
 * larger). Resolves { blob, width, height, time }.
 */
export async function grabVideoFrame(video, { alt } = {}) {
  const time = video.currentTime || 0;
  let best = null;
  try { best = frameDraw(video); } catch (e) { console.warn("[fbw] page frame failed", e); }
  const area = (f) => (f ? f.width * f.height : 0);
  if (alt && alt.src && !(alt.w && alt.h && alt.w * alt.h <= area(best))) {
    const hi = await frameAlt(alt, time).catch((e) => { console.warn("[fbw] hi-res frame failed, using the page's", e); return null; });
    if (area(hi) > area(best)) best = hi;
  }
  if (!best) throw new Error("vídeo sem quadro");
  const blob = await new Promise((ok, no) => best.canvas.toBlob((b) => (b ? ok(b) : no(new Error("png falhou"))), "image/png"));
  return { blob, width: best.width, height: best.height, time };
}

export function frameDataUrl(blob) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
}

let frameMenu = null;
let frameMenuBtn = null;
let frameOutside = null;

export function closeFrameMenu() {
  if (frameOutside) {
    document.removeEventListener("pointerdown", frameOutside, true);
    window.removeEventListener("blur", closeFrameMenu);
    window.removeEventListener("scroll", closeFrameMenu, true);
    frameOutside = null;
  }
  if (frameMenuBtn) frameMenuBtn.classList.remove("sw-menu-open");
  if (frameMenu) frameMenu.remove();
  frameMenu = frameMenuBtn = null;
}

/**
 * The camera's menu, in the look of the BR/EN menu. `handlers`: { png, fontes?, copy }
 * run on a pick (synchronously, so the clipboard still sees the click); `label` heads
 * the menu and `frame` (the grab's promise) rewrites it with the final resolution.
 */
export function openFrameMenu(anchorBtn, handlers = {}) {
  if (!anchorBtn) return;
  ensureFrameStyle();
  closeFrameMenu();
  const pos = frameMenuPos(anchorBtn.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight });
  const menu = document.createElement("div");
  menu.className = "fbw-frame-menu";
  menu.setAttribute("role", "menu");
  menu.style.top = `${pos.top}px`;
  menu.style.left = `${pos.left}px`;
  if (handlers.label || handlers.frame) {
    const hd = document.createElement("div");
    hd.className = "hd";
    hd.textContent = handlers.label ? `Frame ${handlers.label}` : "Frame";
    menu.appendChild(hd);
    handlers.frame?.then((f) => { hd.innerHTML = `Frame ${FRAME_TAG(f.time, f.width, f.height)}`; }, () => {});
  }
  const items = [["png", "Baixar PNG"], ["fontes", "Mandar para Fontes (ugc-factory)"], ["copy", "Copiar imagem"]];
  for (const [key, text] of items) {
    if (typeof handlers[key] !== "function") continue;
    const item = document.createElement("button");
    item.type = "button";
    item.setAttribute("role", "menuitem");
    item.textContent = text;
    // The players toggle playback on the pointer sequence, not on click.
    item.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); });
    item.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeFrameMenu();
      handlers[key]();
    });
    menu.appendChild(item);
  }
  frameMenu = menu;
  frameMenuBtn = anchorBtn;
  anchorBtn.classList.add("sw-menu-open");
  document.documentElement.appendChild(menu);
  // Next tick: the click that opened the menu is still travelling.
  setTimeout(() => {
    if (frameMenu !== menu) return;
    frameOutside = (e) => {
      if (menu.contains(e.target) || anchorBtn.contains(e.target)) return;
      closeFrameMenu();
    };
    document.addEventListener("pointerdown", frameOutside, true);
    window.addEventListener("blur", closeFrameMenu, { once: true });
    window.addEventListener("scroll", closeFrameMenu, { once: true, capture: true });
  }, 0);
}

const FRAME_EVENTS = ["play", "pause", "seeked", "loadedmetadata"];
/**
 * Paused: the camera turns blue and its label shows "00:12,4 · 1080×1920" (the
 * rendition on screen). Playing: back to its name. Listeners go with the first
 * event after the rail dropped the button.
 */
export function watchFrameBtn(btn, video) {
  if (!btn || !video) return;
  ensureFrameStyle();
  const sync = (e) => {
    if (e && !btn.isConnected) {
      for (const t of FRAME_EVENTS) video.removeEventListener(t, sync);
      return;
    }
    const on = video.paused && video.videoWidth > 0;
    btn.classList.toggle("sw-frame-on", on);
    const lbl = btn.querySelector(":scope > .sw-rb-lbl");
    if (!lbl || btn.hasAttribute("data-flash")) return;
    if (on) lbl.innerHTML = FRAME_TAG(video.currentTime, video.videoWidth, video.videoHeight);
    else lbl.textContent = btn.dataset.label || "Baixar este frame";
  };
  for (const t of FRAME_EVENTS) video.addEventListener(t, sync);
  sync();
}

/**
 * The camera's click on every network: grab now, open the menu, run the pick.
 * `opts`: { platform, base (the network's download name), alt?, page? (Fontes,
 * private build), done(state) — the rail's own flash, "ok" or "err" }.
 */
export function frameClick(btn, video, opts = {}) {
  if (!btn || !video || btn.classList.contains("busy")) return;
  const done = opts.done || (() => btn.classList.remove("busy"));
  const job = grabVideoFrame(video, { alt: opts.alt });
  job.catch(() => {}); // the menu may be dismissed; a pick reports its own failure
  const send = async (msg) => {
    const res = await chrome.runtime.sendMessage(msg);
    if (!res || res.ok === false) throw new Error((res && (res.message || res.error)) || "falhou");
  };
  const run = (work) => () => {
    btn.classList.add("busy");
    job.then(work).then(() => done("ok"), (e) => { console.warn("[fbw] frame action failed", e); done("err"); });
  };
  const handlers = {
    label: frameLabel(video.currentTime || 0, video.videoWidth, video.videoHeight),
    frame: job,
    png: run(async (f) => send({ type: "FBW_FRAME_SAVE", platform: opts.platform, filename: frameFilename(opts.base, f.time), dataUrl: await frameDataUrl(f.blob) })),
    // write() runs inside the click; the PNG itself may still be on its way.
    copy: () => {
      btn.classList.add("busy");
      Promise.resolve()
        .then(() => navigator.clipboard.write([new ClipboardItem({ "image/png": job.then((f) => f.blob) })]))
        .then(() => done("ok"), (e) => { console.warn("[fbw] frame copy failed", e); done("err"); });
    },
  };
  // @private
  if (opts.page)
    handlers.fontes = run(async (f) => send({ type: "FBW_FONTES_SEND", dataUrl: await frameDataUrl(f.blob), origin: opts.platform, pageUrl: opts.page }));
  // @end-private
  openFrameMenu(btn, handlers);
}
