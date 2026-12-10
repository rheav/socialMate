# socialMate — architecture map

Derived from a full read of every file in `src/`, kept current through v0.68.0. This is the missing
top-level doc: the de-facto architecture record was smeared across CHANGELOG
entries and seven design docs under `docs/superpowers/specs/`.

---

## 1. Shape of the thing

MV3 side-panel extension, plain JS (no TypeScript), CRXJS + Vite 8 + React 19 +
Tailwind 4 + shadcn-style primitives. UI is pt-BR. No backend, no auth. Four
platforms: Facebook, Instagram, TikTok, Pinterest.

Two distinct products share one codebase:

1. **The warmer** — `src/content.js` (~2730 lines): an autonomous
   browse-and-engage session engine for FB/IG/TT. Human-realism simulation
   (bezier cursor paths, dwell curves, breaks, feints, circadian pacing) plus
   safety caps. Driven from `WarmTool.jsx`.
2. **The research suite** — per-platform capture content scripts + sortable
   panel tools + downloads + Whisper transcription + a saved Library.

Five processes:

| Process | Files | Notes |
|---|---|---|
| Side panel (React) | `src/App.jsx`, `Shell.jsx`, `components/tools/*` | normal extension page: has `URL.createObjectURL`, can fetch fbcdn via host perms |
| Service worker | `src/background.js`, `src/background/spy.js` | message router, badge, `chrome.downloads` (sole caller), fbcdn track registry, offscreen owner; the spy area (measurement, IG batch tab, FB reels job, hub upload queue) lives in `background/spy.js`, imported by the router |
| Offscreen document | `src/offscreen/*` | Whisper ASR + MiniLM embeddings + ffmpeg mux; released 45 s after last job |
| Content scripts (isolated) | `content.js`, `content/**` | warm engine, bridges, overlays, scrapers |
| Content scripts (MAIN world) | `fb/photos-capture.js`, `ig/main-world.js`, `tt/tt-capture.js` | network/parse tees — impossible from an isolated world |

---

## 2. Capture strategy per platform

The governing rule: **tee what the page already fetched, or read rendered DOM —
never forge a signed request.** Each platform needed a different hook, verified
live:

| Platform | Hook | Why not the others |
|---|---|---|
| Facebook photos | MAIN-world **XHR tee** on `*graphql*` + sweep of `script[type="application/json"]` hydration blobs | grid pages over XHR (17 XHR / 0 fetch measured); first grid page is server-rendered and never requested |
| Facebook video | `chrome.webRequest` on `*.fbcdn.net/*` → DASH track registry | tracks are byte-ranged split streams; `efg` param decodes to `{video_id, xpv_asset_id, duration_s}` |
| Facebook reels | MAIN-world XHR tee + hydration sweep (`video-capture.js`), isolated DOM bridge (`reels-capture.js`) | streamed/deferred GraphQL joined by reel ID; bounded compact metadata index; DOM membership scopes profile collections |
| Facebook comments | DOM scraper | native comment expansion and collection |
| Instagram | MAIN-world **`JSON.parse` hook** | IG parses feed/post JSON on the main thread |
| TikTok | MAIN-world **fetch/XHR response-body tee** | TikTok uses native `fetch().json()` — a parse hook caught 0/167 |
| Pinterest | **Active fetch** of `/resource/*` (cookie-auth, unsigned) | the only non-passive platform; board id is not in the DOM |

Passive capture means the panel's data only exists for content the user actually
opened. That precondition is invisible until the empty states (IG reels need a
story opened; TT collections need the playlist opened; etc.).

---

## 3. Message catalog

### Panel → warm engine (`content.js`)
`FBW_START {settings}`, `FBW_TOGGLE_PAUSE`, `FBW_STOP`, `FBW_STATUS` (polled
1 s), `FBW_PAGE_INFO`, `FBW_COLLECT_REEL_THUMBS`.

### Panel → capture content scripts
| Platform | Types |
|---|---|
| FB photos | `FBW_FBPHOTOS_CONTEXT` (5 s), `_STATE` (1 s), `_SCRAPE`, `_STOP`, `_CLEAR` |
| FB reels | `FBW_FB_REELS_LIST` (3 s, carries `bulk`), `FBW_FB_REELS_HARVEST`, `FBW_FB_REELS_BULK` |
| IG | `FBW_IG_LIST` (2.5 s), `FBW_IG_REELS`, `FBW_IG_COMMENTS` (2.5 s, `since`/`unchanged` like TT; carries `collect`, the "Coletar todos" job), `FBW_IG_COMMENTS_COLLECT` / `FBW_IG_COMMENTS_COLLECT_STOP` (the post open in the tab; the bridge relays `__fbwIgCollectStart` / `Stop` to the MAIN world, which reads the thread through the REST endpoints in `lib/shared/igCommentPages.js` and reports `__fbwIgCollect`), `FBW_IG_CLEAR` (also empties the comment store) |
| TT | `FBW_TT_LIST` (2.5 s), `FBW_TT_COMMENTS`, `FBW_TT_STORIES`, `FBW_TT_LISTS`, `FBW_TT_CLEAR` |
| Pin | `FBW_PIN_CONTEXT` (5 s), `FBW_PIN_STATE` (1 s), `FBW_PIN_HARVEST`, `FBW_PIN_CLEAR`, `FBW_PIN_RESOLVE` |
| any | `FBW_PING` (liveness) |

`FBW_IG_CLEAR` / `FBW_TT_CLEAR` are **platform-global** — "Atualizar" in any TT
pane wipes the captures of all four TT panes.

