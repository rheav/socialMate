import { describe, it, expect, vi } from "vitest";
import { assemblyTranscript, encodeWav, resolveSttEngine } from "./sttEngine.js";
import { postStt } from "./syncClient.js";

describe("resolveSttEngine", () => {
  it("defaults to AssemblyAI only when the hub is configured", () => {
    expect(resolveSttEngine(undefined, true)).toBe("assemblyai");
    expect(resolveSttEngine(null, false)).toBe("whisper");
    expect(resolveSttEngine("bogus", true)).toBe("assemblyai");
  });

  it("keeps an explicit pick, even AssemblyAI without a hub (the job then fails, no fallback)", () => {
    expect(resolveSttEngine("whisper", true)).toBe("whisper");
    expect(resolveSttEngine("assemblyai", false)).toBe("assemblyai");
  });
});

describe("encodeWav", () => {
  it("writes a 16 kHz mono PCM16 header and clamped little-endian samples", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2, 0.5]), 16000);
    const v = new DataView(wav.buffer);
    const str = (at, n) => String.fromCharCode(...wav.slice(at, at + n));
    expect(wav.length).toBe(44 + 5 * 2);
    expect(str(0, 4)).toBe("RIFF");
    expect(v.getUint32(4, true)).toBe(36 + 10);
    expect(str(8, 8)).toBe("WAVEfmt ");
    expect(v.getUint16(20, true)).toBe(1); // PCM
    expect(v.getUint16(22, true)).toBe(1); // mono
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(28, true)).toBe(32000);
    expect(v.getUint16(34, true)).toBe(16);
    expect(str(36, 4)).toBe("data");
    expect(v.getUint32(40, true)).toBe(10);
    expect([0, 1, 2, 3, 4].map((i) => v.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32768, 32767, 16383]);
  });
});

const HUB = { enabled: true, url: "https://hub.test/", token: "tok" };
const ANSWER = {
  text: "Oi  gente. Tudo bem?",
  words: [
    { text: "Oi", start: 0.1, end: 0.3, confidence: 0.98 },
    { text: "gente.", start: 0.3, end: 0.7, confidence: 0.9 },
  ],
  chunks: [
    { text: " Oi gente. ", timestamp: [0.1, 0.7] },
    { text: "Tudo bem?", timestamp: [0.9, 1.4] },
    { text: "  ", timestamp: [1.5, 1.6] },
  ],
  language: "pt",
  source: "assemblyai",
};

describe("assemblyTranscript", () => {
  it("maps the hub's answer to the fbw_transcripts fields (same chunks shape as Whisper, plus words)", () => {
    expect(assemblyTranscript(ANSWER)).toEqual({
      text: "Oi gente. Tudo bem?",
      chunks: [
        { text: "Oi gente.", timestamp: [0.1, 0.7] },
        { text: "Tudo bem?", timestamp: [0.9, 1.4] },
      ],
      words: [
        { text: "Oi", start: 0.1, end: 0.3, confidence: 0.98 },
        { text: "gente.", start: 0.3, end: 0.7, confidence: 0.9 },
      ],
      language: "br",
    });
  });

  it("builds the text from the chunks when the hub sends none, and labels other languages null", () => {
    const out = assemblyTranscript({ chunks: [{ text: "Bonjour", timestamp: [0, 1] }], language: "fr" });
    expect(out).toMatchObject({ text: "Bonjour", words: [], language: null });
    expect(assemblyTranscript({})).toEqual({ text: "", chunks: [], words: [], language: null });
  });
});

describe("postStt", () => {
  it("POSTs the WAV with the token and language, and answers the hub's JSON", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => ANSWER }));
    const wav = encodeWav(new Float32Array(4));
    const out = await postStt(HUB, wav, "pt", { fetchImpl });
    expect(out).toBe(ANSWER);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://hub.test/api/sync/stt?language=pt");
    expect(init).toMatchObject({ method: "POST", body: wav, headers: { "X-Sync-Token": "tok", "Content-Type": "audio/wav" } });
  });

  it("omits the language for auto", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => ANSWER }));
    await postStt(HUB, new Uint8Array(44), null, { fetchImpl });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://hub.test/api/sync/stt");
  });

  it("throws the hub's error message on a non-2xx answer", async () => {
    const fetchImpl = async () => ({ ok: false, status: 502, json: async () => ({ error: "assemblyai upload failed" }) });
    await expect(postStt(HUB, new Uint8Array(44), "en", { fetchImpl })).rejects.toThrow("AssemblyAI: assemblyai upload failed");
    const noJson = async () => ({ ok: false, status: 401, json: async () => { throw new Error("html"); } });
    await expect(postStt(HUB, new Uint8Array(44), "en", { fetchImpl: noJson })).rejects.toMatchObject({ status: 401, message: "AssemblyAI: hub HTTP 401" });
  });
});
