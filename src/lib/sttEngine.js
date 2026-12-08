// Which engine transcribes a video (Opções → Transcrição, private build only).
//
//   assemblyai  the offscreen document still decodes the audio to 16 kHz mono PCM,
//               wraps it as WAV and sends it to the hub (POST /api/sync/stt), which
//               holds the AssemblyAI key. The default whenever the hub is set up.
//   whisper     whisper-base in the offscreen worker, as before. The default when
//               there is no hub, and the only engine of the public build.
//
// No silent fallback: an AssemblyAI failure is filed as the job's error, and the
// user switches the engine here if they want Whisper.
import { captionTrackLanguage } from "./transcriptionLanguage.js";

export const STT_ENGINE_KEY = "fbw_stt_engine"; // "assemblyai" | "whisper" (absent = default)
export const STT_ENGINES = ["assemblyai", "whisper"];

/** The engine a job runs with. Only an unset/unknown value depends on the hub. */
export function resolveSttEngine(stored, hubConfigured) {
  if (STT_ENGINES.includes(stored)) return stored;
  return hubConfigured ? "assemblyai" : "whisper";
}

/** 16-bit PCM WAV (mono) from Float32 samples in [-1, 1]. */
export function encodeWav(samples, sampleRate = 16000) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const ascii = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  ascii(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  ascii(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

/**
 * The hub's answer as the fields a transcript record stores: the same
 * `{ text, chunks: [{ text, timestamp: [a, b] }] }` Whisper files, plus the words
 * and the language AssemblyAI heard (our br/en/es, null when it is none of them).
 */
export function assemblyTranscript(res) {
  const chunks = (Array.isArray(res?.chunks) ? res.chunks : [])
    .map((c) => ({ text: String(c?.text || "").replace(/\s+/g, " ").trim(), timestamp: c?.timestamp }))
    .filter((c) => c.text && Array.isArray(c.timestamp));
  const words = (Array.isArray(res?.words) ? res.words : []).map((w) => ({
    text: String(w?.text ?? ""), start: Number(w?.start) || 0, end: Number(w?.end) || 0,
    ...(typeof w?.confidence === "number" ? { confidence: w.confidence } : {}),
  }));
  const text = String(res?.text || "").replace(/\s+/g, " ").trim() || chunks.map((c) => c.text).join(" ");
  return { text, chunks, words, language: captionTrackLanguage(res?.language) };
}
