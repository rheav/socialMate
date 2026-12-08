import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Moon, Sun, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import useStoredFlag from "@/lib/useStoredFlag";
import { useSpyPrefs } from "@/lib/useSpy";
import { IG_SPY_LIMIT, IG_SPY_LIMIT_MAX } from "@/lib/spyStore";
// @private
import { Cloud, Cpu } from "lucide-react";
import { useSyncSettings } from "@/lib/useSyncSettings";
import { isSyncConfigured } from "@/lib/syncClient";
import { STT_ENGINE_KEY, resolveSttEngine } from "@/lib/sttEngine";
import { useIgDestinations } from "@/lib/useIgDestinations";
// @end-private
import {
  TRANSCRIPT_CAP_KEY,
  TRANSCRIPT_CAP_OPTIONS,
  normalizeTranscriptCap,
  readTranscriptCap,
  writeTranscriptCap,
} from "@/lib/transcriptCap";
import { TX_LANG_OPTIONS } from "@/lib/shared/txLang.js";
import { RAIL_STYLE_KEY, railStyleOf } from "@/lib/shared/railTheme.js";
import { CARD_POS_KEYS } from "@/lib/shared/cardDrag.js";
import { Button } from "@/components/ui/button";
import {
  TRANSCRIPT_LANGUAGE_KEY,
  normalizeTranscriptLanguage,
  readStoredTranscriptLanguage,
  writeStoredTranscriptLanguage,
} from "@/lib/transcriptionLanguage";
import { TX_PENALTY_KEY, TX_PENALTY_VALUES, normalizeTxPenalty, readStoredTxPenalty, writeStoredTxPenalty } from "@/lib/txPenalty";
import { DL_PREFS_KEY, DEFAULT_DL_PREFS, normalizeDlPrefs, setDownloadPrefs } from "@/lib/downloadPath";
import { Input } from "@/components/ui/input";

// Opções — one place for every setting that is about the PANEL rather than about
// a running job. Before this the settings were spread over the surfaces that
// happened to need them: the theme lived in the header, the page-overlay switches
// in each Sort tool's toolbar, the transcription language in the Arquivo tab, and
// Pinterest's overlay had no switch at all — it could only be changed by editing
// storage. So "where do I turn that off" had a different answer every time.
//
// What does NOT belong here: the warmer's gear (ritmo, limites, captura
// automática). Those configure the session you are about to run, they live in the
// form that runs it, and they are meaningless while the warmer is hidden.
//
// A modal rather than a dropdown: the panel is 260-400px wide, and a dropdown
// wide enough for three sections would hang off its own edge (the warmer's gear
// already has to cap its width to the viewport). The modal owns the panel while
// it is open, which is also what makes it a fine home for settings you visit
// rarely and then leave alone.
export default function OptionsModal({ open, onClose, prefs, setPrefs, theme, setTheme }) {
  const cardRef = useRef(null);
  const closeRef = useRef(null);
  const [igOverlay, setIgOverlay] = useStoredFlag("sw_ig_overlay");
  const [ttOverlay, setTtOverlay] = useStoredFlag("sw_tt_overlay");
  const [pinOverlay, setPinOverlay] = useStoredFlag("sw_pin_overlay");

  // Escape closes; the listener only exists while the modal does.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // The close button takes focus on open, so Tab starts inside the dialog and
  // Enter/Space dismisses it without reaching for the mouse.
  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px]"
      // Only a press that both starts AND ends on the backdrop closes it — a drag
      // that began on a switch and released outside must not dismiss the dialog.
      onMouseDown={(e) => {
        if (!cardRef.current?.contains(e.target)) onClose();
      }}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="Opções"
        className="sw-pop my-8 w-full max-w-sm rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Opções</h2>
          <button
            ref={closeRef}
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar"
            className="sw-hoverable grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="max-h-[70vh] overflow-y-auto px-4 py-3">
          <Section title="Painel">
            {/* @private */}
            <Row
              id="opt-show-warm"
              label="Mostrar Aquecer"
              hint="Esconde a aba do aquecedor. Nada é apagado: sessões, ritmo e limites continuam salvos e voltam ao religar."
              checked={prefs.showWarm !== false}
              onChange={(v) => setPrefs((p) => ({ ...p, showWarm: v }))}
            />
            {/* @end-private */}
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-sm text-foreground">Tema</span>
              <Choice
                value={theme}
                onChange={setTheme}
                options={[
                  { value: "light", label: "Claro", Icon: Sun },
                  { value: "dark", label: "Escuro", Icon: Moon },
                ]}
              />
            </div>
          </Section>

          <Section
            title="Sobreposições nas páginas"
            hint="Os selos de estatísticas e os botões (salvar, baixar, transcrever) desenhados sobre os posts da própria rede."
          >
            <Row
              id="opt-ovl-ig"
              label="Instagram"
              checked={igOverlay}
              onChange={setIgOverlay}
            />
            <Row id="opt-ovl-tt" label="TikTok" checked={ttOverlay} onChange={setTtOverlay} />
            <Row
              id="opt-ovl-pin"
              label="Pinterest"
              checked={pinOverlay}
              onChange={setPinOverlay}
            />
            <RailStylePicker />
            <CardPositionReset />
          </Section>

          <DownloadsSection />

          <ArchiveSection />

          {/* @private */}
          <HubSection />

          <IgDestinationsSection />
          {/* @end-private */}
          {/* @public */}
          <SpySection />
          {/* @end-public */}

          <Section
            title="Transcrição"
            hint="Idioma das PRÓXIMAS transcrições. As já feitas guardam o idioma com que foram geradas."
            noBorder
          >
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-sm text-foreground">Idioma padrão</span>
              <TxLanguageChoice />
            </div>
            {/* @private */}
            <TxEngineSetting />
            {/* @end-private */}
            <TxPenaltySetting />
          </Section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Section({ title, hint, children, noBorder }) {
  return (
    <section className={noBorder ? "py-3" : "border-b border-border py-3"}>
      <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-fg/45">
        {title}
      </h3>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
      <div className="mt-2 space-y-1">{children}</div>
    </section>
  );
}

