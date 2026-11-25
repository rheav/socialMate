// The site's own grid, sorted and filtered in place — plus the little bar on the
// page that drives it. Canonical source — INLINED into the Instagram bridge and
// the TikTok relay (see ./README.md), after ./harvest.js, ./feedQuery.js and ./gridSort.js.
//
// ONE query per platform lives in chrome.storage.local (sw_ig_query /
// sw_tt_query). The side panel's sort tool and this bar both read and write it,
// so changing the order in either place reorders the other: the panel list and
// the page grid never disagree.
//
// Everything platform-specific comes in through `opts`:
//   storage       { get(key) → Promise<obj>, set(obj), onChanged(fn(changes)) }
//   storageKey    "sw_ig_query" | "sw_tt_query"
//   fields        IG_QUERY_FIELDS | TT_QUERY_FIELDS
//   ctx()         → { weights } for derived fields (ER)
//   linkSelector  what a tile link looks like
//   keyOf(a)      → the post key a tile link points at
//   recordOf(key) → the captured record, or null
//   linkOk(a)     → false for links outside the grid (hovercards, rails…)
//   routeOk(path) → is this page a grid at all?
// Optional — the period filter ("últimos 7 dias"), Instagram only for now:
//   timeOf(key, rec)    → unix seconds the post went up, or null. Given = the bar
//                         gets the Período select and query.period is enforced.
//   chronological(path) → is this grid newest-first (a profile's posts/reels)? Lets
//                         the bar say the period has ended instead of "+ mais".
//   flowOf(cell)        → the grid's row container, packed into one CSS grid while
//                         tiles are hidden so no row is left with holes (see setFlow).
//   onHiddenChange()    → some tile was just hidden or shown (an attribute flip, which
//                         a childList observer never sees). Not called when nothing flipped.

import { emptyQuery, normalizeQuery, matchesQuery, compareByQuery, primarySort, withPrimarySort, querySignature, isSortableField } from "./feedQuery.js";
import { gridCellOf, stampOrigIndex, origIndexOf, reorderCells, setCellHidden } from "./gridSort.js";
import { DATE_RANGES, withinDateRange } from "./harvest.js";

const PS_BAR_ID = "sw-psort";
const PS_STYLE_ID = "sw-psort-style";
const PS_FLOW_ATTR = "data-sw-flow";
// A profile shows up to 3 pinned posts (any age) before its newest-first run.
const PS_PINNED_MAX = 3;
const PS_CSS = `
#${PS_BAR_ID}{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147482500;display:flex;
  align-items:center;gap:6px;padding:6px 8px 6px 10px;border-radius:999px;background:rgba(17,20,32,.92);
  border:1px solid rgba(150,185,255,.35);box-shadow:0 6px 24px rgba(0,0,0,.45);backdrop-filter:blur(8px);
  font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#fff}
#${PS_BAR_ID} .ps-lbl{opacity:.7;font-weight:600}
#${PS_BAR_ID} select{appearance:none;background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14);
  border-radius:999px;padding:6px 10px;font:inherit;cursor:pointer;max-width:170px}
#${PS_BAR_ID} select option{color:#111}
#${PS_BAR_ID} button{display:grid;place-items:center;height:26px;min-width:26px;padding:0 8px;border-radius:999px;cursor:pointer;
  background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14);font:inherit}
#${PS_BAR_ID} button:hover,#${PS_BAR_ID} select:hover{background:rgba(255,255,255,.16)}
#${PS_BAR_ID} .ps-flt{color:#facc15;border-color:rgba(250,204,21,.45)}
#${PS_BAR_ID}[data-min="1"] .ps-full{display:none}
#${PS_BAR_ID}:not([data-min="1"]) .ps-mini{display:none}
#${PS_BAR_ID} .ps-sep{width:1px;height:18px;background:rgba(255,255,255,.16);margin:0 2px}
#${PS_BAR_ID} .ps-on{background:rgba(110,150,255,.22);border-color:rgba(150,185,255,.7)}
#${PS_BAR_ID} .ps-count{opacity:.75;font-weight:500}
#${PS_BAR_ID} .ps-count.ps-end{opacity:1;color:#86efac;font-weight:600}
#${PS_BAR_ID} .ps-mini{display:flex;align-items:center}
#${PS_BAR_ID} .ps-badge{margin-left:4px;padding:2px 6px;border-radius:999px;background:rgba(110,150,255,.3);font-size:10px}
#${PS_BAR_ID} .ps-badge:empty{display:none}
#${PS_BAR_ID} button:disabled{opacity:.5;cursor:default}
/* Hidden tiles leave no holes: the rows stop being boxes and every cell flows into one
   grid. Only attributes and CSS change — the site's nodes never move. The virtualizer's
   spacer padding goes too, or the packed tiles would sit far above the viewport. */
[${PS_FLOW_ATTR}]{display:grid!important;grid-template-columns:repeat(var(--sw-cols,3),minmax(0,1fr));
  column-gap:var(--sw-cgap,0px);row-gap:var(--sw-rgap,0px);align-content:start;padding-top:0!important;padding-bottom:0!important}
/* A row holding a single tile IS that tile's cell (gridCellOf climbs to it): once
   hidden it must stay display:none, not turn into contents. */
[${PS_FLOW_ATTR}]>*:not([data-sw-hidden="1"]){display:contents!important}
`;

