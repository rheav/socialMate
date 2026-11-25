// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makePageSorter } from "./pageSorter.js";

const FIELDS = {
  views: { label: "Visualizações", kind: "number", get: (r) => r.views },
  likes: { label: "Curtidas", kind: "number", get: (r) => r.likes },
  date: { label: "Data", kind: "date", get: (r) => r.date },
};

function fakeStorage(initial = {}) {
  const data = { ...initial };
  const listeners = [];
  return {
    data,
    get: async (k) => ({ [k]: data[k] }),
    set: (obj) => {
      const changes = {};
      for (const k in obj) { changes[k] = { newValue: obj[k] }; data[k] = obj[k]; }
      listeners.forEach((fn) => fn(changes));
    },
    onChanged: (fn) => listeners.push(fn),
    fire(k, v) { data[k] = v; listeners.forEach((fn) => fn({ [k]: { newValue: v } })); },
  };
}

const RECS = { a: { views: 10, likes: 1 }, b: { views: 30, likes: 3 }, c: { views: 20, likes: 9 } };
const keyOf = (a) => (a.getAttribute("href").match(/\/p\/(\w+)/) || [])[1] || null;
const order = () => [...document.querySelectorAll(".cell a")].map(keyOf);
const flush = () => new Promise((r) => setTimeout(r, 0));

const live = [];
function mount(storage, recs = RECS, extra = {}) {
  document.body.innerHTML = `<main><div class="row">${["a", "b", "c", "x"]
    .map((k) => `<div class="cell"><a href="/p/${k}/"><img></a></div>`)
    .join("")}</div></main>`;
  return track(makePageSorter({
    storage,
    storageKey: "q",
    fields: FIELDS,
    linkSelector: 'a[href*="/p/"]',
    keyOf,
    recordOf: (k) => recs[k] || null,
    ...extra,
  }));
}
// A sorter outlives its test otherwise, and its pending pass redraws ITS bar into
// the next test's document.
function track(ps) { live.push(ps); return ps; }