function Row({ id, label, hint, checked, onChange }) {
  return (
    <div className="py-0.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="min-w-0 cursor-pointer text-sm text-foreground">
          {label}
        </Label>
        <Switch id={id} className="shrink-0" checked={checked} onCheckedChange={onChange} />
      </div>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

// A whole number typed and saved on blur/Enter; the owner's value is clamped by
// `save`'s caller and shown back as stored.
export function NumberRow({ id, label, hint, value, min, max, onSave }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  const commit = () => {
    const n = Math.round(Number(draft));
    if (!Number.isFinite(n) || n < min) { setDraft(String(value)); return; }
    if (Math.min(n, max) !== value) onSave(Math.min(n, max));
    else setDraft(String(value));
  };
  // Escape or a click outside closes the modal with no blur: keep what was typed.
  const commitRef = useRef(commit);
  commitRef.current = commit;
  useEffect(() => () => commitRef.current(), []);
  return (
    <div className="py-0.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="min-w-0 text-sm text-foreground">{label}</Label>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="w-16 shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-right text-sm tabular-nums text-foreground outline-none focus:border-primary"
        />
      </div>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

// How the page rails look on every platform (railTheme.js). A picture of each
// instead of a name: "cartão" and "faixa" mean nothing until you have seen them.
// The pages follow the stored value live, so a pick shows on an open tab at once.
const RAIL_STYLE_CHOICES = [
  { value: "cartao", label: "Cartão", hint: "Números num cartão; botões sempre à vista" },
  { value: "faixa", label: "Faixa", hint: "Números direto na foto; botões ao passar o mouse" },
];
function RailStylePicker() {
  const [style, setStyle] = useState("cartao");
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    let dead = false;
    chrome.storage.local
      .get(RAIL_STYLE_KEY)
      .then((r) => { if (!dead) setStyle(railStyleOf(r?.[RAIL_STYLE_KEY])); })
      .catch(() => {});
    const onCh = (changes, area) => {
      if (area === "local" && changes[RAIL_STYLE_KEY]) setStyle(railStyleOf(changes[RAIL_STYLE_KEY].newValue));
    };
    chrome.storage.onChanged?.addListener(onCh);
    return () => {
      dead = true;
      chrome.storage.onChanged?.removeListener(onCh);
    };
  }, []);
  const pick = (v) => {
    setStyle(v);
    chrome?.storage?.local?.set({ [RAIL_STYLE_KEY]: v }).catch(() => {});
  };
  return (
    <div className="pt-2 pb-1">
      <span className="text-sm text-foreground">Estilo</span>
      <div role="radiogroup" aria-label="Estilo das sobreposições" className="mt-2 grid grid-cols-2 gap-2">
        {RAIL_STYLE_CHOICES.map(({ value, label, hint }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={style === value}
            onClick={() => pick(value)}
            className={
              "sw-hoverable rounded-xl border p-1.5 text-left transition-colors " +
              (style === value ? "border-primary bg-primary/10" : "border-border hover:bg-accent")
            }
          >
            <RailPreview kind={value} />
            <span className="mt-1.5 block px-0.5 text-xs font-semibold text-foreground">{label}</span>
            <span className="block px-0.5 text-[10.5px] leading-snug text-muted-foreground">{hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Every platform's player card back to its own default spot. The pages follow the
// removal live (each listens to its CARD_POS_KEYS entry).
function CardPositionReset() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(t);
  }, [done]);
  const reset = () => {
    chrome?.storage?.local?.remove(Object.values(CARD_POS_KEYS)).then(() => setDone(true)).catch(() => {});
  };
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-foreground">Posição do card</span>
        <Button variant="outline" size="sm" className="shrink-0" onClick={reset} disabled={done} aria-live="polite">
          {done ? "Restaurado" : "Voltar ao padrão"}
        </Button>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        Arraste o card de números no player (TikTok, Instagram, Facebook); cada rede guarda o seu lugar.
      </p>
    </div>
  );
}

// A grid tile in miniature: the button capsule on the left and the numbers in the
// chosen style. Always dark, like the pages it stands for.
function RailPreview({ kind }) {
  const glass = { background: "rgba(34,39,50,.86)", border: "1px solid rgba(217,224,238,.16)" };
  const bar = (w, color, h = 3) => <span className="block rounded-full" style={{ width: w, height: h, background: color }} />;
  return (
    <div
      aria-hidden="true"
      className="relative h-[88px] overflow-hidden rounded-lg"
      style={{
        background:
          "radial-gradient(42% 58% at 58% 40%, #c9a28c 0%, #8d6a5a 45%, transparent 75%), linear-gradient(165deg, #5d6b85 0%, #2a2f3c 72%)",
      }}
    >
      <div
        className="absolute left-1.5 top-1.5 flex flex-col gap-[3px] rounded-[7px] p-[3px]"
        style={{ ...glass, opacity: kind === "faixa" ? 0.35 : 1 }}
      >
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="block size-[7px] rounded-[2px] bg-white/85" />
        ))}
        <span className="block h-px bg-white/25" />
        <span className="block size-[7px] rounded-[2px]" style={{ background: "#8ecae6" }} />
      </div>
      {kind === "cartao" ? (
        <div className="absolute bottom-1.5 right-1.5 rounded-[6px] px-1.5 py-1" style={glass}>
          <div className="flex items-center gap-1">
            {bar(20, "rgba(255,255,255,.92)", 5)}
            {bar(12, "#f2cf94", 5)}
          </div>
          <div className="mt-1 grid grid-cols-2 gap-x-1.5 gap-y-[3px]">
            {[0, 1, 2, 3].map((i) => (
              <span key={i}>{bar(13, "rgba(255,255,255,.5)")}</span>
            ))}
          </div>
        </div>
      ) : (
        <div
          className="absolute inset-x-0 bottom-0 px-1.5 pb-1.5 pt-6"
          style={{ background: "linear-gradient(to top, rgba(10,12,18,.88), rgba(10,12,18,.5) 55%, transparent)" }}
        >
          <div className="flex items-center gap-1">
            {bar(28, "rgba(255,255,255,.95)", 7)}
            {bar(12, "#f2cf94", 5)}
          </div>
          <div className="mt-1 flex gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i}>{bar(13, "rgba(255,255,255,.6)")}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Small segmented picker for the settings that are a choice, not a switch.
function Choice({ value, onChange, options }) {
  return (
    <div className="flex flex-none items-center gap-0.5 rounded-md border border-border p-0.5">
      {options.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          title={label}
          className={
            value === v
              ? "flex items-center gap-1 rounded-[4px] bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground"
              : "flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
          }
        >
          {Icon && <Icon className="size-3" />}
          {label}
        </button>
      ))}
    </div>
  );
}

// The same stored key the Arquivo tab and the on-page Transcrever menus write,
// so a change here IS a change there (and vice versa, while this is open).
function TxLanguageChoice() {
  const [lang, setLang] = useState(null);
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    readStoredTranscriptLanguage().then(setLang).catch(() => {});
    const onCh = (c, area) => {
      if (area === "local" && c[TRANSCRIPT_LANGUAGE_KEY])
        setLang(normalizeTranscriptLanguage(c[TRANSCRIPT_LANGUAGE_KEY].newValue));
    };
    chrome.storage.onChanged?.addListener(onCh);
    return () => chrome.storage.onChanged?.removeListener(onCh);
  }, []);
  if (lang === null) return null;
  return (
    <Choice
      value={lang}
      onChange={(v) => writeStoredTranscriptLanguage(v).then(setLang)}
      options={TX_LANG_OPTIONS.map((o) => ({ value: o.value, label: o.short }))}
    />
  );
}

// Whisper's repetition penalty (lib/txPenalty.js). Read by the background at the
// start of each job, so a change applies from the next transcription on; the
// value used is filed on the transcript and shown in the acervo's record details.
function TxPenaltySetting() {
  const [setting, setSetting] = useState(null);
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    readStoredTxPenalty().then(setSetting).catch(() => {});
    const onCh = (c, area) => {
      if (area === "local" && c[TX_PENALTY_KEY]) setSetting(normalizeTxPenalty(c[TX_PENALTY_KEY].newValue));
    };
    chrome.storage.onChanged?.addListener(onCh);
    return () => chrome.storage.onChanged?.removeListener(onCh);
  }, []);
  if (setting === null) return null;
  const update = (patch) => writeStoredTxPenalty(patch).then(setSetting);
  return (
    <>
      <Row
        id="opt-tx-penalty"
        label="Penalidade de repetição"
        hint="Evita que o Whisper entre em loop em silêncio ou música, mas o faz pular palavras que se repetem de verdade. Num teste, 1.1 errou 28 de 180 palavras e cortou o fim; desligada, nenhuma."
        checked={setting.enabled}
        onChange={(v) => update({ enabled: v })}
      />
      {setting.enabled && (
        <div className="flex items-center justify-between gap-3 py-1.5">
          <span className="text-sm text-foreground">Intensidade</span>
          <Choice
            value={setting.value}
            onChange={(v) => update({ value: v })}
            options={TX_PENALTY_VALUES.map((v) => ({ value: v, label: String(v) }))}
          />
        </div>
      )}
    </>
  );
}

