# Contrato entre as 3 frentes — YouTube + Baixar este frame (socialMate 1.56.0)

Aprovado pelo dono em 2026-12-11. Mockups: `index.html` desta pasta (seções 1–5 + **seção 7 opção C**) e
`../2026-12-11-baixar-frame/index.html`. Pesquisa: `~/Code/apps/socialmate-hub/docs/research/2026-12-11-youtube-spy/`
(`video.md`, `canal.md`, `frame.md`, `vidiq.md`).

## Decisões do dono

- YouTube fica **só na extensão**, dentro do youtube.com. Nada vai ao Hub (sem Trackear, sem Spy, sem relay).
- **Faixa de números = seção 7, opção C** ("barra de metal com o × vazando da esquerda"), em **todo lugar**: grade de
  vídeos, grade de Shorts, início/busca/relacionados (qualquer card de vídeo), página do vídeo (abaixo do título) e
  player do Short. Ordem: VPH · × · views exatas · curtidas · comentários; data e hora exatas na linha de baixo.
  Escala do ×: neutro < 2×, azul 2–5×, roxo 5–10×, carmim ≥ 10×. × = views ÷ mediana dos 10 últimos vídeos **do mesmo
  formato** (Short ou longo) do canal. VPH = views ÷ horas desde a publicação.
- Miniatura limpa (sem cartão em cima). Trilho de botões só com o mouse em cima do card: Salvar na Biblioteca, Baixar
  vídeo, Baixar miniatura, Fontes de look (@private). **Sem Transcrever e sem Extrair voz no YouTube.**
- Página do vídeo: trilho deitado na fileira de botões embaixo do vídeo (opção B da seção 4).
- Raio-x do canal (seção 1) sem nada de Hub e sem "Views ganhas 7 dias".
- **Baixar este frame** (IG, FB, TikTok, YouTube vídeo e Short): ícone Lucide `camera` no trilho do player; um botão
  que abre **menu**: Baixar PNG / Mandar para Fontes (ugc-factory, @private) / Copiar imagem. Funciona **pausado e
  tocando** (tocando: pega o quadro do instante do clique, sem pausar). Nome do arquivo: o padrão que cada rede já usa
  no download dela + `-<mm>m<ss>s<mmm>` (ex.: `...-00m12s400.png`). Etiqueta no pausado: `00:12,4 · 1080×1920`.

## Peça compartilhada (frente FRAME escreve; YOUTUBE-UI consome)

`src/lib/shared/frameGrab.js` (inline nos content scripts por `scripts/gen-inline.mjs`; sem imports):

```js
// Desenha o quadro atual de `video` num canvas e devolve PNG. `alt` (opcional) = fonte de resolução maior
// para o mesmo instante: { src, crossOrigin, offsetS } — carrega num <video> escondido, busca o mesmo tempo.
grabVideoFrame(video, { alt } = {}) -> Promise<{ blob, width, height, time }>
frameStamp(timeS) -> "00m12s400"
frameLabel(timeS, w, h) -> "00:12,4 · 1080×1920"
// Menu do botão (mesmo visual do menu BR/EN do Transcrever). handlers: { png, fontes?, copy } -> Promise.
openFrameMenu(anchorBtn, handlers)
```

Mensagens ao background (frente FRAME implementa):
- `FBW_FRAME_SAVE { platform, filename, dataUrl }` → baixa o PNG na mesma pasta das miniaturas daquela rede.
- `FBW_FONTES_SEND` passa a aceitar `{ dataUrl, origin, page }` além de `urls` (o ugc-factory recebe os bytes).
- Copiar imagem: no próprio content script (`navigator.clipboard.write` com `ClipboardItem`).

## Background do YouTube (frente YOUTUBE-BG implementa; YOUTUBE-UI consome)

Arquivo novo `src/background/youtube.js`, ligado em `src/background.js` por `case`s:
- `FBW_YT_STATS { ids: string[] }` → `{ ok, stats: { [id]: { views, likes, comments, publishedAt (ISO), durationS,
  isShort, channelId } } }`. Cache por vídeo (1 h), no máx. 2 pedidos ao mesmo tempo, pausa ao ver bloqueio.
- `FBW_YT_BASELINE { channelId }` → `{ ok, short: { median, n }, long: { median, n } }` (RSS `UULF`/`UUSH`, 10 últimos
  de cada formato; cache 6 h).
- `FBW_YT_CHANNEL { channelId }` → dados do Raio-x (views totais exatas, inscritos texto, nº de vídeos, longos/Shorts,
  duração média dos 10 últimos longos, ritmo em 91 dias por formato, data de criação, séries dos 10 últimos por formato).
- `FBW_YT_DOWNLOAD { videoId, kind: "video" | "thumb", isShort, filename }` → `{ ok, error? }`. Miniatura:
  `maxresdefault.jpg` (longo) / `oardefault.jpg` (Short). Vídeo: streams do cliente VISIONOS (+visitorData), baixados
  em pedaços de 2 MB, vídeo+áudio juntados no offscreen (o `@ffmpeg/ffmpeg` já existe lá).

## Quem mexe em quê (checkout compartilhado: só os próprios arquivos)

| Frente | Arquivos |
|---|---|
| FRAME | `src/lib/shared/frameGrab.js` (+ teste), `scripts/gen-inline.mjs` (entradas de IG/FB/TT), `src/content/ig/bridge.js`, `src/content/fb/reels-capture.js`, `src/content/tt/tt-relay.js`, `src/background/fontes.js` (+ teste), os `case`s `FBW_FRAME_SAVE`/`FBW_FONTES_SEND` em `src/background.js` |
| YOUTUBE-UI | `src/content/yt/*` (novo; isolado + MAIN para o player), entrada YouTube em `scripts/gen-inline.mjs`, `content_scripts`/`host_permissions` em `manifest.config.js` |
| YOUTUBE-BG | `src/background/youtube.js` (+ teste), os `case`s `FBW_YT_*` em `src/background.js`, o que o offscreen precisar para juntar vídeo+áudio |

Ninguém mexe em versão (`package.json`, `manifest.config.js` version), `CHANGELOG.md`, commits ou tags: o release é do
agente principal. Build de teste sempre fora do `dist` (o Edge do dono carrega o `dist`):
`npx vite build --outDir <scratchpad>/dist-<frente>`.