function ensurePsStyle() {
  if (document.getElementById(PS_STYLE_ID)) return;
  const st = document.createElement("style");
  st.id = PS_STYLE_ID;
  st.textContent = PS_CSS;
  (document.head || document.documentElement).appendChild(st);
}

// The site observes body childList (so does our own overlay code): rewriting an
// unchanged label would wake every observer, and the next pass would rewrite it again.
function psSetText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

/** "7d", "1a" — the period as the minimized bar's badge shows it; "" for all. */
function periodShort(value) {
  const r = DATE_RANGES.find((x) => x.value === value);
  if (!r || r.days == null) return "";
  return r.days % 365 === 0 ? `${r.days / 365}a` : `${r.days}d`;
}

export function makePageSorter(opts) {
  const { storage, storageKey, fields, linkSelector, keyOf, recordOf } = opts;
  const ctx = opts.ctx || (() => ({}));
  const linkOk = opts.linkOk || (() => true);
  const routeOk = opts.routeOk || (() => true);
  const routeKey = opts.routeKey || (() => location.pathname);
  const timeOf = opts.timeOf || null;
  const chronological = opts.chronological || (() => false);
  const flowOf = opts.flowOf || (() => null);
  let query = emptyQuery();
  let timer = null;
  let dead = false;
  let touched = false; // has this page's grid been moved or filtered by us?
  let minimized = false;
  let status = null; // { kept, total, ended } while something is hidden, for the bar
  let flowEl = null; // the row container currently packed by setFlow
  let jumpPending = false; // the user changed what is hidden: bring the grid's top into view
  // Every time a grid page opens (load, new tab, SPA hop to another profile or
  // search) the sort starts at the site's own order — a sort picked yesterday must
  // not greet today's page reordered. Filters are kept. A post modal (/p/…) is not
  // a grid route, so opening and closing one does not count as a new page.
  let loaded = false;
  let gridPath = null;

  function collect() {
    const byKey = new Map();
    for (const a of document.querySelectorAll(linkSelector)) {
      if (!linkOk(a)) continue;
      const key = keyOf(a);
      if (!key || byKey.has(key)) continue;
      byKey.set(key, gridCellOf(a, linkSelector, keyOf));
    }
    const entries = [...byKey.entries()].map(([key, cell]) => ({ key, cell }));
    entries.sort((x, y) =>
      x.cell === y.cell ? 0 : x.cell.compareDocumentPosition(y.cell) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    stampOrigIndex(entries.map((e) => e.cell));
    return entries;
  }

  /** One pass: filter (hide), then sort (reorder). Returns cells moved. */
  function applyNow() {
    timer = null;
    if (dead) return 0;
    const onRoute = routeOk(location.pathname);
    if (loaded && onRoute && routeKey() !== gridPath) {
      gridPath = routeKey();
      if (query.sorts.length) {
        query = { ...query, sorts: [] };
        storage.set({ [storageKey]: query });
        renderBarState();
      }
    }
    const entries = onRoute ? collect() : [];
    renderBar(onRoute && entries.length >= 2);
    if (!entries.length) return 0;
    const periodOn = !!timeOf && query.period !== "all";
    const hiding = periodOn || query.filters.length > 0;
    const active = query.sorts.length > 0 || hiding;
    if (!active && !touched) return 0;
    const c = ctx();
    setFlow(hiding ? flowOf(entries[0].cell) : null);
    // Verdicts in the site's own order, so a newest-first grid can tell where the period ends.
    const now = Math.floor(Date.now() / 1000);
    let kept = 0;
    let flipped = false;
    let sawInPeriod = false;
    let ended = false;
    [...entries]
      .sort((x, y) => origIndexOf(x.cell) - origIndexOf(y.cell))
      .forEach((e, i) => {
        const rec = recordOf(e.key);
        // The period needs no record: timeOf reads the date off the key itself.
        const inPeriod = !periodOn || withinDateRange(timeOf(e.key, rec), query.period, now);
        // A tile with no captured record passes the filters: "not known yet" is not "rejected".
        const hide = !inPeriod || !!(rec && query.filters.length && !matchesQuery(rec, query, fields, c));
        if ((e.cell.dataset.swHidden === "1") !== hide) flipped = true;
        setCellHidden(e.cell, hide);
        if (!hide) kept++;
        // An old post after a recent one, or past the pinned slots, closes the period.
        if (inPeriod) sawInPeriod = true;
        else if (sawInPeriod || i >= PS_PINNED_MAX) ended = true;
      });
    status = hiding ? { kept, total: entries.length, ended: periodOn && ended && chronological(location.pathname) } : null;
    let ordered;
    if (!query.sorts.length) {
      ordered = entries.map((e) => e.cell).sort((x, y) => origIndexOf(x) - origIndexOf(y));
    } else {
      const cmp = compareByQuery(query, fields, c);
      ordered = [...entries]
        .sort((x, y) => {
          const rx = recordOf(x.key);
          const ry = recordOf(y.key);
          if (rx && ry) return cmp(rx, ry) || origIndexOf(x.cell) - origIndexOf(y.cell);
          if (rx) return -1;
          if (ry) return 1;
          return origIndexOf(x.cell) - origIndexOf(y.cell);
        })
        .map((e) => e.cell);
    }
    const moved = reorderCells(entries.map((e) => e.cell), ordered);
    touched = active;
    renderBarState();
    if (flipped && opts.onHiddenChange) opts.onHiddenChange();
    if (jumpPending) {
      jumpPending = false;
      // Packing shrinks the page; a user scrolled deep into the grid would be left
      // looking at empty space below the tiles that are left.
      const top = flowEl ? flowEl.getBoundingClientRect().top : 0;
      if (top < 0) window.scrollBy(0, top - 100);
    }
    return moved;
  }

  /**
   * Pack `col` (or nothing) into one CSS grid while tiles are hidden. The column
   * count and gaps are read off the site's own rows first, so a packed grid with
   * nothing hidden looks exactly like the site's.
   *
   * Measured live on Instagram (2026-11-25): rows without a box make its
   * virtualizer mount every loaded row from then on (they all measure 0 px tall),
   * until the page is left. More DOM, never more requests: the site still pages
   * only on a scroll event.
   */
  function setFlow(col) {
    if (flowEl && flowEl !== col) flowEl.removeAttribute(PS_FLOW_ATTR);
    flowEl = col || null;
    if (!col || col.hasAttribute(PS_FLOW_ATTR)) return;
    const rows = [...col.children];
    if (!rows.length) return;
    const rect = (el) => el.getBoundingClientRect();
    const r0 = rows[0];
    const [c0, c1] = r0.children;
    const cgap = c0 && c1 ? rect(c1).left - rect(c0).right : 0;
    const rgap = rows[1] ? rect(rows[1]).top - rect(r0).bottom : 0;
    col.style.setProperty("--sw-cols", String(Math.max(1, ...rows.map((r) => r.children.length))));
    col.style.setProperty("--sw-cgap", `${Math.max(0, cgap)}px`);
    col.style.setProperty("--sw-rgap", `${Math.max(0, rgap)}px`);
    ensurePsStyle();
    col.setAttribute(PS_FLOW_ATTR, "");
  }

  /** Ask the site for its next page: its pager listens for scroll near the bottom. */
  function loadMore(btn) {
    btn.disabled = true; // one click, one page; no stacking requests on a double click
    setTimeout(() => { btn.disabled = false; }, 1500);
    const se = document.scrollingElement || document.documentElement;
    const y = se.scrollTop;
    se.scrollTop = se.scrollHeight;
    // Already at the bottom (a packed grid is often shorter than the window): no
    // scroll happens, so no scroll event would reach the pager.
    if (se.scrollTop === y) window.dispatchEvent(new Event("scroll"));
  }

  /** Did the user change WHAT is hidden (not just the order)? */
  function hidingChanged(prev, next) {
    return prev.period !== next.period || JSON.stringify(prev.filters) !== JSON.stringify(next.filters);
  }

  // A pending pass is NOT pushed back by later calls (the page mutates without
  // pause — a resetting debounce would never fire); only an immediate request
  // (ms = 0: the query changed) jumps the queue.
  function schedule(ms = 250) {
    if (dead) return;
    if (timer) {
      if (ms > 0) return;
      clearTimeout(timer);
    }
    timer = setTimeout(applyNow, ms);
  }

  function setQuery(q) {
    const prev = query;
    query = normalizeQuery(q, fields);
    if (hidingChanged(prev, query)) jumpPending = true;
    storage.set({ [storageKey]: query });
    renderBarState();
    schedule(0);
  }

  // ---- the bar ----
  function sortableKeys() {
    return Object.keys(fields).filter((k) => isSortableField(fields[k]));
  }
  function ensureBar() {
    let bar = document.getElementById(PS_BAR_ID);
    if (bar) return bar;
    ensurePsStyle();
    bar = document.createElement("div");
    bar.id = PS_BAR_ID;
    const opt = (v, l) => `<option value="${v}">${l}</option>`;
    const periodHtml = timeOf
      ? `<span class="ps-full ps-sep"></span>` +
        `<span class="ps-full ps-lbl">Período</span>` +
        `<select class="ps-full" data-ps="period" title="Esconder os posts mais antigos que isto">${DATE_RANGES.map((r) =>
          opt(r.value, r.value === "all" ? "Tudo" : r.label),
        ).join("")}</select>` +
        `<span class="ps-full ps-count" data-ps="count"></span>` +
        `<button type="button" class="ps-full" data-ps="more" title="Carregar mais posts">+ mais</button>`
      : "";
    bar.innerHTML =
      `<button type="button" class="ps-mini" data-ps="expand" title="Ordenar a grade">⇅${
        timeOf ? `<span class="ps-badge" data-ps="badge"></span>` : ""
      }</button>` +
      `<span class="ps-full ps-lbl">Ordenar</span>` +
      `<select class="ps-full" data-ps="key" title="Ordenar a grade por">${opt("default", "Padrão do site")}${sortableKeys()
        .map((k) => opt(k, fields[k].label))
        .join("")}</select>` +
      `<button type="button" class="ps-full" data-ps="dir"></button>` +
      `<button type="button" class="ps-full ps-flt" data-ps="flt" title="Filtros ativos — edite no painel"></button>` +
      periodHtml +
      `<button type="button" class="ps-full" data-ps="min" title="Recolher">–</button>`;
    for (const ev of ["pointerdown", "mousedown", "click", "keydown", "wheel"])
      bar.addEventListener(ev, (e) => e.stopPropagation());
    bar.querySelector('[data-ps="key"]').addEventListener("change", (e) => {
      setQuery(withPrimarySort(query, e.target.value, primarySort(query).dir));
    });
    bar.querySelector('[data-ps="dir"]').addEventListener("click", () => {
      const p = primarySort(query);
      if (p.key === "default") return;
      setQuery(withPrimarySort(query, p.key, p.dir === "desc" ? "asc" : "desc"));
    });
    bar.querySelector('[data-ps="flt"]').addEventListener("click", () => setQuery({ ...query, filters: [] }));
    if (timeOf) {
      bar.querySelector('[data-ps="period"]').addEventListener("change", (e) => setQuery({ ...query, period: e.target.value }));
      bar.querySelector('[data-ps="more"]').addEventListener("click", (e) => loadMore(e.currentTarget));
    }
    bar.querySelector('[data-ps="min"]').addEventListener("click", () => { minimized = true; renderBarState(); });
    bar.querySelector('[data-ps="expand"]').addEventListener("click", () => { minimized = false; renderBarState(); });
    (document.body || document.documentElement).appendChild(bar);
    return bar;
  }
  function renderBarState() {
    const bar = document.getElementById(PS_BAR_ID);
    if (!bar) return;
    const p = primarySort(query);
    bar.dataset.min = minimized ? "1" : "";
    const sel = bar.querySelector('[data-ps="key"]');
    if (sel.value !== p.key) sel.value = p.key;
    const dir = bar.querySelector('[data-ps="dir"]');
    psSetText(dir, p.dir === "desc" ? "↓" : "↑");
    dir.title = p.dir === "desc" ? "Maior → menor" : "Menor → maior";
    dir.style.display = minimized || p.key === "default" ? "none" : "";
    const flt = bar.querySelector('[data-ps="flt"]');
    const n = query.filters.length;
    psSetText(flt, n ? `${n} filtro${n > 1 ? "s" : ""} ✕` : "");
    flt.style.display = minimized || !n ? "none" : "";
    if (!timeOf) return;
    const per = bar.querySelector('[data-ps="period"]');
    if (per.value !== query.period) per.value = query.period;
    per.classList.toggle("ps-on", query.period !== "all");
    psSetText(bar.querySelector('[data-ps="badge"]'), periodShort(query.period));
    const count = bar.querySelector('[data-ps="count"]');
    const k = status ? status.kept : 0;
    psSetText(
      count,
      !status ? "" : status.ended ? `${k} post${k === 1 ? "" : "s"} · fim do período ✓` : `${k} de ${status.total}`,
    );
    count.classList.toggle("ps-end", !!(status && status.ended));
    count.title = status && status.ended ? "Grade mais nova primeiro: nada mais antigo entra no período" : "";
    count.style.display = minimized || !status ? "none" : "";
    // Nothing left to load once a newest-first grid has passed the period.
    bar.querySelector('[data-ps="more"]').style.display = minimized || !status || status.ended ? "none" : "";
  }
  function renderBar(show) {
    const bar = document.getElementById(PS_BAR_ID);
    if (!show || opts.barEnabled === false || (opts.barVisible && !opts.barVisible())) {
      if (bar) bar.remove();
      return;
    }
    ensureBar();
    renderBarState();
  }

  storage.get(storageKey).then((r) => {
    query = normalizeQuery(r && r[storageKey], fields);
    loaded = true;
    renderBarState();
    schedule(0);
  });
  storage.onChanged((changes) => {
    if (!changes[storageKey]) return;
    const next = normalizeQuery(changes[storageKey].newValue, fields);
    if (querySignature(next) === querySignature(query)) return;
    if (hidingChanged(query, next)) jumpPending = true;
    query = next;
    renderBarState();
    schedule(0);
  });

  return {
    schedule,
    applyNow,
    getQuery: () => query,
    destroy() {
      dead = true;
      if (timer) clearTimeout(timer);
      setFlow(null);
      document.getElementById(PS_BAR_ID)?.remove();
    },
  };
}

/** The chrome.storage.local adapter the content scripts hand to makePageSorter. */
export function chromeQueryStorage() {
  return {
    get: (k) => chrome.storage.local.get(k).catch(() => ({})),
    set: (obj) => { chrome.storage.local.set(obj).catch(() => {}); },
    onChanged: (fn) =>
      chrome.storage.onChanged.addListener((changes, area) => { if (area === "local") fn(changes); }),
  };
}