// @private
// Which engine transcribes (lib/sttEngine.js), read by the background when each
// job starts. Unset follows the hub: AssemblyAI when it is configured, Whisper
// otherwise. Picking AssemblyAI with no hub makes the next job fail with that
// reason; it never falls back to Whisper by itself.
function TxEngineSetting() {
  const { settings, ready } = useSyncSettings();
  const [stored, setStored] = useState(undefined);
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    chrome.storage.local.get(STT_ENGINE_KEY).then((r) => setStored(r[STT_ENGINE_KEY] ?? null)).catch(() => {});
    const onCh = (c, area) => {
      if (area === "local" && STT_ENGINE_KEY in c) setStored(c[STT_ENGINE_KEY].newValue ?? null);
    };
    chrome.storage.onChanged?.addListener(onCh);
    return () => chrome.storage.onChanged?.removeListener(onCh);
  }, []);
  if (!ready || stored === undefined) return null;
  const hub = isSyncConfigured(settings);
  const engine = resolveSttEngine(stored, hub);
  const pick = (v) => chrome.storage.local.set({ [STT_ENGINE_KEY]: v }).then(() => setStored(v));
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-foreground">Motor</span>
        <Choice
          value={engine}
          onChange={pick}
          options={[
            { value: "assemblyai", label: "AssemblyAI", Icon: Cloud },
            { value: "whisper", label: "Whisper local", Icon: Cpu },
          ]}
        />
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        {engine === "assemblyai"
          ? hub
            ? "O áudio vai ao hub, que transcreve com a AssemblyAI. Se falhar, o erro aparece no card; troque para Whisper local se quiser."
            : "A AssemblyAI passa pelo hub, que não está configurado (Acervo): as transcrições vão falhar até configurar ou trocar para Whisper local."
          : "Whisper roda neste computador, sem enviar o áudio para fora."}
      </p>
    </div>
  );
}
// @end-private

