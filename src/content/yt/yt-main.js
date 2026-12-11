// YouTube, page (MAIN) world: the few player calls the isolated rail needs. The
// methods YouTube puts on #movie_player / #shorts-player (setPlaybackQualityRange,
// getAvailableQualityLevels…) and the page's own data only exist in this world.
// Asked by yt-relay.js with window.postMessage({ __fbwYtQ: { id, op } }), answered
// with { __fbwYtA: { id, result } }. Import-free like every content script.

(function () {
  if (window.__fbwYtMainInit) return;
  window.__fbwYtMainInit = true;

  const player = () =>
    location.pathname.startsWith("/shorts/") ? document.querySelector("#shorts-player") : document.querySelector("#movie_player");

  const OPS = {
    // The best rendition the player offers, for "Baixar este frame". Measured
    // 2026-12-11: hd1080 reached 1920×1080 in ~5 s, a paused Short went to 1404×2496.
    hiQuality() {
      const p = player();
      if (!p?.setPlaybackQualityRange || !p.getAvailableQualityLevels) return { ok: false };
      // Capped at 1080p: a 4K rendition drew a blank frame in the 2026-12-11 check
      // and its PNG would be ~25 MB of data URL on the way to the worker.
      const RANK = ["highres", "hd2880", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny"];
      const best = p.getAvailableQualityLevels().find((q) => RANK.indexOf(q) >= RANK.indexOf("hd1080"));
      const before = p.getPlaybackQuality?.() || null;
      // Already as good (or better, chosen by the user): leave the player alone.
      if (!best || (RANK.includes(before) && RANK.indexOf(before) <= RANK.indexOf(best))) return { ok: true, changed: false, quality: before };
      p.setPlaybackQualityRange(best, best);
      return { ok: true, changed: true, quality: best, before };
    },
    restoreQuality() {
      player()?.setPlaybackQualityRange?.("auto", "auto");
      return { ok: true };
    },
    // The channel on screen: the browse page's own data, which (unlike the global
    // ytInitialData) follows in-app navigation.
    channelId() {
      const browse = document.querySelector('ytd-browse[page-subtype="channels"]');
      const data = browse?.data || browse?.__data?.data || null;
      const id = data?.metadata?.channelMetadataRenderer?.externalId || null;
      return { ok: !!id, channelId: id };
    },
  };

  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || !e.data.__fbwYtQ) return;
    const { id, op } = e.data.__fbwYtQ;
    let result;
    try { result = OPS[op] ? OPS[op]() : { ok: false }; } catch (err) { result = { ok: false, error: String(err?.message || err) }; }
    window.postMessage({ __fbwYtA: { id, result } }, location.origin);
  });
})();