### → background (service worker)
`FBW_TRANSCRIBE`, `FBW_DOWNLOAD`, `FBW_DL_MEDIA`, `FBW_DL_JSON`,
`FBW_MATCH_TRACKS`, `FBW_RELEVANCE`, `FBW_REVIVE_TAB`, `FBW_RELOAD_TAB`,
`FBW_OFFSCREEN_IDLE`, and the Library writers `FBW_SAVED_TOGGLE` (→ `{ok, saved}`),
`FBW_SAVED_UPSERT` (insert-or-refresh, never removes — the auto-capture path) and
`FBW_SAVED_REMOVE` (`{id}` or `{ids}`).

Thumbnail repair: `FBW_THUMB_RECOVER` (`{brokenIds}`) starts the sweep,
`FBW_THUMB_STATUS` reads it, and the worker broadcasts `FBW_THUMB_PROGRESS`.
Hub sync: `FBW_SYNC_PING` (config check), `FBW_SYNC_ALL` (push both stores),
`FBW_SYNC_NOW` (drain the queue).
Fontes (private, 1.30.0; a rail button since 1.34.0): `FBW_FONTES_SEND` (`{ url, origin, pageUrl }`,
one per photo, from the Instagram and TikTok rails via `lib/shared/fontesSend.js`) → `background/fontes.js` fetches the photo and posts
it to ugc-factory → `{ ok, duplicate }` or `{ ok: false, error: "url" | "fetch" | "app" | "server" }`.
Spy area: `FBW_SPY_SAVE` (`{ platform, key }` / `{ url }`; sent by the panel and by the
Instagram profile header's Hub button, `lib/shared/igHubButton.js`),
`FBW_SPY_REMOVE` (`{ id }`), `FBW_SPY_REFRESH_LIST`, `FBW_SPY_RUN` (test console,
no UI button), and `FBW_SPY_OBSERVE` (`{ platform, key, data }`, IG bridge →
background). The background validates the sender and saved identity, throttles
visits to ten minutes per profile across tabs, and stores `source: "daily"` only
for the current profile in its own batch tab. `FBW_SPY_IG_BATCH` (background →
bridge, `{ usernames }`) asks for passive cache replay after navigation. Path B
does not use the API-based `FBW_SPY_IG_RESULT` / `FBW_SPY_IG_DONE` loop.
`FBW_SPY_POSTS` (`{ platform, key, posts: [{ id, createdAt, exactDate, mediaType, pinned, code, views, likes, comments, thumbUrl }] }`,
IG bridge → background) carries the posts of a saved profile's grid (surface
`profile:<key>`) that the profile authored or co-authored — the grid page also
loads the viewer's home feed, other accounts and ads — with their publication
time (`taken_at`, else the time minted in the media id), once per document; the
background queues them in `fbw_spy_queue.posts` for the hub's posts per day.
Every batch reading covers the week: once the tab shows the profile's own page
(a "complete" from the tab's previous document is ignored, and the bridge refuses
a request for another profile), the worker sends `FBW_SPY_IG_BATCH` with
`deep: { grid: { maxPages, untilSec }, reels: { maxPages, untilSec } }` — grid
back 7 days (15 on a first reading, `fbw_spy_state.igSeeded`), Reels tab back 7
days — retrying until the bridge answers. The MAIN world replays the grid query
the page sent (its tokens, the cursor of its answer, the pagination doc_id from
the page's own module), then clicks the profile's own Reels link (in-page; it
puts `#socialmate-spy` back) and pages the Reels tab the same way: views live
only there, and its items are dated from the media id (`exactDate: false`).
Waits use the page's DOM changes, not 200 ms polling, because a hidden tab runs
timers at most once a second. The bridge sends a post again when its numbers
move, and reports `FBW_SPY_IG_DEEP_DONE` (`{ key, ok, pages, reelsPages, done |
error | reelsError }`) after sending; the batch holds the tab until then. On
that message the worker queues a `reels` reading (`fbw_spy_queue.readings`: ok
with `pages`, or the error code): the hub ends its views per period (24 h, 3
and 7 days) at the last successful one, as it does with Facebook's reels
readings. Facebook's reels page carries only `play_count_reduced` ("53K"; no
exact `play_count`, probed 2026-10-10), so its views stay rounded.
Image addresses never go to the hub: the worker keeps them a few days
(`fbw_spy_thumb_urls`) and, when the hub's list names the posts still lacking a
thumbnail (`wantThumbs`), queues a small thumbnail (`fbw_spy_queue.thumbs`).

Instagram path B persists `igBatch` with `current` and `nextAt` alongside the
pending usernames, tab ownership and start time. It navigates an inactive owned
tab, oldest measurements first, at 20–40 second intervals; `igDaily: { day,
count }` enforces twenty profile navigations per local day across worker restarts.
The regular alarm resumes a suspended batch conservatively (it may run later
than its deadline); a batch expires after fifteen minutes. The `#socialmate-spy`
fragment marks the owned document and suppresses per-media enrichment there;
profile measurement only uses the existing passive capture. A repurposed tab is
relinquished. Login/checkpoint redirects or 401/403/429 responses from the owned
tab stop the batch. No cookies leave the browser.

Panel code talks to the worker through `src/lib/bg.js` (`sendBg` / `requireOk`),
which reads `chrome.runtime.lastError` and surfaces `.ok` — the per-pane `bg()`
helpers it replaced did neither, so a failed download reported success.

### background → tab
`FBW_PING`, `FBW_TRANSCRIBE_RESULT`, `FBW_DOWNLOAD_RESULT`.

### background → offscreen (all carry `target:"offscreen"`)
`transcribeFromAudioUrl`, `relevanceScore`, `muxDownload`.