// @public
// ---- Spy ----
// The Instagram budget; the routines switch is at the top of the Spy tab. Readings stay in this browser.
function SpySection() {
  const [, , spyIgLimit, saveSpyIgLimit] = useSpyPrefs();
  const [error, setError] = useState(null);
  const failed = () => setError("Não consegui salvar essa opção.");
  return (
    <Section title="Spy" hint="Perfis salvos na área Spy. As leituras ficam só neste navegador.">
      <NumberRow
        id="opt-spy-ig-limit"
        label="Leituras do Instagram por dia"
        hint={`Cada leitura abre a página de um perfil numa aba em segundo plano, uma a cada 20–40 s, e vale para a passada diária, o “Medir agora” e o medir de um perfil (as rotinas ligam no topo da aba Spy). O Instagram não publica um limite: mais leituras aumentam o risco de verificação ou bloqueio temporário da conta. Padrão ${IG_SPY_LIMIT}, máximo ${IG_SPY_LIMIT_MAX}.`}
        value={spyIgLimit}
        min={1}
        max={IG_SPY_LIMIT_MAX}
        onSave={(v) => saveSpyIgLimit(v).catch(failed)}
      />
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </Section>
  );
}
// @end-public

// @private
// ---- Acervo (hub) ----
// The local Arquivo is capped on purpose (20 transcrições, 300 salvos), so the
// hub is where the history actually lives. Three controls, in the order someone
// sets them up: where, the key, and then the switch — with "testar" between the
// key and the switch because a token typed wrong is the only failure that looks
// exactly like everything working.
function HubSection() {
  const { settings, state, ready, save, ensureHost, ping, syncAll } = useSyncSettings();
  const [, , spyIgLimit, saveSpyIgLimit] = useSpyPrefs();
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);

  if (!ready) return null;

  const run = async (kind, fn) => {
    setBusy(kind);
    setResult(null);
    try {
      setResult(await fn());
    } catch (e) {
      setResult({ ok: false, error: String(e?.message || e) });
    } finally {
      setBusy(null);
    }
  };

  const test = () =>
    run("ping", async () => {
      // The permission has to be asked for from this click; see useSyncSettings.
      if (!(await ensureHost(settings.url))) return { ok: false, error: "permissão negada para esse endereço" };
      const r = await ping();
      return r?.ok
        ? { ok: true, note: `${r.counts?.transcripts ?? 0} transcrições e ${r.counts?.saved ?? 0} salvos no acervo` }
        : { ok: false, error: r?.status === 401 ? "token recusado" : r?.error || "sem resposta" };
    });

  const pushAll = () =>
    run("all", async () => {
      if (!(await ensureHost(settings.url))) return { ok: false, error: "permissão negada para esse endereço" };
      const r = await syncAll();
      return r?.ok ? { ok: true, note: `${r.sent ?? 0} registros enviados` } : { ok: false, error: r?.error || "falhou" };
    });

  return (
    <Section
      title="Acervo (backend)"
      hint="O Arquivo local é limitado — 20 transcrições e 300 salvos, e cada um carrega a miniatura. O acervo guarda tudo: nada expira, 'limpar tudo' não chega lá e sobrevive a reinstalar a extensão. O envio é só de ida; apagar aqui não apaga lá."
    >
      <label className="block py-1">
        <span className="text-[11px] text-muted-foreground">Endereço</span>
        <input
          value={settings.url}
          onChange={(e) => save({ url: e.target.value })}
          placeholder="https://socialmate.rheav.dev"
          spellCheck={false}
          className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:border-primary"
        />
      </label>
      <label className="block py-1">
        <span className="text-[11px] text-muted-foreground">Token de sincronização</span>
        <input
          type="password"
          value={settings.token}
          onChange={(e) => save({ token: e.target.value })}
          placeholder="SYNC_TOKEN do servidor"
          spellCheck={false}
          className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:border-primary"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2 py-1.5">
        <button
          onClick={test}
          disabled={busy != null || !settings.url || !settings.token}
          className="sw-hoverable flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          <Cloud className="size-3" /> {busy === "ping" ? "testando…" : "testar conexão"}
        </button>
        <button
          onClick={pushAll}
          disabled={busy != null || !settings.enabled}
          title={settings.enabled ? "Enviar tudo o que já está no Arquivo" : "Ligue o envio automático primeiro"}
          className="sw-hoverable rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          {busy === "all" ? "enviando…" : "sincronizar tudo"}
        </button>
      </div>

      <Row
        id="opt-sync-enabled"
        label="Enviar automaticamente"
        hint="Cada transcrição e cada vídeo salvo sobem para o acervo logo depois de serem gravados aqui."
        checked={settings.enabled}
        onChange={(v) => save({ enabled: v })}
      />

      <NumberRow
        id="opt-spy-ig-limit"
        label="Leituras do Instagram por dia"
        hint={`Cada leitura abre a página de um perfil numa aba em segundo plano, uma a cada 20–40 s, e vale para a passada diária, o “Medir agora” e o medir de um perfil (as rotinas ligam no topo da aba Spy). O Instagram não publica um limite: mais leituras aumentam o risco de verificação ou bloqueio temporário da conta. Padrão ${IG_SPY_LIMIT}, máximo ${IG_SPY_LIMIT_MAX}.`}
        value={spyIgLimit}
        min={1}
        max={IG_SPY_LIMIT_MAX}
        onSave={(v) => saveSpyIgLimit(v).catch(() => setResult({ ok: false, error: "Não consegui salvar essa opção." }))}
      />

      {result && (
        <p className={result.ok ? "text-[11px] text-good" : "text-[11px] text-destructive"}>
          {result.ok ? result.note : result.error}
        </p>
      )}
      {!result && state?.error && <p className="text-[11px] text-destructive">último envio: {state.error}</p>}
      {!result && !state?.error && state?.lastOkAt && (
        <p className="text-[11px] text-muted-foreground">
          último envio: {new Date(state.lastOkAt).toLocaleString()} ({state.lastSent ?? 0} registros)
        </p>
      )}
    </Section>
  );
}

