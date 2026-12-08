import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

// ============================================================================
// The transcript store is a single storage.local MAP, and it has four writers:
// the job runner (running → done), the metadata backfill, the page's instant
// "running" card, and the Library's delete / clear-all. Each did its own
// get → mutate → set, which is a lost-update race — the same one the saved store
// was fixed for. Two jobs finishing near each other, or a card written while a
// transcript lands, and one write silently disappears.
//
// These drive the real background functions against a storage stub whose get/set
// actually take time, which is what makes the race observable at all.
// ============================================================================

const data = {};

function chromeStub() {
  const node = () => {
    const fn = () => Promise.resolve();
    return new Proxy(fn, {
      get(target, prop) {
        if (prop === "then") return undefined; // never look like a thenable
        if (!(prop in target)) target[prop] = node();
        return target[prop];
      },
      apply: () => Promise.resolve(),
    });
  };
  const stub = node();
  // A real map behind a slow, asynchronous get/set — a synchronous stub would
  // serialize the writers for free and hide the very bug under test.
  stub.storage.local.get = (key) =>
    new Promise((r) =>
      setTimeout(() => {
        const keys = typeof key === "string" ? [key] : Array.isArray(key) ? key : Object.keys(key || {});
        const out = {};
        for (const k of keys) if (k in data) out[k] = structuredClone(data[k]);
        r(out);
      }, 5),
    );
  stub.storage.local.set = (obj) =>
    new Promise((r) =>
      setTimeout(() => {
        Object.assign(data, structuredClone(obj));
        r();
      }, 5),
    );
  return stub;
}

let putTranscript, removeTranscripts, sweepOrphanedTranscripts, transcribeForAnalysis; // the last: private build only

beforeAll(async () => {
  vi.stubGlobal("chrome", chromeStub());
  ({ putTranscript, removeTranscripts, sweepOrphanedTranscripts, transcribeForAnalysis } = await import("./background.js"));
});
beforeEach(() => {
  for (const k of Object.keys(data)) delete data[k];
});

const transcripts = () => data.fbw_transcripts || {};

describe("transcript store writes", () => {
  it("keeps both records when two jobs write at the same time", async () => {
    await Promise.all([
      putTranscript("A", { status: "done", text: "alpha" }),
      putTranscript("B", { status: "done", text: "beta" }),
    ]);
    expect(transcripts().A?.text).toBe("alpha");
    expect(transcripts().B?.text).toBe("beta");
  });

  it("does not lose a finished transcript to a concurrent metadata patch", async () => {
    data.fbw_transcripts = { A: { videoId: "A", status: "running" } };
    await Promise.all([
      putTranscript("A", { status: "done", text: "the transcript" }),
      putTranscript("A", { counts: { like: "8,1 mil" } }),
    ]);
    expect(transcripts().A.text).toBe("the transcript");
    expect(transcripts().A.counts).toEqual({ like: "8,1 mil" });
  });

  // A patch's null normally means "I didn't see it", so it can never erase. The
  // caption path needs the opposite for ONE field: it knows the record's stored
  // language (from an earlier Whisper run) does not describe the subtitle track it
  // is about to save, and inheriting it would mislabel the transcript.
  it("lets a writer clear a field it must not inherit", async () => {
    data.fbw_transcripts = { A: { videoId: "A", language: "br", author: { name: "x" } } };
    await putTranscript("A", { source: "caption", language: null }, { clear: ["language"] });
    expect(transcripts().A.language).toBe(null);
    expect(transcripts().A.author).toEqual({ name: "x" }); // everything else untouched
  });

  it("still refuses to erase a field when no writer asked to clear it", async () => {
    data.fbw_transcripts = { A: { videoId: "A", language: "en", counts: { like: 3 } } };
    await putTranscript("A", { status: "done", language: null, counts: null });
    expect(transcripts().A.language).toBe("en");
    expect(transcripts().A.counts).toEqual({ like: 3 });
  });

  it("removes only the ids it was given", async () => {
    data.fbw_transcripts = { A: { videoId: "A" }, B: { videoId: "B" } };
    await removeTranscripts(["A"]);
    expect(Object.keys(transcripts())).toEqual(["B"]);
  });

  it("clears the whole store on request", async () => {
    data.fbw_transcripts = { A: { videoId: "A" }, B: { videoId: "B" } };
    await removeTranscripts({ all: true });
    expect(transcripts()).toEqual({});
  });

  it("does not drop a record written while a delete is in flight", async () => {
    data.fbw_transcripts = { A: { videoId: "A" }, B: { videoId: "B" } };
    await Promise.all([removeTranscripts(["A"]), putTranscript("C", { status: "running" })]);
    expect(Object.keys(transcripts()).sort()).toEqual(["B", "C"]);
  });
});