describe("makePageSorter", () => {
  it('resets sort when a platform surface changes only its query string', async () => {
    let surface = 'profile:123';
    const st = fakeStorage({});
    const ps = mount(st, RECS, { routeKey: () => surface });
    await flush(); ps.applyNow();
    st.fire('q', { sorts: [{key:'views',dir:'desc'}] }); ps.applyNow();
    expect(order()).toEqual(['b','c','a','x']);
    surface = 'profile:456'; ps.applyNow();
    expect(ps.getQuery().sorts).toEqual([]);
    expect(order()).toEqual(['a','b','c','x']);
  });
  beforeEach(() => { document.body.innerHTML = ""; });
  afterEach(() => { while (live.length) live.pop().destroy(); });

  it("reorders the grid by the query, tiles without a record last", async () => {
    const st = fakeStorage({});
    const ps = mount(st);
    await flush();
    ps.applyNow();
    st.fire("q", { sorts: [{ key: "views", dir: "desc" }] });
    ps.applyNow();
    expect(order()).toEqual(["b", "c", "a", "x"]);
  });

  it("follows a change made elsewhere (the side panel)", async () => {
    const st = fakeStorage({});
    const ps = mount(st);
    await flush();
    ps.applyNow();
    st.fire("q", { sorts: [{ key: "views", dir: "desc" }] });
    ps.applyNow();
    st.fire("q", { sorts: [{ key: "likes", dir: "desc" }] });
    ps.applyNow();
    expect(order()).toEqual(["c", "b", "a", "x"]);
  });

  it("puts the site's own order back when the query is cleared", async () => {
    const st = fakeStorage({});
    const ps = mount(st);
    await flush();
    ps.applyNow();
    st.fire("q", { sorts: [{ key: "views", dir: "asc" }] });
    ps.applyNow();
    expect(order()).toEqual(["a", "c", "b", "x"]);
    st.fire("q", { sorts: [] });
    ps.applyNow();
    expect(order()).toEqual(["a", "b", "c", "x"]);
  });

  it("hides what a filter rejects and keeps unknown tiles visible", async () => {
    const st = fakeStorage({ q: { filters: [{ field: "views", op: "gte", value: 20 }] } });
    const ps = mount(st);
    await flush();
    ps.applyNow();
    const hidden = [...document.querySelectorAll(".cell")].filter((c) => c.style.display === "none").map((c) => keyOf(c.querySelector("a")));
    expect(hidden).toEqual(["a"]);
  });

  it("the bar's select writes the query back to storage", async () => {
    const st = fakeStorage({});
    const ps = mount(st);
    await flush();
    ps.applyNow();
    const sel = document.querySelector('#sw-psort [data-ps="key"]');
    sel.value = "likes";
    sel.dispatchEvent(new Event("change"));
    expect(st.data.q.sorts).toEqual([{ key: "likes", dir: "desc" }]);
    ps.applyNow();
    expect(order()).toEqual(["c", "b", "a", "x"]);
  });

  it("shows no bar off a grid route", async () => {
    const st = fakeStorage({});
    document.body.innerHTML = "";
    const ps = track(makePageSorter({ storage: st, storageKey: "q", fields: FIELDS, linkSelector: "a", keyOf, recordOf: () => null, routeOk: () => false }));
    await flush();
    ps.applyNow();
    expect(document.getElementById("sw-psort")).toBe(null);
  });

  it("opens every grid page in the site's own order, even if a sort was stored", async () => {
    const st = fakeStorage({ q: { sorts: [{ key: "views", dir: "desc" }], filters: [{ field: "views", op: "gte", value: 1 }] } });
    const ps = mount(st);
    await flush();
    ps.applyNow();
    expect(order()).toEqual(["a", "b", "c", "x"]);
    expect(st.data.q.sorts).toEqual([]);
    expect(st.data.q.filters).toHaveLength(1); // filters survive
  });

  it("hopping to another grid page starts over at the site's order", async () => {
    const st = fakeStorage({});
    const ps = mount(st);
    await flush();
    ps.applyNow();
    st.fire("q", { sorts: [{ key: "views", dir: "desc" }] });
    ps.applyNow();
    expect(order()).toEqual(["b", "c", "a", "x"]);
    history.pushState({}, "", "/another-profile/");
    ps.applyNow();
    expect(st.data.q.sorts).toEqual([]);
    expect(order()).toEqual(["a", "b", "c", "x"]);
    history.pushState({}, "", "/");
  });
});

// Two tiles per row inside a virtualizer-like column, the shape Instagram draws.
// `ages` maps a post key to its age in days (null = date unknown).
function mountGrid(storage, ages, extra = {}) {
  const keys = Object.keys(ages);
  const rows = [];
  for (let i = 0; i < keys.length; i += 2) rows.push(keys.slice(i, i + 2));
  document.body.innerHTML = `<main><div class="col" style="display: flex; flex-direction: column; padding-top: 0px;">${rows
    .map((r) => `<div class="row">${r.map((k) => `<div class="cell"><a href="/p/${k}/"><img></a></div>`).join("")}</div>`)
    .join("")}</div></main>`;
  const now = Math.floor(Date.now() / 1000);
  return track(makePageSorter({
    storage,
    storageKey: "q",
    fields: FIELDS,
    linkSelector: 'a[href*="/p/"]',
    keyOf,
    recordOf: () => null,
    timeOf: (k) => (ages[k] == null ? null : now - ages[k] * 86400),
    flowOf: (cell) => cell.parentElement.parentElement,
    ...extra,
  }));
}
// A lone tile's row is its cell, so ask each link whether anything around it is hidden.
const hiddenKeys = () => [...document.querySelectorAll(".col a")].filter((a) => a.closest('[data-sw-hidden="1"]')).map(keyOf);
const bar = (ps) => document.querySelector(`#sw-psort [data-ps="${ps}"]`);