Facebook reels: `FBW_FB_REELS_LIST` returns profile records and action/voice states; `FBW_FB_REELS_HARVEST` / `FBW_FB_REELS_STOP` control collection; `FBW_FB_REEL_ACTION` routes exact-ID actions to the current surface. Library writes and media jobs reuse the existing worker contracts. The bulk ZIPs ("Vídeos" and "Miniaturas" in the sort bar, their links in the panel through `FBW_FB_REELS_BULK`) are one run in the content script, `runBulk`: `harvest()`, then one `FBW_ZIP_ADD` per reel (through `performReelAction`) and a final `FBW_ZIP_FINISH`. A second call stops it. TikTok's ZIP uses the same two messages from the panel instead (`lib/bulkZip.js`), because the list it saves is the panel's filtered one and page navigation must not end it. The worker relays them to the offscreen document (`zipAdd`, `zipFinish`, `lib/zipJobs.js`), the only context that can fetch fbcdn and mint a blob URL, and saves each finished part. An open ZIP holds the idle release; a run nobody finished is dropped after 10 minutes without an add.

### Same-page window events / postMessage
- Relay: `__fbwFbPh` / `__fbwFbPhReq` (FB photos), `__fbwIg` / `__fbwIgReq`,
  `__fbwTt` / `__fbwTtReq`.
- Facebook reels: `__fbwReelRecords` / `__fbwReelRecordsRequest` / `__fbwReelRecordsSweep` publish compact records, replay the bounded index, and scan newly inserted hydration fragments. No raw responses or credentials are persisted.
- Generation takeover: `__fbwEngineTakeover`, `__fbwTakeover`, `__fbwCmTakeover`,
  `__fbwPhTakeover`, `__fbwIgTakeover`, `__fbwTtTakeover`.
- Cross-script: `__fbw_auto_capture` (warmer → transcription inject),
  `__fbwScrapeComments` / `__fbwScrapeProgress`.

### Removed in 0.65.0 — do not resurrect
`FBW_GET_ACTIVE_VIDEO`, `FBW_CURRENT`, `FBW_DO_TRANSCRIBE`, `FBW_DO_DOWNLOAD`,
`FBW_LIST_TRANSCRIPTS`, `FBW_DEBUG_REGISTRY`, `FBW_TRANSCRIBE_PROGRESS`,
`FBW_DOWNLOAD_PROGRESS`. (`FBW_PAGE_INFO` and `FBW_COLLECT_REEL_THUMBS` are
still handled in `content.js` despite being listed as removed.)

`FBW_RUN_TRANSCRIBE` / `FBW_RUN_DOWNLOAD` are still *listened for* in
`transcription/inject.js` and `ig/bridge.js` but **nothing sends them**.

---

## 4. Storage registry (`chrome.storage.local`)