// A job lives in the service worker's memory. Reload the extension (or quit the
// browser) mid-job and its record said "running" forever.
describe("orphaned jobs after a worker restart", () => {
  it("files records left queued/running before boot as interrupted, and leaves live ones", async () => {
    const later = Date.now() + 60_000; // written after this worker booted: a live job
    data.fbw_transcripts = {
      A: { videoId: "A", status: "running", updatedAt: 1 },
      B: { videoId: "B", status: "queued", updatedAt: 1 },
      C: { videoId: "C", status: "running", updatedAt: later },
      D: { videoId: "D", status: "done", text: "ok", updatedAt: 1 },
    };
    await sweepOrphanedTranscripts();
    expect(transcripts().A.status).toBe("error");
    expect(transcripts().A.error).toMatch(/interrompida/);
    expect(transcripts().B.status).toBe("error");
    expect(transcripts().C.status).toBe("running");
    expect(transcripts().D.status).toBe("done");
  });

  it("settles the Library copy from the transcript when it finished, else as interrupted", async () => {
    data.fbw_transcripts = {
      A: { videoId: "A", status: "done", text: "final text", language: "en", updatedAt: 1 },
    };
    data.fbw_saved = {
      A: { videoId: "A", status: "running", caption: "post", updatedAt: 1 },
      B: { videoId: "B", status: "running", updatedAt: 1 },
      C: { videoId: "C", caption: "saved off a grid, never transcribed", updatedAt: 1 },
    };
    await sweepOrphanedTranscripts();
    expect(data.fbw_saved.A).toMatchObject({ status: "done", text: "final text", language: "en", caption: "post" });
    expect(data.fbw_saved.B.status).toBe("error");
    expect(data.fbw_saved.C.status).toBeUndefined();
  });
});