describe("makePageSorter — period", () => {
  beforeEach(() => { document.body.innerHTML = ""; });
  afterEach(() => { while (live.length) live.pop().destroy(); });

  it("hides posts older than the period from the date alone, keeping undated ones", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    const ps = mountGrid(st, { n1: 1, n2: 3, o1: 10, u: null });
    await flush();
    ps.applyNow();
    expect(hiddenKeys()).toEqual(["o1"]);
  });

  it("packs the rows while hiding and gives the site's layout back when cleared", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    const ps = mountGrid(st, { n1: 1, o1: 10, n2: 2, o2: 20 });
    await flush();
    ps.applyNow();
    const col = document.querySelector(".col");
    expect(col.hasAttribute("data-sw-flow")).toBe(true);
    expect(col.style.getPropertyValue("--sw-cols")).toBe("2");
    st.fire("q", { period: "all" });
    ps.applyNow();
    expect(col.hasAttribute("data-sw-flow")).toBe(false);
    expect(hiddenKeys()).toEqual([]);
  });

  it("says the period is over on a newest-first grid, past the pinned slots", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    // p1: an old pinned post on top; then newest first.
    const ps = mountGrid(st, { p1: 300, n1: 1, n2: 2, o1: 9, o2: 12 }, { chronological: () => true });
    await flush();
    ps.applyNow();
    expect(hiddenKeys()).toEqual(["p1", "o1", "o2"]);
    expect(bar("count").textContent).toBe("2 posts · fim do período");
    expect(bar("ok").hidden).toBe(false);
    expect(bar("more").hidden).toBe(true);
  });

  it("counts what is left and offers more on a mixed grid", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    const ps = mountGrid(st, { o1: 30, n1: 1, o2: 9, n2: 2 });
    await flush();
    ps.applyNow();
    expect(bar("count").textContent).toBe("2 de 4");
    expect(bar("more").hidden).toBe(false);
    expect(bar("mper").textContent).toBe("7 dias");
  });

  it("the bar's period select writes the query back to storage", async () => {
    const st = fakeStorage({});
    const ps = mountGrid(st, { n1: 1, o1: 40 });
    await flush();
    ps.applyNow();
    const sel = bar("period");
    sel.value = "30d";
    sel.dispatchEvent(new Event("change"));
    expect(st.data.q.period).toBe("30d");
    ps.applyNow();
    expect(hiddenKeys()).toEqual(["o1"]);
  });

  it("a repeated pass writes nothing to the DOM (no observer feedback loop)", async () => {
    const st = fakeStorage({ q: { period: "7d", filters: [{ field: "views", op: "gte", value: 1 }] } });
    const ps = mountGrid(st, { n1: 1, o1: 40, n2: 2 });
    await flush();
    ps.applyNow();
    const mo = new MutationObserver(() => {});
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    ps.applyNow();
    ps.applyNow();
    expect(mo.takeRecords()).toHaveLength(0);
    mo.disconnect();
  });

  it("tells the page when tiles were hidden or shown, and only then", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    let calls = 0;
    const ps = mountGrid(st, { n1: 1, o1: 40 }, { onHiddenChange: () => calls++ });
    await flush();
    ps.applyNow();
    expect(calls).toBe(1); // o1 hidden
    ps.applyNow();
    expect(calls).toBe(1); // nothing flipped
    st.fire("q", { period: "all" });
    ps.applyNow();
    expect(calls).toBe(2); // o1 shown again
  });

  it("without timeOf (TikTok, Facebook) there is no period control and the period is ignored", async () => {
    const st = fakeStorage({ q: { period: "7d" } });
    const ps = mount(st);
    await flush();
    ps.applyNow();
    expect(document.getElementById("sw-psort")).not.toBe(null);
    expect(bar("period")).toBe(null);
    expect(bar("add")).toBe(null);
    expect(bar("pop")).toBe(null);
    expect(document.querySelectorAll('[data-sw-hidden="1"]')).toHaveLength(0);
  });

  it("without quickFilters the one filter chip stands for all of them, and ✕ clears them", async () => {
    const st = fakeStorage({ q: { filters: [{ field: "views", op: "gte", value: 20 }, { field: "likes", op: "gte", value: 1 }] } });
    const ps = mount(st);
    await flush();
    ps.applyNow();
    expect(bar("flt").hidden).toBe(false);
    expect(bar("flt").textContent).toBe("2 filtros");
    bar("flt-x").click();
    expect(st.data.q.filters).toEqual([]);
  });
});