// ---- Instagram Scraper ----
// The research backend the old "IG Market Research Bridge" extension fed. Each
// destination is delivered on its own: one being down keeps its own pending
// list and never costs the other one anything.
const IG_DEST_LABEL = { local: "Local", prod: "Produção" };

function IgDestinationsSection() {
  const { settings, status, ready, save, ensureHost, test, flush } = useIgDestinations();
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState({});

  if (!ready) return null;

  const runTest = async (id) => {
    setBusy(id);
    setResult((r) => ({ ...r, [id]: null }));
    try {
      if (!(await ensureHost(settings[id].url))) {
        setResult((r) => ({ ...r, [id]: { ok: false, error: "permissão negada para esse endereço" } }));
        return;
      }
      const res = await test(id);
      setResult((r) => ({ ...r, [id]: res?.ok ? { ok: true, note: "conexão e token ok" } : { ok: false, error: res?.error || "falhou" } }));
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (id, on) => {
    // Turning a destination on is the click that may need its host permission.
    if (on && !(await ensureHost(settings[id].url))) {
      setResult((r) => ({ ...r, [id]: { ok: false, error: "permissão negada para esse endereço" } }));
      return;
    }
    save(id, { enabled: on });
  };

  return (
    <Section
      title="Instagram Scraper"
      hint="Posts, comentários e transcrições do Instagram que esta extensão captura vão também para o Instagram Scraper (o backend da antiga extensão IG Market Research Bridge). Cada destino recebe e confirma por conta própria."
    >
      {["local", "prod"].map((id) => {
        const d = settings[id];
        const st = status?.delivery?.[id] || {};
        const counts = status?.counts?.[id] || {};
        const presence = status?.presence?.find((p) => p.id === id);
        const res = result[id];
        return (
          <div key={id} className="rounded-lg border border-border px-2 py-1.5">
            <Row
              id={`opt-ig-${id}`}
              label={IG_DEST_LABEL[id]}
              hint={presence ? (presence.connected ? "conectado" : presence.authFailed ? "token recusado" : "desconectado") : null}
              checked={d.enabled}
              onChange={(v) => toggle(id, v)}
            />
            <label className="block py-1">
              <span className="text-[11px] text-muted-foreground">Endereço</span>
              <input
                value={d.url}
                onChange={(e) => save(id, { url: e.target.value })}
                placeholder={id === "local" ? "http://localhost:3001" : "https://…"}
                spellCheck={false}
                className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="block py-1">
              <span className="text-[11px] text-muted-foreground">Token</span>
              <input
                type="password"
                value={d.token}
                onChange={(e) => save(id, { token: e.target.value })}
                placeholder="INGEST_TOKEN do servidor"
                spellCheck={false}
                className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 py-1">
              <button
                onClick={() => runTest(id)}
                disabled={busy != null || !d.url || !d.token}
                className="sw-hoverable flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                <Cloud className="size-3" /> {busy === id ? "testando…" : "testar conexão"}
              </button>
              <span className="text-[11px] text-muted-foreground">
                {counts.pending ?? 0} pendentes{counts.rejected ? ` · ${counts.rejected} recusados` : ""}
              </span>
            </div>
            {res && <p className={res.ok ? "text-[11px] text-good" : "text-[11px] text-destructive"}>{res.ok ? res.note : res.error}</p>}
            {!res && st.full && (
              <p className="text-[11px] text-destructive">fila cheia: novas capturas não entram até este destino confirmar as pendentes</p>
            )}
            {!res && st.error && <p className="text-[11px] text-destructive">último envio: {st.error}</p>}
            {!res && !st.error && st.lastOkAt && (
              <p className="text-[11px] text-muted-foreground">
                último envio: {new Date(st.lastOkAt).toLocaleString()} ({st.lastSent ?? 0} itens)
              </p>
            )}
          </div>
        );
      })}
      <button
        onClick={() => flush()}
        className="sw-hoverable rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
      >
        enviar pendentes agora
      </button>
    </Section>
  );
}

// @end-private

// ---- Arquivo ----
// How many transcriptions to keep. It used to be 20, hard-coded, and the number
// was never the point: the store is one object re-serialized on every write,
// with a thumbnail inside every record, so the cap is what keeps a write cheap.
// Whose ceiling that should be is the user's call — so it is a setting, with the
// cost of "sem limite" stated instead of discovered.
// Where files land, and how many folders they land in.
//
// CHROME'S LIMIT, stated in the UI because it is not guessable: a download's path
// is always RELATIVE to the browser's own download directory. An extension cannot
// write to "/Users/…/Videos" — Chrome rejects an absolute path outright. So an
// empty field means the download directory itself, and moving that is a browser
// setting (chrome://settings/downloads).
function DownloadsSection() {
  const [prefs, setPrefsState] = useState(DEFAULT_DL_PREFS);
  // The field is a free-text path, so it is edited as a STRING and only
  // normalized on commit — normalizing per keystroke eats the "/" the moment you
  // type it, and you can never reach "pesquisa/instagram".
  const [draft, setDraft] = useState(DEFAULT_DL_PREFS.folder);

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    chrome.storage.local.get(DL_PREFS_KEY, (r) => {
      const next = normalizeDlPrefs(r && r[DL_PREFS_KEY]);
      setPrefsState(next);
      setDraft(next.folder);
    });
  }, []);

  const save = (patch) => {
    const next = normalizeDlPrefs({ ...prefs, ...patch });
    setPrefsState(next);
    setDraft(next.folder);
    // Write the cache in THIS context too: storage.onChanged does not fire for
    // the page that wrote it in every Chrome version, and the panel builds its
    // own spreadsheet/transcript/ZIP paths.
    setDownloadPrefs(next);
    chrome.storage?.local?.set?.({ [DL_PREFS_KEY]: next });
  };

  const shown = prefs.folder || "a pasta de downloads do navegador";
  const example = [prefs.folder, !prefs.folder || prefs.flat ? null : "videos", "ivymoontarot7-ig-DaBFBcgxZIi.mp4"]
    .filter(Boolean)
    .join("/");

  return (
    <Section
      title="Downloads"
      hint="Pasta dentro da pasta de downloads do navegador. Para mudar o disco, use chrome://settings/downloads — uma extensão não pode gravar fora dela."
    >
      <div className="py-1">
        <Label htmlFor="dl-folder" className="text-sm text-foreground">
          Pasta
        </Label>
        <Input
          id="dl-folder"
          value={draft}
          placeholder="vazio = direto na pasta de downloads"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => save({ folder: draft })}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="mt-1 h-8 text-sm"
        />
      </div>
      {prefs.folder ? <Row
        id="dl-flat"
        label="Tudo numa pasta só"
        hint="Sem videos/ imagens/ dados/ — vídeos, capas, planilhas e transcrições ficam juntos. Cada arquivo já começa com o @ do perfil, então a ordem alfabética agrupa por criador."
        checked={prefs.flat}
        onChange={(v) => save({ flat: v })}
      /> : <p className="py-1 text-xs text-muted-foreground">
        Pasta vazia: todos os arquivos vão direto para Downloads, sem subpastas.
      </p>}
      <p className="mt-1 break-all text-[11px] leading-relaxed text-muted-foreground">
        Salvando em <span className="font-medium text-foreground">{shown}</span>
        <br />
        Exemplo: <span className="font-medium text-foreground">{example}</span>
      </p>
    </Section>
  );
}

