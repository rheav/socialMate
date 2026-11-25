// The site's own grid, sorted and filtered in place — plus the little bar on the
// page that drives it. Canonical source — INLINED into the Instagram bridge, the
// TikTok relay and Facebook's reels script (see ./README.md), after ./counts.js,
// ./harvest.js, ./feedQuery.js and ./gridSort.js.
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
//   quickFilters        → field keys of PS_QUICK ("views", "comments", "likes") the bar's
//                         "Filtro" popover edits as minimums; each active one is a chip.

import { emptyQuery, normalizeQuery, matchesQuery, compareByQuery, primarySort, withPrimarySort, querySignature, isSortableField } from "./feedQuery.js";
import { gridCellOf, stampOrigIndex, origIndexOf, reorderCells, setCellHidden } from "./gridSort.js";
import { DATE_RANGES, withinDateRange } from "./harvest.js";
import { parseCount, fmtCount } from "./counts.js";

const PS_BAR_ID = "sw-psort";
const PS_STYLE_ID = "sw-psort-style";
const PS_FLOW_ATTR = "data-sw-flow";
// A profile shows up to 3 pinned posts (any age) before its newest-first run.
const PS_PINNED_MAX = 3;

// Lucide glyphs (stroke, 24 box), inlined: a content script cannot load an icon font.
const PS_ICON_PATHS = {
  sort: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  filter: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  more: '<path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
};
const psIcon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${PS_ICON_PATHS[name]}</svg>`;

// The minimums the bar's "Filtro" popover edits (a `gte` rule each in query.filters,
// the same rules the panel's QueryBuilder writes). Keys must exist in the field map.
const PS_QUICK = {
  views: { name: "Views", short: "views", icon: "eye", hint: "ex.: 10k", presets: [1e3, 1e4, 1e5, 1e6] },
  comments: { name: "Comentários", short: "coment.", icon: "msg", hint: "ex.: 100", presets: [10, 100, 500, 1e3] },
  likes: { name: "Curtidas", short: "curt.", icon: "heart", hint: "ex.: 1 mil", presets: [100, 1e3, 1e4, 1e5] },
};

// The look is the "Sala do Flow" of ~/Code/libs/nord-theme (frosted dock, 1px light
// threads, colour only as a dot or a ring, sky only for what is selected and the one
// primary button) with the metal of the Hub's report cards (shell.css .mt: the 162°
// sheen and the edge). Approved mockup: docs/research/ig-bar-nord-mockup.html. Every
// rule is under the bar's id: the host page's own button/input styles must not leak in.
const PS_B = `#${PS_BAR_ID}`;
const PS_CSS = `
${PS_B}{--ps-sky:#8ecae6;--ps-good:#b2dba4;--ps-amber:#f2cf94;--ps-ink:#232833;--ps-fg:#eceff4;--ps-soft:#c3cbda;
  --ps-muted:#aeb9cd;--ps-chip:#d9e0ee;--ps-ease:cubic-bezier(.22,1,.36,1);
  --ps-sheen:linear-gradient(162deg,rgb(255 255 255/.055),transparent 28%,transparent 74%,rgb(255 255 255/.028));
  position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147482500;display:flex;align-items:center;
  gap:4px;height:46px;padding:0 7px 0 8px;border-radius:999px;white-space:nowrap;color:var(--ps-fg);
  background:var(--ps-sheen),color-mix(in oklab,#222936 88%,transparent);
  -webkit-backdrop-filter:blur(22px) saturate(1.7);backdrop-filter:blur(22px) saturate(1.7);
  box-shadow:inset 0 0 0 1px rgb(255 255 255/.12),inset 0 1px 0 rgb(255 255 255/.11),inset 0 -1px 0 rgb(0 0 0/.32),
    0 16px 34px -22px rgb(0 0 0/.65),0 20px 50px rgb(0 0 0/.35);
  font:500 12.5px/1 "Geist",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
${PS_B},${PS_B} *{box-sizing:border-box;margin:0;letter-spacing:normal;text-transform:none}
${PS_B} [hidden]{display:none!important}
${PS_B} svg{width:14px;height:14px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${PS_B} button,${PS_B} select,${PS_B} input{font:inherit;color:inherit;line-height:1}
${PS_B} button{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;padding:0;background:none;cursor:pointer;
  transition:background-color .15s var(--ps-ease),box-shadow .15s var(--ps-ease),color .15s var(--ps-ease)}
${PS_B} button:disabled{opacity:.45;cursor:default}
${PS_B} .ps-g{display:inline-flex;align-items:center;gap:7px;padding:0 4px 0 6px}
${PS_B} .ps-g>svg{color:var(--ps-muted)}
${PS_B} .ps-sep{width:1px;height:20px;margin:0 4px;background:rgb(255 255 255/.09);flex:none}
${PS_B} select{appearance:none;-webkit-appearance:none;height:30px;max-width:190px;padding:0 28px 0 11px;border:0;border-radius:999px;
  cursor:pointer;font-weight:500;background:rgb(255 255 255/.07) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23aeb9cd' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 9px center/12px;
  box-shadow:inset 0 0 0 1px rgb(255 255 255/.08);transition:background-color .15s var(--ps-ease),box-shadow .15s var(--ps-ease)}
${PS_B} select:hover{background-color:rgb(255 255 255/.12)}
${PS_B} select:focus-visible{outline:none;box-shadow:inset 0 0 0 1px rgb(142 202 230/.7),0 0 0 3px rgb(142 202 230/.12)}
${PS_B} select option{color:#111;background:#fff}
${PS_B} select.ps-on{background-color:color-mix(in oklab,var(--ps-sky) 14%,transparent);color:#d4ecf7;
  box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--ps-sky) 55%,transparent)}
${PS_B} .ps-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 4px 0 10px;border-radius:999px;
  background:rgb(255 255 255/.07);color:var(--ps-chip);font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums}
${PS_B} .ps-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--ps-c,var(--ps-amber));box-shadow:0 0 9px -1px var(--ps-c,var(--ps-amber))}
${PS_B} .ps-x{width:20px;height:20px;border-radius:50%;color:var(--ps-muted)}
${PS_B} .ps-x svg{width:11px;height:11px}
${PS_B} .ps-x:hover{background:rgb(255 255 255/.12);color:var(--ps-fg)}
${PS_B} .ps-ghost{height:30px;padding:0 10px 0 8px;border-radius:999px;color:var(--ps-muted)}
${PS_B} .ps-ghost:hover,${PS_B} .ps-ghost.ps-open{background:rgb(255 255 255/.07);color:var(--ps-fg)}
${PS_B} .ps-count{display:inline-flex;align-items:center;gap:5px;padding:0 6px;color:var(--ps-muted);font-variant-numeric:tabular-nums}
${PS_B} .ps-count b{color:var(--ps-fg);font-weight:600}
${PS_B} .ps-count.ps-end,${PS_B} .ps-count.ps-end b{color:var(--ps-good)}
${PS_B} .ps-round{height:30px;padding:0 12px 0 10px;border-radius:999px;background:rgb(255 255 255/.08)}
${PS_B} .ps-round:hover{background:rgb(255 255 255/.14)}
${PS_B} .ps-icon{width:30px;height:30px;border-radius:50%;background:rgb(255 255 255/.07);color:var(--ps-soft);font-size:14px}
${PS_B} .ps-icon:hover{background:rgb(255 255 255/.14);color:var(--ps-fg)}
${PS_B}[data-min="1"]{padding:0 8px 0 7px;gap:6px}
${PS_B}[data-min="1"] .ps-full{display:none!important}
${PS_B}:not([data-min="1"]) .ps-mini{display:none!important}
${PS_B} .ps-mini.ps-chip{height:24px;padding:0 9px 0 8px;font-size:11px}
${PS_B} .ps-pop{position:absolute;bottom:calc(100% + 12px);right:8px;width:384px;padding:14px 14px 12px;border-radius:16px;
  white-space:normal;cursor:default;transform-origin:80% 100%;animation:ps-pop-in .18s var(--ps-ease);
  background:var(--ps-sheen),color-mix(in oklab,#262d3b 95%,transparent);
  -webkit-backdrop-filter:blur(28px) saturate(1.7);backdrop-filter:blur(28px) saturate(1.7);
  box-shadow:inset 0 0 0 1px rgb(255 255 255/.14),inset 0 1px 0 rgb(255 255 255/.12),0 30px 70px -30px #000}
@keyframes ps-pop-in{from{opacity:0;transform:scale(.96)}}
${PS_B} .ps-pop-label{display:block;margin:2px 2px 12px;color:var(--ps-muted);font-size:11px;font-weight:600;letter-spacing:.05em;text-transform:uppercase}
${PS_B} .ps-row{display:grid;grid-template-columns:118px 1fr;align-items:center;gap:8px 10px;padding:10px 2px}
${PS_B} .ps-row+.ps-row{box-shadow:inset 0 1px 0 rgb(255 255 255/.06)}
${PS_B} .ps-name{display:inline-flex;align-items:center;gap:8px;font-weight:600}
${PS_B} .ps-name svg{color:var(--ps-muted)}
${PS_B} .ps-field{display:flex;align-items:center;gap:7px;height:32px;padding:0 10px;border-radius:10px;background:rgb(255 255 255/.025);
  box-shadow:inset 0 0 0 1px rgb(217 224 238/.17);transition:box-shadow .15s var(--ps-ease)}
${PS_B} .ps-field:hover{box-shadow:inset 0 0 0 1px rgb(217 224 238/.26)}
${PS_B} .ps-field:focus-within{box-shadow:inset 0 0 0 1px rgb(142 202 230/.7),0 0 0 3px rgb(142 202 230/.12)}
${PS_B} .ps-field span{color:var(--ps-muted);font-size:12px}
${PS_B} .ps-field input{flex:1;min-width:0;height:30px;border:0;outline:0;padding:0;background:transparent;font-weight:600;font-variant-numeric:tabular-nums}
${PS_B} .ps-field input::placeholder{color:rgb(174 185 205/.55);font-weight:500}
${PS_B} .ps-presets{grid-column:2;display:flex;gap:5px}
${PS_B} .ps-presets button{height:24px;padding:0 9px;border-radius:999px;background:rgb(255 255 255/.07);color:var(--ps-chip);font-size:11.5px;
  font-weight:600;font-variant-numeric:tabular-nums}
${PS_B} .ps-presets button:hover{background:rgb(255 255 255/.12)}
${PS_B} .ps-presets button[aria-pressed="true"]{background:color-mix(in oklab,var(--ps-sky) 14%,transparent);color:var(--ps-sky);
  box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--ps-sky) 55%,transparent)}
${PS_B} .ps-hint{margin:8px 2px 12px;color:var(--ps-muted);font-size:11.5px;line-height:1.45}
${PS_B} .ps-foot{display:flex;align-items:center;justify-content:space-between;padding-top:10px;box-shadow:inset 0 1px 0 rgb(255 255 255/.06)}
${PS_B} .ps-quiet{height:30px;padding:0 10px;border-radius:999px;color:var(--ps-muted)}
${PS_B} .ps-quiet:hover{background:rgb(255 255 255/.07);color:var(--ps-fg)}
${PS_B} .ps-primary{height:32px;padding:0 16px;border-radius:999px;background:var(--ps-sky);color:var(--ps-ink);font-weight:600}
${PS_B} .ps-primary:hover{box-shadow:0 0 24px -4px var(--ps-sky)}
@media (prefers-reduced-motion:reduce){${PS_B} .ps-pop{animation:none}${PS_B} button,${PS_B} select,${PS_B} .ps-field{transition:none}}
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
function psShow(el, show) {
  if (el && el.hidden === show) el.hidden = !show;
}

/** "3 dias", "1 ano" — the period as the minimized bar's chip says it; "" for all. */
function periodShort(value) {
  const r = DATE_RANGES.find((x) => x.value === value);
  if (!r || r.days == null) return "";
  if (r.days % 365 !== 0) return `${r.days} dias`;
  const y = r.days / 365;
  return `${y} ano${y > 1 ? "s" : ""}`;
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
  const quick = (opts.quickFilters || []).filter((k) => PS_QUICK[k] && fields[k]);
  let query = emptyQuery();
  let timer = null;
  let dead = false;
  let touched = false; // has this page's grid been moved or filtered by us?
  let minimized = false;
  let status = null; // { kept, total, ended } while something is hidden, for the bar
  let flowEl = null; // the row container currently packed by setFlow
  let jumpPending = false; // the user changed what is hidden: bring the grid's top into view
  let popOpen = false; // the "Filtro" popover
  const typing = {}; // field -> pending debounce of a typed minimum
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

  // ---- quick minimums (the "Filtro" popover) ----
  const isQuick = (f) => quick.includes(f.field) && f.op === "gte" && f.value != null && f.value !== "";
  const quickValue = (field) => {
    const f = query.filters.find((x) => x.field === field && isQuick(x));
    return f ? Number(f.value) : null;
  };
  function setQuick(field, value) {
    const rest = query.filters.filter((f) => !(f.field === field && f.op === "gte"));
    setQuery({ ...query, filters: value == null ? rest : [...rest, { field, op: "gte", value, valueTo: null }] });
  }
  function onOutside() { setPop(false); }
  function onPopKey(e) { if (e.key === "Escape") setPop(false); }
  function setPop(open) {
    if (popOpen === open) return;
    popOpen = open;
    // The listener exists only while the popover is open: nothing stays behind.
    if (open) document.addEventListener("pointerdown", onOutside);
    else document.removeEventListener("pointerdown", onOutside);
    renderBarState();
  }

  // ---- the bar ----
  function sortableKeys() {
    return Object.keys(fields).filter((k) => isSortableField(fields[k]));
  }
  function popHtml() {
    const rows = quick.map((k) => {
      const q = PS_QUICK[k];
      return `<div class="ps-row" data-q="${k}"><span class="ps-name">${psIcon(q.icon)}${q.name}</span>` +
        `<label class="ps-field"><span>≥</span><input data-q-in="${k}" placeholder="${q.hint}" inputmode="decimal" aria-label="${q.name}: mínimo"></label>` +
        `<span class="ps-presets">${q.presets.map((v) => `<button type="button" data-q-set="${k}" data-v="${v}">${fmtCount(v)}</button>`).join("")}</span></div>`;
    });
    return `<div class="ps-pop" data-ps="pop" role="dialog" aria-label="Filtro de mínimos" hidden>` +
      `<span class="ps-pop-label">Mostrar só posts com, no mínimo</span>${rows.join("")}` +
      `<p class="ps-hint">Aceita “10k”, “10 mil”, “1,5M”. Vale tudo junto.${quick.includes("views") ? " Fotos e carrosséis não têm views: um mínimo de views esconde eles." : ""}</p>` +
      `<div class="ps-foot"><button type="button" class="ps-quiet" data-ps="q-clear">Limpar</button>` +
      `<button type="button" class="ps-primary" data-ps="q-done">Pronto</button></div></div>`;
  }
  function ensureBar() {
    let bar = document.getElementById(PS_BAR_ID);
    if (bar) return bar;
    ensurePsStyle();
    bar = document.createElement("div");
    bar.id = PS_BAR_ID;
    const opt = (v, l) => `<option value="${v}">${l}</option>`;
    bar.innerHTML =
      // minimized: the sort glyph and what is narrowing the grid
      `<button type="button" class="ps-icon ps-mini" data-ps="expand" title="Ordenar e filtrar a grade">${psIcon("sort")}</button>` +
      (timeOf ? `<span class="ps-chip ps-mini" data-ps="mper" style="--ps-c:var(--ps-sky)"><i class="ps-dot"></i><span></span></span>` : "") +
      `<span class="ps-chip ps-mini" data-ps="mflt"><i class="ps-dot"></i><span></span></span>` +
      // full
      `<span class="ps-g ps-full">${psIcon("sort")}<select data-ps="key" title="Ordenar a grade por">${opt("default", "Padrão do site")}${sortableKeys()
        .map((k) => opt(k, fields[k].label))
        .join("")}</select></span>` +
      `<button type="button" class="ps-icon ps-full" data-ps="dir"></button>` +
      (timeOf
        ? `<span class="ps-sep ps-full"></span><span class="ps-g ps-full">${psIcon("cal")}` +
          `<select data-ps="period" title="Esconder os posts mais antigos que isto">${DATE_RANGES.map((r) => opt(r.value, r.label)).join("")}</select></span>`
        : "") +
      `<span class="ps-sep ps-full" data-ps="sep-f"></span>` +
      `<span class="ps-full" data-ps="chips" style="display:contents"></span>` +
      `<span class="ps-chip ps-full" data-ps="flt" title="Filtros do painel"><i class="ps-dot"></i><span data-ps="flt-n"></span>` +
      `<button type="button" class="ps-x" data-ps="flt-x" title="Tirar estes filtros">${psIcon("x")}</button></span>` +
      (quick.length
        ? `<button type="button" class="ps-ghost ps-full" data-ps="add" title="Mostrar só posts com um mínimo de ${quick.map((k) => PS_QUICK[k].short).join(", ")}">${psIcon("filter")}Filtro</button>`
        : "") +
      (timeOf
        ? `<span class="ps-sep ps-full" data-ps="sep-c"></span>` +
          `<span class="ps-count ps-full" data-ps="count"><span data-ps="ok" hidden>${psIcon("check")}</span><b data-ps="kept"></b><span data-ps="rest"></span></span>` +
          `<button type="button" class="ps-round ps-full" data-ps="more" title="Pedir mais uma página ao site">${psIcon("more")}Carregar mais</button>`
        : "") +
      `<button type="button" class="ps-icon ps-full" data-ps="min" title="Recolher">${psIcon("minus")}</button>` +
      (quick.length ? popHtml() : "");
    for (const ev of ["pointerdown", "mousedown", "click", "keydown", "wheel"])
      bar.addEventListener(ev, (e) => e.stopPropagation());
    const $ = (ps) => bar.querySelector(`[data-ps="${ps}"]`);
    $("key").addEventListener("change", (e) => {
      setQuery(withPrimarySort(query, e.target.value, primarySort(query).dir));
    });
    $("dir").addEventListener("click", () => {
      const p = primarySort(query);
      if (p.key === "default") return;
      setQuery(withPrimarySort(query, p.key, p.dir === "desc" ? "asc" : "desc"));
    });
    // The generic chip stands for the filters the bar does not edit (the panel's).
    $("flt-x").addEventListener("click", () => setQuery({ ...query, filters: query.filters.filter(isQuick) }));
    // One listener for every quick chip's ✕ (they are rebuilt when the set changes).
    $("chips").addEventListener("click", (e) => {
      const x = e.target.closest("[data-q-rm]");
      if (x) setQuick(x.dataset.qRm, null);
    });
    if (timeOf) {
      $("period").addEventListener("change", (e) => setQuery({ ...query, period: e.target.value }));
      $("more").addEventListener("click", (e) => loadMore(e.currentTarget));
    }
    if (quick.length) {
      $("add").addEventListener("click", () => setPop(!popOpen));
      $("q-done").addEventListener("click", () => setPop(false));
      $("q-clear").addEventListener("click", () => setQuery({ ...query, filters: query.filters.filter((f) => !isQuick(f)) }));
      const pop = $("pop");
      pop.addEventListener("keydown", onPopKey);
      pop.addEventListener("click", (e) => {
        const b = e.target.closest("[data-q-set]");
        if (!b) return;
        const k = b.dataset.qSet;
        const v = Number(b.dataset.v);
        setQuick(k, quickValue(k) === v ? null : v);
      });
      // Typing waits for a pause: every write reaches storage, the panel and other tabs.
      pop.addEventListener("input", (e) => {
        const k = e.target.dataset && e.target.dataset.qIn;
        if (!k) return;
        clearTimeout(typing[k]);
        typing[k] = setTimeout(() => {
          delete typing[k];
          const text = e.target.value.trim();
          const v = text ? parseCount(text) : null;
          if (text && v == null) return; // not a number yet: leave the rule as it was
          if (v !== quickValue(k)) setQuick(k, v);
        }, 350);
      });
    }
    $("min").addEventListener("click", () => { minimized = true; setPop(false); renderBarState(); });
    $("expand").addEventListener("click", () => { minimized = false; renderBarState(); });
    (document.body || document.documentElement).appendChild(bar);
    return bar;
  }
  function renderBarState() {
    const bar = document.getElementById(PS_BAR_ID);
    if (!bar) return;
    const $ = (ps) => bar.querySelector(`[data-ps="${ps}"]`);
    const p = primarySort(query);
    if (bar.dataset.min !== (minimized ? "1" : "")) bar.dataset.min = minimized ? "1" : "";
    const sel = $("key");
    if (sel.value !== p.key) sel.value = p.key;
    const dir = $("dir");
    psSetText(dir, p.dir === "desc" ? "↓" : "↑");
    dir.title = p.dir === "desc" ? "Maior → menor" : "Menor → maior";
    psShow(dir, p.key !== "default");
    // Filters: one chip per quick minimum, one chip for the rest (made in the panel).
    const quickOn = query.filters.filter(isQuick);
    const others = query.filters.length - quickOn.length;
    const chips = $("chips");
    const sig = JSON.stringify(quickOn.map((f) => [f.field, f.value]));
    if (chips.dataset.sig !== sig) {
      chips.dataset.sig = sig;
      chips.innerHTML = quickOn.map((f) => {
        const q = PS_QUICK[f.field];
        const v = fmtCount(Number(f.value));
        return `<span class="ps-chip" title="Só posts com pelo menos ${v} ${q.short}"><i class="ps-dot"></i>≥ ${v} ${q.short}` +
          `<button type="button" class="ps-x" data-q-rm="${f.field}" title="Tirar este filtro">${psIcon("x")}</button></span>`;
      }).join("");
    }
    psSetText($("flt-n"), `${others} filtro${others > 1 ? "s" : ""}`);
    psShow($("flt"), others > 0);
    psShow($("sep-f"), quick.length > 0 || query.filters.length > 0);
    const add = $("add");
    if (add) add.classList.toggle("ps-open", popOpen);
    const nf = query.filters.length;
    psSetText($("mflt").lastElementChild, `${nf} filtro${nf > 1 ? "s" : ""}`);
    psShow($("mflt"), nf > 0);
    const pop = $("pop");
    if (pop) {
      psShow(pop, popOpen && !minimized);
      for (const k of quick) {
        const v = quickValue(k);
        const input = pop.querySelector(`[data-q-in="${k}"]`);
        // Never under the cursor: the field the user is typing in keeps its text.
        if (input && document.activeElement !== input && !typing[k]) {
          const text = v == null ? "" : fmtCount(v);
          if (input.value !== text) input.value = text;
        }
        for (const b of pop.querySelectorAll(`[data-q-set="${k}"]`)) {
          const on = String(v === Number(b.dataset.v));
          if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
        }
      }
    }
    if (!timeOf) return;
    const per = $("period");
    if (per.value !== query.period) per.value = query.period;
    per.classList.toggle("ps-on", query.period !== "all");
    psSetText($("mper").lastElementChild, periodShort(query.period));
    psShow($("mper"), query.period !== "all");
    const count = $("count");
    const k = status ? status.kept : 0;
    psSetText($("kept"), status ? String(k) : "");
    psSetText($("rest"), !status ? "" : status.ended ? ` post${k === 1 ? "" : "s"} · fim do período` : ` de ${status.total}`);
    psShow($("ok"), !!(status && status.ended));
    count.classList.toggle("ps-end", !!(status && status.ended));
    count.title = status && status.ended ? "Grade mais nova primeiro: nada mais antigo entra no período" : "";
    psShow(count, !!status);
    psShow($("sep-c"), !!status);
    // Nothing left to load once a newest-first grid has passed the period.
    psShow($("more"), !!status && !status.ended);
  }
  function renderBar(show) {
    const bar = document.getElementById(PS_BAR_ID);
    if (!show || opts.barEnabled === false || (opts.barVisible && !opts.barVisible())) {
      setPop(false);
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
      for (const k in typing) clearTimeout(typing[k]);
      setPop(false);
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