// @private
describe("the analysis' transcription", () => {
  // Before 1.14.1 the analysis' collection filed transcripts with no author,
  // picture, numbers or date. One already done is completed, never redone.
  it("completes a finished transcript that lacks its author and picture, without running Whisper again", async () => {
    data.fbw_transcripts = { DegENSFMsUy: { videoId: "DegENSFMsUy", status: "done", text: "Keep your mouth shut.", chunks: [], author: { name: null, url: null }, thumb: null, updatedAt: 1 } };
    const meta = { author: { name: "claire_mayaus", url: "/claire_mayaus/" }, counts: { like: 42238, comment: 14798, views: 1094798, share: null }, takenAt: 1792037451 };
    const out = await transcribeForAnalysis({ code: "DegENSFMsUy", mediaUrl: "https://cdn/v.mp4", durationS: 91, caption: null, meta });
    expect(out).toMatchObject({ status: "done", text: "Keep your mouth shut." });
    expect(transcripts().DegENSFMsUy).toMatchObject({ status: "done", author: { name: "claire_mayaus", url: "/claire_mayaus/" }, counts: { like: 42238, views: 1094798 }, takenAt: 1792037451 });
  });

  it("reads a TikTok video's own caption file and files it as a TikTok transcript (socialMate 1.33)", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url) => (String(url).includes("caption.vtt")
      ? { ok: true, status: 200, text: async () => "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nRepeat these affirmations" }
      : { ok: false, status: 404, json: async () => ({}), text: async () => "" })));
    const out = await transcribeForAnalysis({ pk: "7702419881362230550", platform: "tiktok", mediaUrl: "https://v16-webapp-prime.tiktok.com/v.mp4",
      captionUrl: "https://v16-webapp-prime.tiktok.com/caption.vtt", captionLang: "eng-US", durationS: 169, caption: "Manifest",
      sourceUrl: "https://www.tiktok.com/@happymindmentor/video/7702419881362230550", meta: { author: { name: "happymindmentor" } } });
    expect(out).toMatchObject({ status: "done", text: "Repeat these affirmations", source: "caption" });
    expect(transcripts()["7702419881362230550"]).toMatchObject({ platform: "tiktok", author: { name: "happymindmentor" },
      sourceUrl: "https://www.tiktok.com/@happymindmentor/video/7702419881362230550" });
    vi.unstubAllGlobals();
    vi.stubGlobal("chrome", chromeStub());
  });

  describe("with the engine picked in Opções → Transcrição", () => {
    const sent = [];
    const hubAnswer = {
      success: true, source: "assemblyai", text: "Keep going.", language: "en",
      chunks: [{ text: "Keep going.", timestamp: [0, 1.2] }],
      words: [{ text: "Keep", start: 0, end: 0.5, confidence: 0.99 }, { text: "going.", start: 0.5, end: 1.2, confidence: 0.97 }],
    };
    const whisperAnswer = { success: true, text: "Keep going.", chunks: [{ text: "Keep going.", timestamp: [0, 1.2] }] };
    const stubOffscreen = (answer) => {
      sent.length = 0;
      chrome.runtime.sendMessage = async (msg) => {
        sent.push(msg);
        return msg.action === "transcribeFromAudioUrl" ? answer : undefined;
      };
    };
    const run = (code) => transcribeForAnalysis({ code, mediaUrl: "https://cdn/v.mp4", durationS: 5, caption: null });

    it("defaults to AssemblyAI through the hub when the hub is set up, and files its words", async () => {
      data.fbw_sync = { enabled: true, url: "https://hub.test", token: "tok" };
      stubOffscreen(hubAnswer);
      const out = await run("AAI1");
      expect(sent[0].stt).toEqual({ hub: { enabled: true, url: "https://hub.test", token: "tok" }, language: "en" });
      expect(out).toMatchObject({ status: "done", text: "Keep going.", source: "assemblyai" });
      expect(transcripts().AAI1).toMatchObject({
        status: "done", source: "assemblyai", language: "en", repetitionPenalty: null,
        chunks: hubAnswer.chunks, words: hubAnswer.words,
      });
    });

    it("runs Whisper (no hub in the message) when Whisper is picked, dropping an earlier run's words", async () => {
      data.fbw_sync = { enabled: true, url: "https://hub.test", token: "tok" };
      data.fbw_stt_engine = "whisper";
      data.fbw_transcripts = { W1: { videoId: "W1", status: "error", source: "assemblyai", words: [{ text: "x", start: 0, end: 1 }], updatedAt: Date.now() } };
      stubOffscreen(whisperAnswer);
      await run("W1");
      expect(sent[0].stt).toBeUndefined();
      expect(transcripts().W1).toMatchObject({ status: "done", source: "whisper", text: "Keep going.", language: "en" });
      expect(transcripts().W1.words).toBeNull();
    });

    it("fails with the reason, never falling back to Whisper, when AssemblyAI is picked with no hub", async () => {
      data.fbw_stt_engine = "assemblyai";
      stubOffscreen(whisperAnswer);
      const out = await run("NOHUB");
      expect(out).toEqual({ status: "failed" });
      expect(sent.some((m) => m.action === "transcribeFromAudioUrl")).toBe(false);
      expect(transcripts().NOHUB).toMatchObject({ status: "error", error: expect.stringMatching(/AssemblyAI precisa do hub/) });
    });
  });
});
// @end-private