// @private
const ARCHIVE_HINT =
  "Quantas transcrições ficam guardadas aqui. As mais antigas saem primeiro quando o limite é atingido — e o que já subiu para o acervo NÃO é apagado de lá.";
// @end-private
// @public
const ARCHIVE_HINT = "Quantas transcrições ficam guardadas aqui. As mais antigas saem primeiro quando o limite é atingido.";
// @end-public
function ArchiveSection() {
  const [cap, setCap] = useState(null);

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome?.storage?.local) return;
    readTranscriptCap().then(setCap).catch(() => {});
    const onCh = (c, area) => {
      if (area === "local" && c[TRANSCRIPT_CAP_KEY]) setCap(normalizeTranscriptCap(c[TRANSCRIPT_CAP_KEY].newValue));
    };
    chrome.storage.onChanged?.addListener(onCh);
    return () => chrome.storage.onChanged?.removeListener(onCh);
  }, []);

  if (cap === null) return null;
  const current = TRANSCRIPT_CAP_OPTIONS.find((o) => o.value === cap);

  return (
    <Section
      title="Arquivo"
      hint={ARCHIVE_HINT}
    >
      <div className="flex items-center justify-between gap-3 py-1.5">
        <span className="text-sm text-foreground">Máximo de transcrições</span>
        <Choice
          value={cap}
          onChange={(v) => writeTranscriptCap(v).then(() => setCap(normalizeTranscriptCap(v)))}
          options={TRANSCRIPT_CAP_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
      </div>
      {current?.hint && <p className="text-[11px] leading-relaxed text-muted-foreground">{current.hint}</p>}
    </Section>
  );
}