describe("makePageSorter — the bar's minimums (chips + popover)", () => {
  beforeEach(() => { document.body.innerHTML = ""; });
  afterEach(() => { while (live.length) live.pop().destroy(); });
  const QUICK = { quickFilters: ["views", "likes", "comments"] }; // comments is not in FIELDS: dropped
  const chipTexts = () => [...bar("chips").querySelectorAll(".ps-chip")].map((c) => c.textContent);

  it("a preset sets a minimum, shows it as a chip, and the chip's ✕ takes it away", async () => {
    const st = fakeStorage({});
    const ps = mountGrid(st, { a: 1, b: 2 }, QUICK);
    await flush();
    ps.applyNow();
    expect(bar("pop").hidden).toBe(true);
    bar("add").click();
    expect(bar("pop").hidden).toBe(false);
    expect(bar("pop").querySelectorAll(".ps-row")).toHaveLength(2);
    bar("pop").querySelector('[data-q-set="views"][data-v="10000"]').click();
    expect(st.data.q.filters).toEqual([{ field: "views", op: "gte", value: 10000, valueTo: null }]);
    ps.applyNow();
    expect(chipTexts()).toEqual(["≥ 10K views"]);
    expect(bar("pop").querySelector('[data-q-set="views"][data-v="10000"]').getAttribute("aria-pressed")).toBe("true");
    bar("chips").querySelector('[data-q-rm="views"]').click();
    expect(st.data.q.filters).toEqual([]);
  });

  it("reads a typed minimum after a pause, the way people write counts", async () => {
    const st = fakeStorage({});
    const ps = mountGrid(st, { a: 1, b: 2 }, QUICK);
    await flush();
    ps.applyNow();
    bar("add").click();
    const input = bar("pop").querySelector('[data-q-in="likes"]');
    input.value = "1,5 mil";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(st.data.q?.filters || []).toEqual([]); // not before the pause
    await new Promise((r) => setTimeout(r, 400));
    expect(st.data.q.filters).toEqual([{ field: "likes", op: "gte", value: 1500, valueTo: null }]);
  });

  it("keeps the panel's other filters on their own chip, untouched by the popover's Limpar", async () => {
    const st = fakeStorage({ q: { filters: [{ field: "views", op: "gte", value: 1000 }, { field: "likes", op: "lte", value: 5 }] } });
    const ps = mountGrid(st, { a: 1, b: 2 }, QUICK);
    await flush();
    ps.applyNow();
    expect(chipTexts()).toEqual(["≥ 1K views"]);
    expect(bar("flt").textContent).toBe("1 filtro");
    bar("q-clear").click();
    expect(st.data.q.filters).toEqual([{ field: "likes", op: "lte", value: 5, valueTo: null }]);
  });

  it("closes on a click outside and leaves no document listener behind", async () => {
    const st = fakeStorage({});
    const ps = mountGrid(st, { a: 1, b: 2 }, QUICK);
    await flush();
    ps.applyNow();
    bar("add").click();
    expect(bar("pop").hidden).toBe(false);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(bar("pop").hidden).toBe(true);
    bar("add").click();
    bar("pop").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(bar("pop").hidden).toBe(true);
  });
});