| Key | Owner (writer) | Shape / cap |
|---|---|---|
| `fbw_session` | warm engine `persist()` | full resumable run state + `savedAt` heartbeat (30 s) |
| `fbw_history` | engine + WarmTool reconciler | last 50 run summaries |
| `fbw_last_summary` | engine + WarmTool | last run recap card |
| `fbw_seen` | engine, 1.5 s debounce | cross-session post-id dedup, 5000 ids |
| `fbw_transcripts` | `background.putTranscript` + inject eager records | cap 20 (thumbs are 10–20 KB) |
| `fbw_saved` | **background only**, via `FBW_SAVED_TOGGLE` / `_UPSERT` / `_REMOVE` | cap 300; writes serialized in one promise chain; shape built by `lib/shared/savedEntry.js` (counts are raw numbers, `schema: 2`) |
| `fbw_comments` / `fbw_comments_live` | `comments-scrape.js` | archive ≤8 posts / single streaming post |
| `fbw_need_reload` | background `tabs.onActivated` | panel stale-tab hint; FB/IG only |
| `swOptions` | WarmTool | persisted subset of warm settings |
| `sw_nav3` / `sw_nav2` | Shell (300 ms debounce) | nav state; v2 is legacy, still read forever |
| `sw_theme` | Shell | light/dark |
| `sw_ig_overlay` / `sw_pin_overlay` / `sw_fb_overlay` | IgSortTool / pin-api / FbReelsTool | on-page overlay toggles (note the `sw_` vs `fbw_` prefix split) |
| `sw_ig_query` / `sw_tt_query` / `sw_fb_query` | IgSortTool / TtSortTool / FbReelsTool **and** the page's grid sorter (`shared/pageSorter.js` in bridge / relay) | the feed query `{version, join, sorts[], filters[]}` (`shared/feedQuery.js`). Both sides write it; the panel list and the site's own grid are sorted/filtered by the same object |
| `fbw_dl` | Opções modal | `{ folder, flat }` — download folder + bucketing; cached synchronously by `lib/downloadPath.js` in BOTH the panel and the worker |
| `sw_ovl_style` | Opções modal | look of every page rail (IG, TikTok, Facebook reels + feed videos, Pinterest): `"cartao"` (default) or `"faixa"` (`shared/railTheme.js`); each script repaints on change |
| `sw_tt_card_pos` / `sw_ig_card_pos` / `sw_fb_card_pos` | each platform's player (drag), Opções (reset) | where that platform's player stats card was dragged (TikTok player, Instagram player, Facebook `/reel/` player), `{ x, y }` each 0..1 of the room inside the picture (`shared/cardDrag.js`, `CARD_POS_KEYS`); absent = default spot; a double-click removes one, Opções → "Voltar ao padrão" removes all three; pages follow on change |
| `fbw_fontes_base` | nobody (set by hand) | ugc-factory's address for the Fontes button; unset = `http://127.0.0.1:3210` |
| `fbw_sync` | Opções modal | `{ enabled, url, token }` for the hub; token goes in `X-Sync-Token` |
| `fbw_sync_queue` | background `queueForSync` | ids waiting to be pushed, per kind — PERSISTED because an MV3 worker dies at 30 s idle |
| `fbw_sync_state` | background `flushSync` | `{ running, lastOkAt, lastSent, error, errorAt, pending }`, read by Opções and the header's connection dot |
| `fbw_spy` | background | `{ profiles: { [id]: profile }, fetchedAt }` — hub profile-list cache; local `name`, `lastObservedAt`, `avatarUpdatedAt` support display and throttling |
| `fbw_spy_queue` | background | `{ ops: [], profiles: {}, snapshots: {}, errors: {}, reels: {}, reelsStatus: {}, readings: {}, posts: {}, thumbs: {} }` — persistent hub upload queue |
| `fbw_spy_thumb_urls` | background | `{ "<profileId>\|<postId>": { url, at } }`, 500 newest, 3 days — image addresses for the top 3 thumbnails the hub asks for |
| `fbw_spy_state` | background | `{ day, attempts: {}, blocked: {}, blockedReason: {}, igDaily: { day, count }, igBatch, igTabRetry: { day, n, until }, igSeeded: {}, igViewsAt: {}, fbManual, reelsJob, reelsRefresh: {}, lastPassAt, lastError }` (`reelsRefresh[profileId] = { day }`: the daily Facebook page did not reach 7 days back, so the reels job pages on today in mode `refresh` to keep the week's views current) — persisted daily budget, navigation and pauses. `igTabRetry`: an automatic Instagram batch whose tab never answered (no network right after a wake) holds until `until` (5 min) without charging the profiles' attempts, up to 3 times per measurement day (`deferIgBatch`). `igBatch.manualAt` marks a batch started or widened by "Medir agora" (re-reads profiles already measured today, except those whose views were read in the last 2 h: `igViewsAt[profileId]` = time of the last successful Reels-tab reading). An Instagram profile counts as measured — daily pass, batches, panel — only once its views were read: `measuredAt()` in `lib/spyStore.js` takes the newer of `igViewsAt` and the hub's `viewsReadAt`; a visit updates `lastMeasuredAt` (followers) and does not count; `fbManual` is the Facebook profiles that click queued, one per tick |
| `fbw_spy_activity` | background | `[{ at, platform, tone, text }]`, newest last, capped at 40 — the Spy panel's history: every step of a pass and why it stopped (`lib/spyActivity.js`) |
| `fbw_spy_hub` | background | `{ ok, at, sent?, status?, error? }` — result of the last upload to the hub, shown in the Spy panel |
| `fbw_spy_prefs` | Spy tab (switch) + Opções modal | `{ daily, igLimit? }` — `daily` is the routines switch at the top of the Spy tab, read through `autoOn()` in `lib/spyStore.js` (off by default in the private build, on in the public one; `settleRoutinesSwitch` in `background.js` writes it once per install, keeping it on where passes had already run). Off stops the daily pass, the Facebook reels job, the stories passes and the hub's "Coletar stories", the on-visit Facebook measurement, "Medir agora" and the relay line to the hub (so it never hands this browser a collection job); saving, visiting and measuring one profile (`FBW_SPY_MEASURE_ONE`: a Facebook fetch, or an Instagram batch of one with `manualAt`) still work. `igLimit` is the Instagram readings per day (1–200, default 20, `igLimit()`), for the daily pass, "Medir agora" and the single reads alike |
| `fbw_tx_rep_penalty` | Opções modal | `{ enabled, value }` — Whisper repetition penalty, off by default; read by the background per job and filed on the transcript as `repetitionPenalty` (1 = off) |
| `fbw_stt_engine` | Opções modal (private build) | `"assemblyai" \| "whisper"`, absent = AssemblyAI when the hub is configured, else Whisper (`lib/sttEngine.js`). AssemblyAI: the offscreen encodes the PCM as WAV and POSTs it to `{hub}/api/sync/stt`; the record gets `source: "assemblyai"` and `words`. No fallback to Whisper. The public build has no selector and always runs Whisper |
| `fbw_xray_typical` | Instagram bridge (private build, 1.55) | `{ by: { <handle>: { at, typical, n, retry? } }, hour: [ms], pausedUntil }`: the typical reel of creators read from their Reels tab for the cards' "N× típico" (`igXray.js` `xrayTypicalNext` / `xrayTypicalDone`): 1 h per creator, 30 reads per hour, 5 s apart, 5 min pause after a push-back. Shared by every Instagram tab |
| IndexedDB `emb:<djb2>:<len>` | offscreen, idb-keyval | MiniLM embedding cache |

Downloads: one authority, `src/lib/downloadPath.js`. Since 0.99.0 the tree is a
setting (`fbw_dl`): `<folder>/{videos|imagens|dados}/<name>`, where `folder` may be
empty (straight into the browser's download directory) or nested, and `flat` drops
the bucket. **Chrome only accepts a path RELATIVE to the browser's download
directory** — an absolute path is rejected outright, so moving the destination disk
is a browser setting, not something the extension can do.

The prefs are read synchronously by every path builder, so they are CACHED in the
module and primed by `initDownloadPrefs()` in **both** the worker (`background.js`,
at wake) and the panel (`App.jsx`, at module scope). The worker is NOT the only
`chrome.downloads.download` caller — the panel downloads its own spreadsheets,
transcripts and ZIPs, because it is the only context that can mint a blob URL.
`underDownloadRoot()` is still the last line of defence and now REBUILDS the path
(file name + a bucket it recognises) rather than patching its prefix, so a path
built under older prefs lands where the current ones say.

File names lead with the creator's handle — `ivymoontarot7-ig-DaBFBcgxZIi.mp4` —
because in a flat folder the name is the only structure there is.

---

## 5. The warm engine

Shared core (state singleton `S`, pacing, safety caps, persistence)
drives per-platform **adapter objects** holding selectors + navigation:
`FB_VIDEO`, `IG_REELS`, `IG_FEED`, `TT_FORYOU`, `TT_SEARCH`. Two loops:
`postsLoop` (FB feed/hashtag) and `videoLoop` (all reel/video adapters).

Modes: **A** keyword/hashtag, **B** feed, **C** reels. Personalities:
`BINGE` / `CASUAL` / `ENGAGED`, each with its own like/follow/engage chances,
watch window, and break cadence.

Safety caps: `MISS_LIMIT 6`, `EMPTY_SCROLL_LIMIT 14`, `MAX_CONSEC_LIKES 8`,
`MAX_CONSEC_FOLLOWS 5`, `MAX_LIKES_PER_AUTHOR 2`, `MAX_LIKES_PER_HOUR 60`,
`MAX_COMMENTS_PER_HOUR 10`, `MAX_COMMENTS_PER_AUTHOR 1`, `SOFT_FAIL_LIMIT 3`,
`SPAM_MIN 0.34`.

A run reports itself through storage only — `fbw_session` (live), `fbw_history`
(last 50), `fbw_last_summary` (recap card), all read by the panel. **Nothing is
written to disk.** The structured per-event telemetry that used to download a JSON
into `social-mate/sessoes/` after every run was removed in 0.68.0; don't
reintroduce a download there.

**The load-bearing invariant:** a run navigates to its target surface
(`start()` → `location.assign`), which *kills the content script*. Everything
that must remain "the same run" has to survive in `persist()` and be restored by
the resume IIFE at the bottom of `content.js`. Add run state without persisting
it and the run silently forks. The safety caps are exactly this failure: they were
restored empty on every navigation until `serializeLedger`/`restoreLedger`
(`lib/sessionMath.js`) made persist and resume one tested contract.

---

## 6. Invariants you will break if you don't know them

**Cross-cutting**
- **Content scripts must stay import-free**, and this is measurable: any ES import
  makes CRXJS emit a `*-loader.js` shim doing
  `await import(chrome.runtime.getURL(...))` instead of a self-contained IIFE.
  Check `dist/manifest.json` — `content.js` and `pin-api.js` get loaders, the
  other nine get bundles. In a MAIN-world script that dynamic import is subject to
  the **page's** CSP, which on FB/IG can kill it and silently disable capture.
- **Shared helpers are inlined at build time, not imported.** The canonical,
  unit-tested source lives in `src/lib/shared/` (import-free by rule; a module
  there may import only a sibling, which the generator strips). Content scripts
  carry a generated region:

  ```js
  // <<< inline:src/lib/shared/counts.js
  ...generated — do not edit...
  // >>> inline:end
  ```

  `npm run gen:inline` writes them; `npm run build` and the test suite run
  `--check` and fail loudly on a stale copy. The panel libs (`fbReels`,
  `fbComments`, `fbPhotos`, `igMedia`, `ttMedia`, `pinMedia`) re-export from
  `shared/` so the panel, the tests, and the pages run the same code. This
  replaced hand-copied "mirror of src/lib/x.js" blocks that had already drifted —
  see `src/lib/shared/README.md`.
- **Generation takeover, not just an init guard.** Extension reload re-injects
  into a fresh isolated world while the old world's timers/observers keep
  running (only its `chrome.*` dies). Every timer-owning content script posts a
  generation announcement and older generations tear themselves down.
- **MAIN world survives extension reloads; isolated worlds don't.** Hence the
  replay protocol (`__fbw*Req`) — the MAIN half buffers everything and re-sends
  when a fresh bridge asks.
- **MV3 SW has no `URL.createObjectURL`.** ZIPs are built in the panel; JSON
  exports go through `jsonDataUrl()` (TextEncoder → chunked base64; bare `btoa`
  corrupts emoji).
- **`<a download="a/b/c.json">` flattens the path** to `a_b_c.json` in the
  Downloads root — every export must use `chrome.downloads`.

**Facebook**
- `stp` is covered by the fbcdn `oh=` HMAC → a URL **cannot** be rewritten up to
  full resolution (403). `GET /photo/?fbid=` returns ~1 MB of HTML with zero
  `scontent` URLs. Full photos only exist in GraphQL `viewer_image.uri`.
- The only non-localized anchor for the active reel card is
  `div[role="slider"][aria-label="Change Position"]`; document-order `<video>`
  queries hit stale cards FB keeps above the viewport.
- **All FB/IG accessible names are localized** — the `L` / `FB_*_WORDS` exact-
  membership dictionaries match the *site* language, not the panel language.
  Never translate them (called out explicitly in CHANGELOG 0.67.0).
- `efg`'s `duration_s` **lies** (preview-cut durations); only the embedded JSON's
  `playable_duration_in_ms` is honest. Duration is only ever a tie-breaker.
- **Feed candidate ids are poison** — a feed post's markup embeds neighbouring
  videos' ids; both ends defend against it (a post already inherited a
  neighbour's transcript once).
- FB remounts feed subtrees every second while a video plays → overlay rails are
  parented on `<html>` and re-bound geometrically mid-job.
- Reaction picker: a slow hover closes it, so chips use `pressRelease` with no
  dwell; a picker miss degrades to plain Like.
- FB decoy text (`Facebook Facebook Facebook…`) must be filtered before feeding
  the relevance embedder.

**Instagram**
- `video.src` is usually `blob:` (MSE) and always in the story viewer —
  downloads must use the captured `video_versions` CDN URL.
- No backdrop blur on the overlay: measured 68 ms → 8 ms per frame after removal.
- Profile Reels-tab payloads omit `username`; it is backfilled from the surface.
- **`/explore/tags/<t>/` 302s to `/explore/search/keyword/?q=%23<t>`** (measured
  2026-09-22). A surface key that reads only `location.pathname` buckets every
  hashtag — and the Explore feed — as plain `explore`. The query string is
  load-bearing.
- **Detail routes are transparent.** `/p/`, `/reel/`, `/stories/`, `/direct/` (IG)
  and `/@u/video/<id>` (TT) do not become the surface: they report the grid you
  came from and stamp their own captures `related:<grid>`
  (`src/lib/shared/surfaceTracker.js`). Before this, opening a post from a hashtag
  reported `feed` and the panel's filter emptied the grid; on TikTok the video
  page's recommendation rail was stamped as the author's profile and the list went
  25 → 2. A `related:` stamp may never DEMOTE a record already filed under a real
  surface — both ingests check.
- `/reels/<code>/` is the Reels FEED (surface `reels`), `/reel/<code>/` is a
  permalink out of a grid (transparent). One letter apart.
- Story item identity is a DOM heuristic: visible `<time datetime>` matched to
  `taken_at` within ±2 s, scoped to the active media's container.

**TikTok**
- For You opens server-rendered: its first videos are in `webapp.updated-items` of the SSR blob, then `/api/recommend/item_list/` takes over (`/api/preload/item_list/` played no part in 9 videos measured). Its cards hold no `/video/` link; the open video's id is on the player wrapper, `xgwrapper-<n>-<id>`.
- Stories load through `/api/story/batch/item_list/` (`batchStoryItemLists[].itemList`), one list per followed account.
- The CDN Referer rule must exclude `tiktok.com` as an initiator. `tiktok.com` has to stay in `requestDomains` because video hosts live under it, and without the exclusion the rule rewrites the site's own API calls.
- A photo post or story has no `playAddr`; its slides are in `imagePost.images[].imageURL.urlList` (record field `images`). Its tile links to `/photo/<id>`, and that view has no `<video>`: the player rail hangs on its `.swiper`. A photo post inside For You has no rail, never measured. `ttMediaList` is the one answer to "what does this post download as", and `ttSaveMedia` saves it: one file as itself, several as one ZIP.
- Signed video URLs carry `tk=tt_chain_token` and answer 403 without that cookie, whatever the Referer. A test that only needs the CDN can use a browser with that one cookie and no session.
- Don't drive a logged-in session from a headless Chrome: a second load got the slider captcha. Test the new `tt-capture.js` and `tt-relay.js` on the real page by injecting them in one tab over CDP; the relay's takeover retires the installed one there.
- `bitrateInfo[0]` is **not** best quality (it's the ~720p default) — score by
  resolution area then bitrate.
- `reply_id === "0"` means top-level, not a real parent.
- Downloads need a Referer — a `declarativeNetRequest` session rule (id `9101`)
  supplies it; `<img referrerPolicy="no-referrer">` is required on thumbs.
- Detail pages never hit `item_list` for the open video → the
  `#__UNIVERSAL_DATA_FOR_REHYDRATION__` SSR fallback is load-bearing.

**Pinterest**
- The boot script can call `document.open()` and write the page in (inline `writeDocument`, seen on a logged-in home in a long-lived profile, not in a fresh one). It replaces `<html>` and `<body>` and erases every listener, after the content script has started. So the overlay observes `document`, re-adds its listeners and finds its stylesheet by id. A node or a listener taken before that moment is dead, silently.
- Two silent-403 rules: `x-pinterest-pws-handler` is mandatory and must match
  the route; GET must **not** carry `x-csrftoken`, POST must.
- `filter_section_pins: false` is the bulk key — Pinterest's own site sends
  `true`, which returned 6 pins from a 6689-pin board.
- ~80 % of video pins are HLS-only; MP4 comes from swapping `/hls/` → `/expMp4/`
  or `/hevcMp4V3/` **keeping the master manifest's real variant filename**
  (signature path-guessing verified 0/12, this approach 3/3).
- `images.orig` vs `images.originals` (Idea-Pin story blocks use the latter);
  rewriting `/236x/` → `/originals/` 403s on extension mismatch.

**Panel layout**
- Tailwind `sm:`/`md:` can never fire — the panel is always <640 px. All
  responsiveness is container queries (`@max-[308px]/toolbar`,
  `@max-[390px]/toolbardense`) and the query strings must stay **literal**.
- `container-type` implies `contain: layout`, which would re-anchor the tools'
  `fixed inset-0` modals — so the container is scoped to rows, never panel-wide.
- 308 / 390 / 338 are *measured* pt-BR label widths at `html{font-size:15px}` in
  Outfit. Changing labels, font or padding silently invalidates them.
- Tooltip carriers must be **siblings** of their control (the button's
  `active:scale` would re-anchor a child).
- `basis-0 grow`, never `flex-1`, on a full-row ActionButton (tailwind-merge
  group collision with the button's built-in `shrink-0`).
- `ResizeObserver`, never `window.resize` — panel-internal layout changes don't
  fire `resize`.
- `min-w-0` is load-bearing around `<input>` (intrinsic ~20-char min width) and
  on Segmented's buttons.

**Build**
- The offscreen document is a **hand-wired extra rollup input** in
  `vite.config.js` — CRXJS can't discover `chrome.offscreen` documents. Deleting
  it breaks transcription and muxing with no build error.
- CSP needs `wasm-unsafe-eval` (onnxruntime + ffmpeg-wasm) and `worker-src 'self'`.
- Workers can't see `chrome.*` — extension URLs travel in a one-time `config`
  postMessage; `useBrowserCache:false` (Cache API rejects `chrome-extension://`),
  `numThreads:1`, `proxy:false` (MV3 CSP forbids nested blob workers).
- Version lives in **two** places (`package.json` + `manifest.config.js`) and
  must be bumped in both.
- A new platform must be registered in **four** places: `NAV_PLATFORMS`
  (`lib/navState.js`), `PLATFORMS`/`PLATFORM_ORDER` (`lib/platforms.jsx`),
  `PLATFORM_HOST` (`lib/tabs.js`), `TOOLS` (`lib/tools.jsx`). Missing
  `NAV_PLATFORMS` makes the platform silently unreachable.
- `PLATFORM_HOST[*].re` must stay in lockstep with the manifest globs — a wider
  regex makes the panel adopt a tab with no content script, and `sendMessage`
  fails silently ("Lendo a página…" forever).

---

### Thumbnails are BYTES, not links (0.92.0)

Every platform hands out a **signed, expiring** thumbnail URL — `oe=<hex>` on
fbcdn/cdninstagram (days), `x-expires=` on tiktokcdn (~48 h measured). Stored as a
link, a card is a broken image by the end of the week. `background.durableThumb()`
fetches the bytes once and stores a 180 px WebP `data:` URL
(`lib/thumbCache.js`); because the worker is the ONLY writer of both maps, every
write site is covered. **Never store a remote thumbnail URL from a content script
and expect it to survive.** Pinterest's `i.pinimg.com` is the one unsigned host.

Repair for records already stored: `lib/thumbRecover.js` — IG `/p/<code>/embed/
captioned/` (works logged out), FB `/plugins/video.php?href=` (needs the session,
and a non-embeddable video answers with a ~59 KB shell), TikTok `/oembed?url=`.

### Hub sync is one-way, and deletes do not travel (0.93.0)

`~/Code/apps/socialmate-hub` holds the history the capped local stores cannot.
The extension pushes; the hub never writes back. A local delete or a cap eviction
is NOT forwarded — forwarding it would make the hub as forgetful as the panel,
which is the whole reason it exists.

---

## 7. Panel navigation

`Shell` holds one `nav` object `{tab, platform, perPlatform:{platform:{toolId}}}`
under `sw_nav3`. Top-level `tab` picks Pesquisa, Aquecer, Arquivo or Spy. Spy follows the active
profile URL through `useFollowActiveTab`, reads the hub-list cache via `useSpy`,
and offers save, confirmed removal, profile links and daily-pass status.
While Spy is visible, the hook refreshes the hub list every 15 seconds and on
focus/visibility return, independently of daily measurement preferences; it
serializes its refreshes and keeps cached profiles on failures. It has
no manual-refresh control. The daily toggle lives under Acervo in Options.
The shared `Segmented` measures its labels with `ResizeObserver` and collapses
them to accessible icons at narrow widths, including the four-tab row at 260 px. Inside Warmer,
`platform` is set at load by `detectActivePlatform()` (active tab beats restored
value) and kept live by `useFollowActiveTab` — panel-side, debounced 150 ms,
own-window-filtered, ticket-guarded. `toolIdFor(nav, platform)` recalls that
platform's last tool, validated against `toolsForPlatform(platform)`.

Every `withPlatform`/`withToolId`/`withTab` returns the **same reference** on a
no-op so React bails out — that's what makes tab-event bursts free.

`useContentLink(platform)` is the panel↔content-script link layer: binds a tab,
counts misses (a user-action miss reports immediately, a background-poll miss
needs 3), and renders `ContentLinkBanner` with a one-click repair that calls
`FBW_REVIVE_TAB` (re-inject first, preserving page state; reload as fallback).

---

## 8. Test posture

19 test files, 345 tests, all passing. Coverage is still **libs only** — every
pure module under `src/lib/` except `poll.js` and `utils.js`, plus `background.js`'s
`reviveWith` ladder.

Two of those suites are contract guards rather than unit tests, and they are the
ones that catch the failures this codebase actually had:

- `src/lib/inline.test.js` runs `gen-inline --check`, so a content script carrying
  a stale copy of a `src/lib/shared/` helper fails the suite. That is exactly the
  bug that hid before: the page copy of `parseCount` had 5 locale unit words
  against the lib's 13, and the unit tests stayed green.
- `sessionMath.test.js`'s safety-ledger block asserts persist and resume cover the
  same key set, so the caps can't silently stop surviving navigation again.

Still untested: every content script (the code that actually touches the
platforms), and the near-pure background functions `resolveTracks` (the 5-rung
trust ladder that has already produced cross-video bugs), `parseWebVtt`,
`capSavedStore`, `jsonDataUrl`.


### Instagram Spy observations (1.13.0)

`FBW_SPY_POSTS` also carries `durationS` and `observedAt`. Duration comes from the
already captured video metadata, in seconds; unavailable values stay null.
`observedAt` is when the bridge forwards its coalesced record, not a promise that
all fields were captured at that same instant. The Hub distinguishes this from
legacy receipt-time observations. `fbw_spy_queue.posts` keys timestamped entries
by `<profileId>|<postId>|<observedAt>` (legacy entries retain the two-part key),
so offline observations do not overwrite each other. Retries of one observation
coalesce known counters. Upload acknowledgment continues comparing exact values
before removal. No additional Instagram requests were introduced.

### Instagram Spy duration (1.13.1)

Profile-grid responses omit `video_duration` but carry `video_dash_manifest`
(observed 2026-10-15). `main-world.js` reads the MPD's
`mediaPresentationDuration` as a fallback, preserving fractional seconds. It does
not use soundtrack duration or CDN preview hints. Duration participates in relay
deduplication and survives sparse readings in the replay cache, so the batch tab
can supply Hub durations with per-media enrichment still disabled.

### Análises do Top and Instagram Scraper destinations (1.14.0)

Two new jobs for the service worker, each in its own module, wired at module
scope in `background.js`:

- `background/analysisRelay.js` — WebSocket to `<acervo>/ws/socialmate-extension`
  (sync token in the first `hello` frame, never the URL; only when sync is
  ready). One job at a time; heartbeats every 20 s carry the collector's live
  step for the Hub's "Agora" panel; a result is kept in `fbw_analysis_relay`
  until acked and resent after a reconnect or a worker restart; a refused token
  (1008 `unauthorized`) waits for a new one, anything else retries every 2–60 s
  and the minute alarm connects at once, backoff or not.
- `background/analysisCollect.js` — one post per job in its own background tab
  (`#socialmate-analysis`): full caption and video renditions from the bridge
  (`FBW_ANALYSIS_COLLECT`, exact shortcode/pk match), MP4 via
  `lib/analysisMedia.js` (CDN hosts only, 100 MiB, sha256, one fresh look on an
  expired link), `PUT /api/sync/analysis/assets/:id` under the lease, Whisper via
  `runTranscription` when the Acervo has none, `POST /api/sync/analysis/evidence`.
  Comments are not collected for the analysis (their count is a Hub number).
  Shares Instagram with the Spy (`serializeIg`, the Spy's pause, waits for a
  batch, `pauseInstagram` on 401/403/429 or a login wall), 20–40 s between
  posts (`fbw_analysis_collect.nextAt`), closes only its own tab, and a restart
  closes the tab a dead worker left. It also runs "Comentários de todos"
  (`FBW_IG_COMMENT_SWEEP*`), which opens up to 15 listed posts and reads their
  threads with `lib/shared/igCommentExpand.js` for the Instagram Scraper.
- `background/igExport.js` + `lib/{igDestinations,igOutbox,igExportFormat,igPresence}.js`
  — normalized posts, comments and finished transcripts to `/ingest/socialmate`
  on up to two destinations (`fbw_ig_destinations`), each with its own outbox
  and confirmations (`fbw_ig_outbox`), and a presence socket per destination.

Storage added: `fbw_analysis_relay`, `fbw_analysis_collect`,
`fbw_ig_destinations`, `fbw_ig_outbox`.

### Stories of the tracked profiles (1.15.0)

The Hub's swipe file. `src/lib/spyStories.js` is pure: the stories page's reel
(`parseStoriesHtml`, a `<script type="application/json">` blob under
`xdt_api__v1__feed__reels_media`), the API fallback (`parseReelsMediaJson`),
`reduceStory` (what the Hub stores, times in ms, `l.instagram.com` links
unwrapped) and the slots (`storySlots`, `passDue`, a jitter per slot kept in
the state). `src/background/spyStories.js` runs the pass: `tick()` from the
Spy's minute tick and the alarm `fbw-spy-stories`; a persisted job
(`SPY_STATE_KEY.stories.job`) stepped one profile per 20–40 s; per story the
metadata in the Spy batch (`queue.stories`, flushed first so the row exists),
then `PUT …/poster` (144 px WebP from `toThumbBlob`) and `PUT …/media` (the
whole file as a Blob, never two at once); failures wait in `pendingMedia`.
The fetch is `credentials: "include"` from the worker: no tab, no "Ver story",
so the owner's name never appears among the viewers. The Hub's "Coletar
stories" arrives as a relay `command` (analysisRelay.js → `commands`) and runs a
manual pass that reports `command_progress` per profile. Design and what was
measured: `~/Code/apps/socialmate-hub/docs/superpowers/specs/2026-10-19-stories-swipe-file-design.md`.

## 9. Build variants: private and public

One tree, two builds (plan: `docs/superpowers/plans/2026-10-26-public-build.md`).

- `npm run build` → `dist/`: this extension as it always was (hub, Instagram Scraper export, warm engine).
- `npm run build:public` → `dist-public/` (`PUBLIC=1`): no backend, no warm engine. `npm run verify:public` must print "clean".
- `npm run export:public [dir]` writes the open-source tree (default `../socialmate-public`) and runs its tests and build there; `public-repo/` holds its README, LICENSE and .gitignore. `npm run setup` fetches the pinned binaries (`scripts/fetch-assets.mjs`).

How code picks a variant: whole marker lines `// @private` … `// @end-private` and `// @public` … `// @end-public` (`{/* @private */}` among JSX children). `src/build/stripRegions.js` drops the other variant's regions in Vite and Vitest, and the export removes them from the source. Markers are only comments to Node, so `manifest.config.js` and `vite.config.js` also branch on `PUBLIC`.

In the public build the Spy's server is local: `src/hub-local/` runs the hub's spy code on sql.js in the service worker, persisted to IndexedDB, behind the same contract `syncClient.js` speaks (`FBW_HUB_LOCAL` for pages). `src/dashboard/` (+ `dashboard.html`) is the hub's Spy panel ported without the AI reports; only the public build has that entry.
