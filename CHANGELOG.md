# Changelog

All notable changes to socialMate.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions follow [SemVer](https://semver.org/): `MAJOR.MINOR.PATCH`.

- **MAJOR** — breaking engine reworks / storage-session schema breaks.
- **MINOR** — new features (platforms, modes, UI surfaces, adapters).
- **PATCH** — bug fixes, selector tweaks, copy/pacing-default updates.

Bump `version` in BOTH `manifest.config.js` and `package.json` on every code change
(keep them in sync — enforced by `.cursor/rules/bump-version.mdc`), set `version_name`,
then `npm run build` so `dist/manifest.json` reflects it.

> History before `0.5.1` is reconstructed from `README.md` / `HANDOFF.md`; dates are
> approximate. Entries from `0.5.1` on are taken from the handoff log.

## [1.56.3] — 2026-12-12

### Changed
- **Ícone novo: o radar.** O socialMate troca a chama pelo radar aprovado (quadrado escuro, dois anéis, varredura e três pontos) na barra do navegador, na lista de extensões e no logo do topo do painel. O botão "Trackear no Hub" dentro do Instagram, do Facebook e do TikTok também troca a chama por um radar de uma cor só (anel, varredura e dois pontos), que continua legível no tamanho pequeno. A versão pública (socialRadar) não muda.

## [1.56.2] — 2026-12-11

### Changed
- **Raio-x do perfil (Instagram): gráfico de área também aqui.** "Reels dos últimos 7 dias" e "Views ganhas por dia" (perfil acompanhado) trocam as barras pela mesma curva com degradê e brilho do YouTube; reel a 2× o típico ou mais ganha ponto e brilho âmbar com o × ao lado das views; dia sem leitura vira um círculo tracejado e a curva passa por cima dele. O gráfico agora mora em `shared/igXray.js` (`xrayAreaSvg`) e o YouTube usa o mesmo.
- **Quadros de vidro nos dois Raio-x.** Os cards e os gráficos ficaram translúcidos (fundo a 30%, desfoque de 18 px com saturação, borda e brilho de cima mais claros): a cor da capa que vaza por trás do painel aparece através deles.

## [1.56.1] — 2026-12-11

### Changed
- **Raio-x do canal (YouTube): gráfico de área no lugar das barras** (mockup `docs/superpowers/specs/2026-12-11-youtube-area`, opção C). Últimos 10 longos e últimos 10 Shorts viram uma curva suave (monotone, sem passar dos pontos) com degradê azul em 3 paradas e brilho sob a linha, como o gráfico novo do vidIQ; cada vídeo a 2× o típico ou mais acende um brilho âmbar por baixo e mostra o × ao lado das views. Tracejado = típico, teto em 4× o típico com "↑" no pico cortado, clique no ponto abre o vídeo, rótulos com contorno para ler sobre as linhas. O Raio-x do Instagram não muda.

## [1.56.0] — 2026-12-11

### Added
- **YouTube (só na extensão, nada vai ao Hub).** Em todo card de vídeo (aba Vídeos, Shorts, busca, relacionados) e embaixo do título na página do vídeo e no Short: uma barra de metal com VPH · × típico · views exatas · curtidas · comentários e a data e hora exatas embaixo. O × é views ÷ mediana dos 10 últimos vídeos do mesmo formato (Short ou longo) do canal e tinge a barra pela escala do vidIQ (azul ≥ 2×, roxo ≥ 5×, carmim ≥ 10×). Trilho no hover do card (Salvar, Baixar vídeo, Baixar miniatura, Fontes), deitado na fileira de botões na página do vídeo e ao lado do Short. Raio-x do canal embaixo do cabeçalho (views totais exatas, longos/Shorts, típico por formato, duração média, ritmo em 91 dias, data de criação). Dados lidos pelo service worker sem cookie (HTML do vídeo, `/next`, RSS UULF/UUSH, painel "…mais"), cache 1 h/6 h, 2 pedidos por vez, pausa de 5 min se o YouTube recusar; regra de sessão (id 9102) põe Origin/Referer do youtube.com só nos pedidos da extensão. Baixar vídeo: vídeo até 1080p + áudio m4a em pedaços de 2 MB, juntados no offscreen com ffmpeg (`-c copy`), teto de 300 MB (desce para 720p ou menos).
- **Baixar este frame** (Instagram, Facebook, TikTok, YouTube vídeo e Short): câmera no trilho do player, etiqueta com tempo e resolução quando pausado, menu Baixar PNG / Mandar para Fontes (privado) / Copiar imagem; funciona pausado e tocando. Busca a resolução do arquivo quando o player está abaixo dela (IG/FB: DASH 1080p; TikTok: `hd_url`; YouTube: sobe a qualidade do player no clique e volta). Nome = padrão de cada rede + `-00m12s400.png`. `FBW_FRAME_SAVE`; `FBW_FONTES_SEND` aceita `dataUrl`.

## [1.55.0] — 2026-12-10

### Added
- **VPH on every reel card.** Instagram, TikTok and Facebook reels get a row "3.9K/h" (clock icon): views ÷ hours since posting, one-hour floor (`viewsPerHour` / `fmtVph` in `shared/fmt.js`). The "/dia" row stays. Facebook shows it on the full card only, like "/dia".
- **"N× típico" for any creator (private build).** The Instagram card (grid tile and player) no longer needs the profile to have gone through the Raio-x: when no typical is known for the reel's creator, the extension reads the creator's Reels tab first page (the same `PolarisProfileReelsTabContentQuery` the Raio-x sends on a grid tab, with the tokens of the last GraphQL request the page sent) and takes the median views (> 0) of those 12 reels, pinned and paid ones left out. It shows from 3 reels on a grid, 1 on the player. The Raio-x's own typical always wins, and the profile on screen is never read this way.
- **Read pacing**: only for a creator whose card was drawn (the last 8), one request at a time across the tab, 5 s between two, at most 30 per hour, each creator kept 1 h in `chrome.storage.local` (`fbw_xray_typical`, shared by every tab); a 429/401/403, a login or challenge redirect or Instagram's wait/checkpoint/feedback messages stop every read for 5 minutes. The answer is parsed with the native `JSON.parse`, so those reels are not captured as posts of the page the user is on.

Not checked live yet (no probe on Instagram): the owner checks it in Edge.

## [1.54.1] — 2026-12-07

### Changed
- **Raio-x in the Hub's metal.** CSS only: the panel is the Hub's near-black brushed room (shell.css `.sb-room`), the tiles and cards the reports' `.mt-card`, engraved uppercase labels, serif numbers, metal buttons and chips, sunk tracks for the duration bars and the hour grid.
- **The colour leak.** The biggest reel's cover lights the panel from behind, like the Hub's `.sb-light`, without a CSS filter on Instagram's page: the cover (already loaded by the hit row) is drawn once into a 32×40 canvas, blurred there, and stretched. Nothing animates; it repaints only when the panel's HTML changes.

## [1.54.0] — 2026-12-07

### Added
- **AssemblyAI transcription (private build).** Opções → Transcrição has a new picker, **Motor: AssemblyAI | Whisper local**. With nothing picked, AssemblyAI is used when the hub is configured (Acervo) and Whisper when it is not. With AssemblyAI the offscreen document decodes the audio as before (16 kHz mono), sends it as WAV to the hub (`POST /api/sync/stt` with the hub token; the AssemblyAI key stays on the server) and files the transcript in the same shape (`text`, `chunks`) plus `words` and `source: "assemblyai"`. Same queue and watchdog (a heartbeat every 15 s while the hub works); the bar holds at the start of the transcribe phase until the result lands. "Automático" lets AssemblyAI detect the language. No fallback: when AssemblyAI fails (or is picked with no hub) the card shows the error, and the engine can be switched. The hub's analysis collection uses the same engine; TikTok's own captions still come first. The whisper-base model stays in the package.
- The public build has no picker and stays on Whisper, with no hub call.

Not checked live yet: needs the hub's `/api/sync/stt` deployed.

## [1.53.5] — 2026-12-07

### Fixed
- Raio-x on a profile's grid tab still said "0 reels" in the owner's Edge with "Todo o período": the grid's posts carry no views, and the per-reel lookups (media/info) came back empty there. On a profile's grid tab the extension now sends the Reels tab's own first query once per profile (PolarisProfileReelsTabContentQuery, built from the grid's request): one request brings the views of the 12 newest reels. Checked in Chrome with every media/info lookup blocked: 9 reels with views, from that one request.

## [1.53.4] — 2026-12-07

### Fixed
- Raio-x on a profile's grid tab said "0 reels" when the grid bar's period was "Últimos 7 dias": the period also stopped the views of older reels from being read. On a profile, its first 13 videos (up to 3 pinned + the panel's 10) now get their views whatever the period; other pages keep the period's limit.
- With no reel loaded at all, the tiles no longer say "últimos 0 reels".

## [1.53.3] — 2026-12-07

### Fixed
- The name Edge shows on its extensions page still said 1.53.1 (version_name was not bumped with 1.53.2). Same code as 1.53.2.

## [1.53.2] — 2026-12-07

### Fixed
- Raio-x on a profile with no reel in the last 7 days (big_moneyowner: newest reel 29 days old) was all dashes. The panel now falls back to the latest 10 reels the page loaded: the headline says when the last reel came out ("o último saiu em 08/11, há 28 dias"), the tiles, the chart and the hits count those reels, and the typical reel is their median when 30 days hold fewer than 5.

## [1.53.1] — 2026-12-07

### Fixed
- **Raio-x: os reels do painel não ganham mais os cartões da grade.** Os "Estouros da semana" eram links de reel dentro da página do perfil, e a extensão os tratava como posts da grade: o cartão de números e a barra de botões (salvar, baixar, capa) apareciam por cima deles (print do dono, 07/12 10:52, no Edge). Agora a extensão ignora tudo que está dentro do painel, e os reels do painel abrem com um clique sem ser links de reel, então nenhum leitor de grade os pega, nem o de outras extensões (os selos roxos e azuis "6,9×" do print não são desta extensão). Enter também abre o reel.

## [1.53.0] — 2026-12-07

### Added
- **Raio-x em perfil que não acompanhamos: os últimos 7 dias.** No lugar do aviso "o histórico começa quando você acompanha" e dos dois gráficos vazios:
  - **Views · 7 dias**: soma das views dos reels postados na semana, como estão agora, com quantos reels e o típico da semana.
  - **Views ÷ seguidores**: o reel típico da semana dividido pelos seguidores do cabeçalho do perfil.
  - **Engajamento · 7 dias**, com o dos 30 dias embaixo.
  - **Reels dos últimos 7 dias**: uma barra por reel (clicável), em âmbar a partir de 2× o reel típico, com o reel típico tracejado. A escala para em 4× o típico; um estouro maior aparece cortado, com o número em cima.
  - A frase do topo diz quantos reels saíram na semana e se o típico da semana ficou acima ou abaixo do dos 30 dias; quando a grade ainda não carregou até 7 dias atrás, pede para rolar.
  - "Acompanhar perfil" virou um botão no topo do painel.

### Fixed
- O painel de perfil novo redesenha quando as views chegam (elas vêm um instante depois dos cards); antes só redesenhava quando entravam posts novos.

Visto numa página de teste com as views reais dos 24 reels mais recentes de @wanellopedarwin (curtidas estimadas). Sem prova no Instagram ainda.

## [1.52.0] — 2026-12-07

### Added
- **Instagram: Raio-x do perfil** (só na versão privada). Um painel logo abaixo do cabeçalho de qualquer perfil que não seja o seu, como o "Quick channel stats" do vidIQ: frase do topo por regra fixa, cinco números (views ganhas em 7 dias, seguidores, reel típico, engajamento, ritmo) e, aberto, os gráficos (views ganhas por dia em 21 dias, seguidores, estouros da semana, duração que rende, hora da postagem em Brasília). O botão de recolher vale para todos os perfis.
  - **Perfil acompanhado**: números do Hub (precisa do Hub 1.55.0, rota `GET /api/sync/spy/xray/:id`). Um pedido ao Hub por perfil, guardado 10 min no service worker (`FBW_IG_XRAY`).
  - **Perfil novo, ou Hub fora do ar**: só o que a página carregou, com as mesmas contas do Hub, e o botão "Acompanhar perfil" (o mesmo do botão do Hub no cabeçalho).
  - Nenhum pedido novo ao Instagram.
- **Selo "× típico" nos cards da grade**: uma linha "6,2× típico" quando o reel rendeu 1,5× ou mais o reel típico da conta (mediana de views dos vídeos dos últimos 30 dias, sem fixados e sem pagos, mínimo 5); em âmbar a partir de 2×.

Visto ao vivo só fora do Instagram (o painel desenhado com os números reais de @wanellopedarwin numa página de teste). A prova no Instagram é abrir um perfil no Edge depois de recarregar a extensão.

## [1.51.0] — 2026-12-03

### Fixed
- **TikTok: os vídeos dos perfis voltam a ser lidos.** Desde 27/11 a leitura diária dos vídeos quase sempre terminava em "a página não trouxe a lista em 45 s" (também no "Medir agora"). Causa medida: a janelinha abre na frente, mas pertence ao espaço de tela do navegador; quando a tela mostra outro app, outro espaço ou está bloqueada, ela fica escondida, e o TikTok responde a lista de vídeos **vazia** para uma página escondida (medido no Chrome: escondida = 200 com 0 bytes, visível = 19 vídeos; no Edge, 03/12 09:38, a janelinha saiu da tela 1 s depois de abrir e a leitura falhou).
  - A extensão confere a cada segundo se a janelinha está na tela. Se ela ficou escondida e voltou, a página recarrega e lê na hora.
  - Se terminar escondida, o perfil não vira falha: espera, com o aviso "a janela ficou escondida; leio quando você voltar ao navegador", e é lido assim que uma janela do navegador ganha o foco (um por vez, no mínimo 15 s depois). Depois de 4 vezes escondido vira falha normal (`no_reels`).
- **TikTok: stories, vídeo das análises e Busca viral** usam a mesma conferência. Stories escondidos dizem "a janela ficou escondida · tenta na próxima passada" (código `hidden`) em vez de parecer "sem story". O vídeo de uma análise espera até 2 min o navegador voltar (escondida, a página fica presa na espera do TikTok, medido) e, se não der, registra "a janela do TikTok ficou escondida". A Busca viral espera em vez de parar na 1ª página e, se terminar sem nada, responde `hidden`.

Não provado ao vivo no Edge antes de sair: enviado a pedido do dono. A prova é a próxima leitura com o navegador fora da tela (histórico da extensão: o aviso de janela escondida e depois "Vídeos de @x: N lidos").

## [1.50.1] — 2026-12-01

### Changed
- **Stories do Instagram: "Baixar imagem" num story de vídeo sai em 720p.** Antes vinha a capa que o Instagram manda (640×1136). Agora o botão baixa o MP4 do item, vai ao quadro que está na tela (pause onde quiser) e salva esse quadro em JPG no tamanho do vídeo. Se o vídeo falhar, cai para a capa de antes. Story de foto não mudou (continua o tamanho cheio).

Verificado ao vivo em 2026-12-01 (Chrome headless, cookies copiados) no story com música de `/stories/reginaosilva/`: pausado em 1,77 s, a imagem baixou em 720×1280 (era 640×1136), nítida e sem o ▶ do player.

## [1.50.0] — 2026-12-01

### Added
- **Stories do Instagram: "Baixar imagem".** A rail do story ganhou um botão só para a foto parada (`image_versions2`, o maior tamanho que o Instagram manda), sem vídeo nem música. Num story com música, o "Baixar vídeo" continua baixando o MP4.

### Changed
- O antigo "Baixar este story" virou **"Baixar vídeo"** e só aparece em itens de vídeo, como o Transcrever. Ícones novos: imagem com seta (Lucide *image-down*, o mesmo das "capas" no cabeçalho do perfil) e o mesmo quadro com ▶ para o vídeo. "Baixar tudo" não mudou.

Verificado ao vivo em 2026-12-01 (Chrome headless, cookies copiados) em `/stories/reginaosilva/`. Item de foto: a rail mostra Imagem e Tudo, e a imagem baixou em 1206×2144. Item de vídeo com música: a rail mostra Vídeo, Imagem, Tudo e Transcrever. A imagem baixou em 640×1136 (a capa que o Instagram manda) e o vídeo em 720×1280, 15 s, com áudio.

## [1.49.0] — 2026-11-25

### Added
- **Instagram: filtro de mínimos na barra da grade.** "Filtro" abre um quadro acima da barra com Views, Comentários e Curtidas. Dá para digitar o mínimo ("10k", "10 mil", "1,5M", lidos pelo `parseCount`) ou clicar num atalho (1K, 10K, 100K, 1M…). Cada mínimo ativo vira um chip com ponto âmbar ("≥ 10K views ✕"), e o ✕ tira só aquele. São as mesmas regras `gte` do `sw_ig_query` que o painel edita, então a grade compactada, o contador, a lista do painel e os downloads do cabeçalho seguem os mínimos sem código novo. Filtros feitos no painel que a barra não edita ficam num chip próprio ("1 filtro ✕").
  - O texto digitado espera 350 ms de pausa antes de gravar, porque cada gravação chega ao storage, ao painel e às outras abas. O quadro fecha em "Pronto", Esc ou clique fora, e o listener de clique fora só existe enquanto ele está aberto.
- **"Últimos 3 dias"** na lista de períodos (barra, painel do Instagram e do TikTok).

### Changed
- **As três barras da grade (Instagram, TikTok e Reels do Facebook) ganharam o visual "Sala do Flow"** do `nord-theme`, com o metal dos relatórios do Hub: doca de vidro fosco de 46 px, reflexo de 162° e aresta, fios de 1 px no lugar de bordas, ícones Lucide, cor só como ponto ou anel, e sky só no período ativo e no "Pronto". Recolhida, ela mostra o que está filtrando (`⇅ ● 3 dias ● 2 filtros`). Fonte: Geist se estiver instalada, senão a do sistema (sem embutir). Todas as regras ficam sob `#sw-psort`, para o CSS do site não vazar. Mockup aprovado: `docs/research/ig-bar-nord-mockup.html`.
- Reels do Facebook: "Vídeos" e "Miniaturas" viraram pílulas de vidro da barra e ficam antes do "–", depois de um fio separador.

Verificado ao vivo em 2026-11-25 (Chrome headless, cookies copiados). Busca *tarot* com 3 dias + 10K views (atalho) + 100 comentários (digitado) deu "1 de 24", com os chips "≥ 10K views" e "≥ 100 coment.", e o post que sobrou tem 159K views, 8,7K comentários e é de 24/11. Parado com o filtro ligado, com o quadro aberto e fechado: 0 mutações na barra, 0 escritas na grade, 0 long tasks e 0 requests em 16 s. Recolhida: "3 dias · 2 filtros". Reels do Facebook (*natgeo*): barra nova com Vídeos/Miniaturas antes do "–". O TikTok não foi aberto ao vivo (headless dá captcha lá): ele usa a mesma barra, sem período e sem quadro, coberto pelos testes.

## [1.48.0] — 2026-11-25

### Changed
- **Instagram: os downloads do cabeçalho do perfil seguem também os filtros da barra** (views ≥ X, tipo, TE %…, os mesmos do painel), não só o período. A regra é a mesma da grade (`matchesQuery` com os pesos de TE do usuário), então o que a grade mostra é o que baixa. A dica conta os dois: "Baixar 6 capas · últimos 7 dias · 1 filtro". Quando nada passa: "Nenhum post carregado passa nos filtros (últimos 7 dias · 1 filtro)". A ordenação não muda o conjunto.
  - Trocar o período ou um filtro começa um download novo, não um "tentar de novo" do conjunto anterior. O conjunto agora é identificado por período + filtros.
  - Um post cujas views ainda estão chegando não passa num filtro de views, nem na grade nem no download, até elas chegarem.

Verificado ao vivo em 2026-11-25 em *@miriamlewistarot*, com 7 dias e views ≥ 10.000. A grade mostrou 6 posts (14K, 31,2K, 10,2K, 28,8K, 3M e 23,1K), a dica disse "Baixar 6 capas · últimos 7 dias · 1 filtro", e o clique baixou exatamente essas 6 capas.

## [1.47.0] — 2026-11-25

### Changed
- **Instagram: "Baixar capas" e "Baixar posts e reels" do cabeçalho do perfil respeitam o período da barra da grade.** O que a grade mostra é o que baixa. A dica diz isso ("Baixar 9 posts e reels · últimos 7 dias"). Quando nada carregado cai no período, a dica diz "Nenhum post carregado no período: últimos 7 dias".
  - Outro período é outro conjunto: um clique depois de trocar o período começa um download novo, e não um "tentar de novo" do conjunto anterior. Um download em andamento continua aparecendo (e parando no clique) mesmo se o período mudar no meio.
  - A data de cada post sai da mesma regra da barra (`igPostedAt`: `taken_at`, senão o pk/shortcode), agora numa função só na bridge.

Verificado ao vivo em 2026-11-25 em *@miriamlewistarot*. Em "Tudo": "Baixar 12 capas". Com 7 dias: "Baixar 9 capas · últimos 7 dias", e o clique baixou exatamente os 9 arquivos dos posts do período em `miriamlewistarot/capas/`.

## [1.46.1] — 2026-11-25

### Changed
- **Instagram: o filtro de período pesa menos na página.** Medido na busca *tarot* com 7 dias e 3 cliques em "+ mais" (96 tiles), com a mesma sequência nas duas versões:
  - **Posts escondidos não carregam mais o painel de métricas.** São ~80 nós por tile, contra 11 do próprio tile do Instagram. O painel montado antes de o tile ser escondido agora é removido e volta quando o tile reaparece (`onHiddenChange` do `pageSorter`, porque um atributo trocado não é mutação `childList`). Nós na página: 5964 → 2972. Nós de painel em tiles escondidos: 2825 → 0.
  - **`media/info` só para posts dentro do período**: 68 → 11 requests nas mesmas 3 páginas. A bridge manda o período ao main world (`__fbwIgPeriod`). Um post fora dele vai para uma fila de adiados e só é pedido quando o período volta a incluí-lo **e** o tile dele aparece na tela. Voltar de "7 dias" para "Tudo" pede só o que está à vista, aos poucos (10 no topo, mais 10 depois de rolar), em vez de tudo de uma vez.
  - Até a bridge dizer o período, o main world segura o lote (fallback de 5 s). Custo medido: 7 ms entre o payload da grade e o primeiro `media/info`, porque a bridge sobe antes do payload chegar.
- `pkSeconds` (o id → hora) mora agora em `src/lib/shared/igCode.js`, que o main world também inclui. O `mintedAt` do main world, uma 3ª cópia da época do snowflake, virou um alias dele.

Sem mudança: com a grade compactada, o virtualizador do Instagram continua mantendo montadas todas as fileiras carregadas até sair da página. Um evento `resize` não resolve (medido). São 11 nós por tile do Instagram.

## [1.46.0] — 2026-11-25

### Added
- **Instagram: Período na barra da grade.** Ao lado de "Ordenar", um select (Tudo, últimos 7, 14, 30, 90, 180 dias, 1 ano, 2 anos) esconde da grade os posts mais antigos. Testado ao vivo no perfil (posts e reels) e na busca por palavra-chave. Marcados, salvos, hashtag e local usam a mesma grade, mas ainda não foram testados ao vivo.
  - A data vem do `taken_at` quando o payload traz e, se não, do próprio shortcode (code → pk → hora em que o id foi criado). A aba Reels não manda `taken_at`. Não depende de nenhuma request nem de esperar a captura.
  - A grade fica compacta, sem buracos: as fileiras viram uma única grade CSS enquanto há posts escondidos. Só atributos e CSS mudam, e nenhum nó do Instagram é movido.
  - Contador na barra: "7 de 48" na busca e, num perfil (mais novo primeiro), "9 posts · fim do período ✓" assim que passa do período, depois dos até 3 fixados.
  - "+ mais" pede a próxima página ao Instagram (1 página por clique), porque uma grade compactada costuma ser curta demais para rolar.
  - Recolhida, a barra mostra o período ativo (`⇅ 7d`).
  - O período é parte do `sw_ig_query`: o select "Período" do painel e o da barra são o mesmo e ficam gravados.

### Fixed
- **A barra da grade não reescreve mais o próprio texto a cada passada.** Reescrever "↓" e "N filtros ✕" gerava mutações `childList` no `body`, que o observer da bridge transforma em outra passada. Agora só escreve quando o texto muda (teste: uma 2ª passada não produz nenhuma mutação).

Verificado ao vivo em 2026-11-25 (Chrome headless, cookies copiados). Em *@miriamlewistarot*, com 7 dias: 3 de 12 escondidos, "9 posts · fim do período ✓", inclusive na aba Reels. O scroll trouxe 1 página e depois parou. Em *tarot* (busca): "3 de 24" → "+ mais" → 1 request → "7 de 48". Parado com o filtro ligado, em 8 s: 0 mutações na barra, 0 escritas na grade, 0 long tasks e 0 requests. Ligado com a página rolada a 3000 px, pula para o topo da grade. "Tudo" devolve a grade original. Custo conhecido: com a grade compactada, o virtualizador do Instagram mantém montadas todas as fileiras já carregadas até sair da página (mais DOM, nunca mais requests).

## [1.45.4] — 2026-11-24

### Fixed
- **Instagram's "Baixar posts" downloads only the profile's own posts.** A profile page also loads the viewer's home feed (`PolarisFeedTimelineRootV2Query`), and those posts were stamped with the profile's surface, so other accounts' videos and carousels landed in `<handle>/posts`. The button now checks the author the way Spy's posts per day already did (`igOwnPost`, collabs included).
- **A reel still without its video link is looked up right before its turn, one at a time**, as the approved mockup said. The Reels tab sends covers only, and a Spy batch tab (`#socialmate-spy`) never runs the per-media lookup, so a profile opened from the batch tab ended in "49 vídeos ainda sem link: espere uns segundos", and waiting never helped. The lookup keeps the 5-minute pause after a push-back.

Checked live 2026-11-24 on *@truckersebb/reels/#socialmate-spy* (Chrome headless, copied cookies). 1.45.3 reproduced the report: 49 reels with no link, 4 feed posts from other accounts in the set, "4 de 53 baixados… 49 vídeos ainda sem link". 1.45.4: "Baixar 49 posts e reels", 49 lookups answered, 49 MP4s, all @truckersebb, in 81 s.

## [1.45.3] — 2026-11-21

### Fixed
- **Instagram's header download buttons count the whole set after a stop or a partial run**, as Facebook's do since 1.45.2: a second click continues the same run, so the tips read "12 capas baixadas" instead of the last run's count. A file no longer loaded stays counted as missing.

Checked live 2026-11-21 on *@iivymooon* with the exported socialRadar build (Chrome headless, copied cookies): covers stopped at "Parado: 3 de 12 baixados", the next click finished with "12 capas baixadas" and 12 files, no duplicates. First time these buttons were seen live in a browser.

## [1.45.2] — 2026-11-21

### Fixed
- **After a stop or a partial run, the Facebook header buttons count the whole set**: a second click continues the same run (its total and what already came), so the tips read "Baixando 4 de 20…" and "20 capas baixadas" instead of "0 de 17…" and "17 capas baixadas". A missing reel no longer in either record map stays counted as missing.

Checked live 2026-11-21 on *Sandy Spirit Guide* with the exported socialRadar build (Chrome headless, copied cookies): covers stopped at "Parado: 3 de 10 baixados", the next click finished with "10 capas baixadas" and 10 files, no duplicates.

## [1.45.1] — 2026-11-21

### Fixed
- **A reel's chosen cover survives later data**: `collectFbVideos` keeps the creator's cover in its own `cover` field, so a later fragment of the same video carrying only `first_frame_thumbnail` no longer turns "Baixar capas" back to frame 0 (`fbDlFilesOf` reads `cover` first).
- **The download folder no longer depends on when you click**: with no name link loaded yet, the folder comes from the profile heading the buttons sit beside, not the numeric id (`<id>/` vs `<name>/`).
- **No blink after an extension update or reload**: the old content-script world removes only the Hub and download buttons it made, so the new world's stay up (Facebook and TikTok Hub buttons; Facebook download buttons).

### Docs
- Site guide (pt-br and en): the header download buttons on Instagram and Facebook.

Checked live 2026-11-21 on *Sandy Spirit Guide* with the exported socialRadar build, real Chrome headless and a copy of the agents' profile cookies: covers stopped at 3 of 20 with the "Parado" tip, a second click fetched the other 17 (20 files, no duplicates, folder "Sandy Spirit Guide"); reels left for the All tab after 2 files (no more files 3 s and 9 s later), back on Reels the tip read "2 de 20 baixados. 18 não vieram", and the retry fetched exactly the 18 (20 MP4s, no duplicates); FB dark theme: the dot ring is the page colour (#252728); a reload via `Extensions.loadUnpacked` handed over at 927 ms with the three buttons present in all 341 samples (20 ms apart), and the new world downloaded.

## [1.45.0] — 2026-11-21

### Added
- **"Baixar capas" and "Baixar reels" in a Facebook profile's header**, right after the Hub button: Instagram's two buttons (1.44.0), same icons, ring, dots and states, for the reels this profile's grid has loaded so far (`collect()` in `reels-capture.js`, which now inlines `igDlButtons.js`). One file at a time through `FBW_DL_MEDIA` into `<profile>/capas` and `<profile>/reels`, named like the rails' downloads (`<author>-fb-<id>.jpg|.mp4`); no scrolling, no ZIP, nothing new asked of Facebook. A reel whose MP4 link has not come in is counted and reported, never swapped for its cover; a second click retries only the reels that did not come, by id, even after a tab round-trip unmounted their tiles. Off the Reels tab the buttons stay, greyed out: "Abra a aba Reels do perfil para baixar capas e reels". Moving to another profile mid-run ends it; the takeover removes all three buttons. `startHubButton` gains an `afterSync(btn, place)` hook the buttons follow, and the Facebook header (inline text, z-index:0 sibling rows) gets its own alignment, dot ring colour and tip stacking.

### Fixed
- **A Facebook reel's cover is the one its creator chose**, not the video's first frame: `collectFbVideos` lists `preferred_thumbnail` / `thumbnailImage` / `image` before `first_frame_thumbnail` (all kept for matching), so the captured record no longer overwrites the grid's cover. Every Facebook reel cover follows: the rails' "Miniatura", the bar's "Miniaturas" ZIP, the panel's reel list and its thumbnail download, and saved-library entries.
- **The tip of a greyed-out download button is solid** (Instagram too): only the glyph is dimmed, so the tip no longer renders at 35 % over the text beneath it.

Checked live 2026-11-21 on *Sandy Spirit Guide* (`profile.php?id=61590925281317&sk=reels_tab`), real Chrome headless with a copy of the agents' profile cookies and this build: the three buttons share one row (top 122.28 px, 4 px apart), tips "Baixar 20 capas" / "Baixar 20 reels"; covers 9 at 1080×1920 and 1 at 720×1280 (its signed cap), reel 1173845761963868's cover byte-identical to the grid's custom cover (not frame 0); 20 MP4s, each with video and audio; the All tab shows the greyed-out state. The agents' shared Chrome runs socialRadar, so this was not seen there.

## [1.44.0] — 2026-11-17

### Added
- **"Baixar capas" and "Baixar posts" in an Instagram profile's header**, right after the Hub button (`src/lib/shared/igDlButtons.js`, inlined into `bridge.js`). Each takes the posts of THIS profile the page has loaded so far (records whose surface is the page's, Posts and Reels tabs alike) and saves them one at a time through `FBW_DL_MEDIA`: a cover per post, or each post's video or photo with every carousel slide numbered. Nothing new is asked of Instagram: a reel's video link is the one the page's own media lookup brought in; a video still without one is counted and reported ("espere uns segundos"), and a second click retries only what did not come. While it runs, a ring fills and a click stops it; a green or red dot says how it ended. Icons approved on the mockup (`docs/superpowers/specs/2026-11-17-ig-baixar-perfil/`, not in git): Lucide's image-down and the extension's layers glyph.
- **A bulk save keeps its own folder** (`bulkDownloadPath`): `<configured folder>/<handle>/capas` or `/posts`, never bucketed, and kept even when no folder is configured.

Measured 2026-11-17 on the requests: the Reels tab ships covers only (1320 px) and the Posts grid ships video and cover together; a profile grid's carousels carry every slide's own link (@iivymooon: 3 and 5 photos). Not seen live in a browser: the agents' Chrome runs the public socialRadar build, not this one.

## [1.43.0] — 2026-11-16

### Added
- **Instagram's "Parceria paga" label travels with every Spy post (Hub 1.29.0, "Publis no nicho").** `lite()` (`main-world.js`) keeps `paid` from `is_paid_partnership` and `sponsors` from `sponsor_tags` (`sponsor.username` or `username`, up to 5); `spyGridPosts` (`bridge.js`) and `queuePosts` (`spyStore.js`) carry them to the Hub, which keeps paid posts out of its medians and outliers and lists the brands. A post that turns paid is sent again; unpaid posts keep the signature they had. Measured 2026-11-16: every grid post carries the flag (36 of 36 on three large accounts, all false; this build's capture: 16 of 16 with `paid: false`). No paid post was seen, so the sponsors' shape is not confirmed live.

## [1.42.0] — 2026-11-16

### Added
- **The first page of comments of every analysed Instagram video goes to the Hub, for "O que o público pergunta" (Hub 1.27.0).** The analysis tab is a hidden background tab, and measured 2026-11-16 a hidden post page never loads its comments (none in its HTML, no request, at `/p/<code>/` and at `/<user>/reel/<code>/`). So `igAnalysisCollect` (`bridge.js`), when the sweep did not ask for the thread, has the MAIN world read one page of `/api/v1/media/<pk>/comments/` (`firstComments` in `main-world.js`, once per post, through the normal comment path) and waits up to 8 s; measured end to end with this build in a test Chrome: 15 comments (of 30) in the analysis-marked tab. `preparePost` files them with the evidence as `comments: [{ text, likes, reply }]` (up to 100, 500 characters each); the Hub keeps them apart from the evidence, so the analysis and its hash are unchanged. One extra request per analysed post. TikTok videos send none yet.

## [1.41.0] — 2026-11-16

### Added
- **"Contas semelhantes" from the Hub (Hub 1.25.0).** The relay command `similar.run { username }` opens the Instagram profile in the Busca viral's small window and answers with the accounts Instagram itself suggests as similar: username, name, verified, private, picture (`similar` in `src/background/viralSearch.js`). No click and no request of ours: measured 2026-11-16, every profile load preloads `PolarisProfileSuggestedUsersWithPreloadableQuery` (doc `27929823133325729`, `{ module: "profile", target_id }`), whose `data.xdt_api__v1__discover__chaining.users` held 70 accounts; the IG capture (`main-world.js` → `__fbwIgSimilar` → `bridge.js`) keeps the last list and answers `FBW_IG_SIMILAR`. Shares the search's one-at-a-time lock, its Spy pause check and its login-page check; no list in 30 s answers `no_similar`. Measured end to end the same night: @sophieruffustarot's sheet in a local Hub listed 70 accounts.

## [1.40.0] — 2026-11-16

### Added
- **"Busca viral" from the Hub (Hub 1.24.0).** The relay command `search.run { platform, q, limit }` opens one keyword search in a small window of ours (the Spy's TikTok window: 440×780, never focused): `instagram.com/explore/search/keyword/?q=` or `tiktok.com/search/video?q=`. It sends no request of its own: the page asks for its results as it scrolls (`FBW_IG_SCROLL` / `FBW_TT_SCROLL`, 8 rounds), the capture scripts keep them as usual, and the worker reads them back with `FBW_IG_LIST` / `FBW_TT_LIST` every 3 s (`src/background/viralSearch.js`). It ends at 60 videos, after 4 polls with nothing new (30 s of grace before the first result), or at 80 s; on Instagram it then waits 6 s for the last page's views. The answer is the videos filed under that search (`search:<words>`), photos left out: link, author, caption, cover, views, likes, comments, shares and the author's followers (TikTok), date, duration. A leading `#` is dropped (Instagram's hashtag page crashes, measured 2026-10-19). Refused while the Spy has the platform paused (`rate_limited`) or while another search runs (`busy`); a search page that turns into the login page answers `login_required`. Measured 2026-11-16 end to end (local Hub, this build in a test Chrome with the shared profile's session): "tarot" on Instagram returned 60 reels with views in about 20 s; each scroll of the search page brings 24 more (`PolarisKeywordSearchExplorePageRelayPaginationQuery`). TikTok's search page was measured separately (12 videos a page with views and followers); a window that other windows cover is "hidden" and stops at the first page.

## [1.39.3] — 2026-11-16

### Changed
- **Our Instagram `/api/v1` calls carry the headers Instagram's own calls carry.** The views enrichment (`media/info`) and "Coletar todos" in Comentários sent only `x-ig-app-id` (and the CSRF token, for comments); they now also copy `x-ig-www-claim` and `x-asbd-id` from the page's own requests (the claim falls back to `sessionStorage['www-claim-v2']`), never inventing a value (`igApiHeaders` in `src/content/ig/main-world.js`, `IG_COPIED_HEADERS` in `src/lib/shared/igEnrich.js`). IShort, another extension, found `media/info` refused with 403 on many sessions without the claim. Measured 2026-11-16 in the shared Chrome: Instagram sends `x-asbd-id: 359341` (the `129477` IShort hard-codes is stale), and the built script's 25 `media/info` calls on `/explore/search/keyword/?q=tarot` all carried both headers and all answered 200.
- **The views enrichment stops for 5 minutes at the first push-back** (`igEnrichThrottled`): a 429/401/403, a 200 that is not JSON (the app shell or a login wall), or a JSON `fail` asking to wait or log in. Every enrichment fired in parallel used to keep going after Instagram started refusing. A 404 or a deleted post does not stop the rest; a post skipped during the pause is asked about again on its next sighting.

## [1.39.2] — 2026-11-16

### Fixed
- **The Instagram reel card sometimes came up with no views, no views/day and no engagement (only likes, comments, reposts, date).** Measured on `/reels/<code>/`: `media/info` filled the views about 1 s after load, before the bridge listened (document_idle), and the same reel arriving again in a views-less payload replaced the MAIN world's replay record (`scan()` in `content/ig/main-world.js`), so every replay the bridge asked for carried `play_count: null`. Whether the card had views depended on which of the two arrived first. `scan()` now merges into the buffered record (`mergeIgRecord`) instead of replacing it; the old duration-only patch there is folded into that.

## [1.39.1] — 2026-11-13

### Fixed
- **A morning catch-up batch that gave up on its tab cost the whole day's reading.** On 13/11 the 23:00 batch did not run (Mac off) and the catch-up at 07:18, seconds after the Mac woke with no network yet, ended with "a aba do Instagram não respondeu em 20 s"; every pending profile was charged an attempt, so the next try was 6 h later and the Hub's Top went out on numbers from the day before. An automatic batch whose tab does not answer now tries again in 5 min (`deferIgBatch`, `fbw_spy_state.igTabRetry`), up to 3 times per measurement day, without charging the profiles; after that, as before. A batch started by hand behaves as before.

## [1.39.0] — 2026-11-09

### Added
- **The Hub's "Ler agora"** (Hub 1.10.0): a ↻ on each profile card and sheet sends the relay command `spy.measure { profileId }`; `measureCommand` reads that profile now, sends the result to the Hub at once and answers `command_result` with the outcome (`unknown_profile` when the list here does not have it yet). The ↻ of the Spy list and the Hub's button share one function, `measureOne`.

### Fixed
- **TikTok daily reads failed since 2026-11-04** (`parse_failed` on every profile): without a fresh `_waftokenid` cookie (it lasts 5 min) TikTok answers the profile fetch with a JS challenge page ("Please wait…"). On that page the reading now opens its small window first (it passes the challenge and reads the videos), fetches the profile again, and does not open the window a second time. Measured in Edge on 09/11: @myllamurta read (512.999) right after the window.
- **The ↻ of a TikTok profile in the Spy list did nothing**: it went to the Instagram batch, which keeps only Instagram profiles. It now reads on TikTok.
- **One Instagram profile asked for by hand is read even when its views were read in the last 2 h** (the skip stays for "Medir agora" on all profiles).
- A failed ↻ says why ("A leitura não deu certo: …") instead of "Não consegui salvar a alteração".

## [1.38.0] — 2026-11-04

### Added
- **The player stats card drags on Instagram and on Facebook's `/reel/` player too**, each platform with its own saved spot (`CARD_POS_KEYS`: `sw_tt_card_pos`, `sw_ig_card_pos`, `sw_fb_card_pos`), so a drag on one never moves the others. Same rules as TikTok: the spot is 0..1 of the room inside the picture, holds for every video and window size, a double-click puts it back, dragging does not pause the video. Facebook's card sits inside the player (absolute, placed by CSS); it reads layout only while a spot is saved, so the 700 ms tick costs nothing by default.
- **Opções → Sobreposições → "Posição do card: Voltar ao padrão"** removes all three spots; open pages follow live.

### Changed
- The drag logic moved from `tt-relay.js` / `ttPlayerHost.js` into one shared module, `src/lib/shared/cardDrag.js` (inlined into the TikTok, Instagram and Facebook reel scripts); the TikTok key is unchanged, so a spot saved by 1.37.0 keeps working.

## [1.37.0] — 2026-11-04

### Added
- **The TikTok player's stats card drags.** Drag it anywhere on the picture and the spot is saved (`sw_tt_card_pos`, `{ x, y }` each 0..1 of the room the card has inside the picture), so it holds for every video, at any window size, and never lands off the picture. A double-click puts it back. Dragging does not pause the video (the pointer sequence is swallowed, as on the rail's buttons). A dragged Faixa card drops its centring nudge so it follows the pointer without a jump. Helpers `ttCardSpotOf` / `ttCardAt` / `ttCardSpot` in `src/lib/shared/ttPlayerHost.js`. TikTok only; the Instagram, Facebook and Pinterest players are unchanged.

### Fixed
- **Every player tick forced a full-page reflow.** `paintTxBadge` (`src/lib/shared/txLang.js`, inlined into all four content scripts) rewrote each BR/EN badge's text every 2 s even when unchanged, dirtying layout, so the next rect read paid for a relayout of the whole page, and the tiles' rewritten badges also woke the tile MutationObserver. It now writes only on change. Measured on TikTok's video modal, same video and scroll, 20 s: the extension went from 93.5 ms to 48.3 ms (`playerHost` 47.3 → 0.4 ms, `renderTileOverlays` 12.5 → 6.2 ms).

## [1.36.1] — 2026-11-04

### Fixed
- **TikTok's video modal (opened from a profile or grid): the rail and the stats card sat on the black stage, off the video.** There the `<video>` spans the whole stage (measured 1136×1091) and letterboxes the picture with `object-fit: contain` (614 px wide), so hanging both on the element's rect put the rail on the stage's left edge, over TikTok's close button, and the card's right edge on the stage's right edge. `ttPaintedRect` (`src/lib/shared/ttPlayerHost.js`) now gives the box the picture actually covers: the rail sits in the black margin 8 px left of the picture, the card inside it, flush right. The feed and the direct `/video/` page (`object-fit: cover`, no margin) are unchanged except that the player card now sits at 60% of the height instead of 55%. Placement measured live: `placeTtRails` costs 6 ms in 20 s including 40 scroll steps.
- `export:public` failed its test run: `analysisCollect.tiktok.test.js` only tests `preparePost`, a `@private` region; it is now in `PRIVATE_FILES`.

## [1.36.0] — 2026-11-03

### Changed
- **New socialMate icon** (the same mark as the hub app): a dark tile with a blue-to-lilac flame and a sparkle. Replaces `public/icon.svg`, the toolbar/store PNGs `public/icons/icon-{16,32,48,128,256}.png` (rendered with resvg, palette PNG8: 481 / 777 / 1189 / 3504 / 8957 bytes), the in-page hub button's flame on Instagram, Facebook and TikTok (`HUB_BTN_MARK`), and the website logo. The public build (socialRadar) keeps its own radar mark, untouched.

## [1.35.0] — 2026-11-03

### Changed
- **Facebook and Pinterest get the new rail look too**, following the same Cartão /
  Faixa choice in Opções (now titled just "Estilo"). Facebook: the reels tab's tiles
  and the reel player (`fb/reels-capture.js`) and the feed videos' and photos'
  buttons (`transcription/inject.js`) share one capsule; the reel stats lead with
  views and the reach chip (graded on the same tiers, `ttFormat.js` now inlined
  there). Narrow reel tiles (the reels tab runs ~140 px) get the short numbers in one
  column, so the card stays clear of the buttons; under Faixa, Facebook's and
  TikTok's own view counts at a tile's foot are hidden, since the strip prints the
  same number. Pinterest's pin buttons and the open pin's stack use the capsule as
  well, the latter with labels opening leftward. A glyph swap (Pinterest's ✓/✗)
  keeps the button's label (`setOverlayBtnState`). The BR/EN menu and its badge use
  the same palette everywhere.

## [1.34.0] — 2026-11-02

### Changed
- **The Instagram and TikTok rails have a new look, in two styles.** The buttons sit
  in one capsule with each button's name sliding out beside it on hover; the stats
  lead with views (likes on a photo) and the reach chip, then the rest. Opções →
  Sobreposições picks the style with a picture of each (`sw_ovl_style`, followed live
  by open tabs): **Cartão** puts the numbers in a small card in two columns, half the
  old rail's height; **Faixa** writes them straight on the photo over a dark gradient
  and shows a grid tile's buttons only while it is hovered (the open player keeps
  them). Shared by both platforms in `lib/shared/railTheme.js`; still no
  backdrop-filter. The reach tiers use the app's palette on the page (the panel keeps
  `REACH_TIERS`' colours). The Instagram stories rail and the player's progress bar
  follow. Facebook and Pinterest keep their rails for now.
- **Fontes (private) is the rail's last button**, not a pill over any hovered photo:
  a reel's or video's cover, the photo, or every photo of a carousel / TikTok photo
  post, one `FBW_FONTES_SEND` each (`lib/shared/fontesSend.js`). The button says how
  it went ("Nas Fontes", "2 nas Fontes, 1 já estava", "Abra o UGC Factory"). It
  exists where the rail does — grids, the open post, reels — so the home feed has
  none. `content/fontes/fontes-button.js` and `lib/shared/fontesPick.js` are gone.

## [1.33.0] — 2026-11-02

### Changed
- **A TikTok video without TikTok's caption file is transcribed by Whisper.** The
  Hub's analysis job for a TikTok video now goes through the same transcription as
  the panel's TikTok button (`transcribeForAnalysis` with `platform: "tiktok"`):
  TikTok's own caption file first, Whisper on the video when there is none or it
  fails. The transcript is filed in the Library too, with the author, picture and
  numbers. 1.31.0's own WebVTT reader (`lib/ttVtt.js`) duplicated the background's
  and is gone.

## [1.32.0] — 2026-11-02

### Added
- **The Hub button on TikTok and Facebook.** Instagram's "Trackear no Hub" mark now
  sits on a TikTok profile right after the "…" (a 44 px circle in the neighbours'
  colour) and on a Facebook profile right after the name (measured: a 32 px
  `span[dir=auto]`, no h1). Same states and the same `FBW_SPY_SAVE`; your own
  profile gets none (TikTok: the nav's profile link; Facebook: the `c_user` id,
  so an own profile under a vanity name still shows it). The profile-URL rules
  moved to `lib/shared/spyProfileUrl.js` so the pages and the panel share them.
- **A sky dot that pings, so the button is noticed.** Not tracked yet, the button
  carries a sky dot where the green one goes once tracked, and the dot pings three
  times when the button appears, then rests. On all three networks; nothing moves
  with reduced motion on.

## [1.31.0] — 2026-11-02

### Added
- **TikTok videos and stories every day, in a small window of ours.** A hidden tab
  never paints, so TikTok never asks for the grid there (1.30.1). A new unfocused
  window (440×780, top left) is visible to the page: measured, TikTok asks for the
  grid itself (200, 35 videos) and for the stories. The daily reading now opens
  each saved TikTok profile in that window after the profile numbers, waits up to
  45 s for the videos, and closes it; a page that brings no list is recorded as a
  failed Reels reading. A stories pass opens the window only when the profile page
  says a story is up (30 s). The owner's own visits still feed the Spy as before.
- **TikTok videos in the Hub's analyses (Hub 1.2.0).** A Hub job for `tiktok:<id>`
  opens the video's page in the same small window, takes the record the page
  brings, downloads the video through TikTok's Referer (TikTok CDN only) and files
  TikTok's own captions (WebVTT, `lib/ttVtt.js`) as the transcript, with timings.
  No caption file means no transcript from here (no Whisper fallback for TikTok).
  TikTok paused for the Spy → the job stops with `tiktok_paused`.

### Fixed
- The "Vídeos de @x" line in the record said "1 lidos", and said nothing of a daily
  reading.

## [1.30.1] — 2026-11-02

### Fixed
- **TikTok Spy: no tab of ours, and the record says so.** 1.29.0 opened each saved
  TikTok profile in a background tab to read its videos. Measured that evening: a
  background tab never paints, so TikTok never asks for the grid there (0 requests
  in 15 s, with or without a faked visibility), and asking for it ourselves through
  the page's fetch got empty answers after a few tries. The tab and the request
  were taken out in the 1.30.0 tree (shipped with the Fontes button). Now: the
  daily reading gets the exact numbers from the profile page alone; the videos and
  stories come when a saved profile is open in a visible tab, or its stories show
  up in the story tray. 1.30.0's name still said 1.29.0.

## [1.30.0] — 2026-11-02

### Added
- **"Fontes" button (private build).** Over any photo on Instagram or TikTok, a pill
  sends it to ugc-factory's "Fontes de look" library: the biggest file the page has
  for it (the widest srcset entry, else its own src — on Instagram's feed the src is
  already the 1080–1440 px original), with the post link and the network. The worker
  fetches it (TikTok through its Referer rule) and posts it to
  `127.0.0.1:3210/api/flow/sources` with the `x-ugc-fontes` header; anything but
  JPG/PNG/WebP becomes a JPEG 95 first. The pill answers "Nas Fontes", "Já estava nas
  Fontes" (the app dedupes by content) or "Abra o UGC Factory" when nothing answers.
  Instagram lays a transparent layer over its photos, so the photo under the pointer
  comes from `elementsFromPoint`. `fbw_fontes_base` in storage points the worker at
  another address. Left out of the public build and its export.

## [1.29.0] — 2026-11-02

### Added
- **TikTok in the Spy.** A saved TikTok profile is measured once a day, one per
  minute like Facebook: `GET tiktok.com/@<key>` (no tab) gives the exact followers,
  following, videos and total likes, the bio, the link and when the account was
  created (`__UNIVERSAL_DATA_FOR_REHYDRATION__` → `webapp.user-detail`). Its videos
  come from `/api/post/item_list`, which only the page can sign: a background tab
  opens the profile and the TikTok capture hands the grid to the worker
  (`FBW_SPY_TT_POSTS`), then the tab closes (45 s at most). Each video carries
  views, likes, comments, shares, saves, reposts, duration, caption, audio, the AI
  label, hashtags, pinned, photo post and whether a transcript is ready. A visit to
  a saved profile feeds the same path without a tab. Needs hub 1.1.0.
- **TikTok stories in the swipe file.** Stories a tracked account shows on its
  profile page or in the story tray are kept (`FBW_SPY_TT_STORIES`); the stories
  passes fetch the profile page first and open a tab only when it says a story is
  up. Media go through TikTok's Referer rule.

## [1.28.0] — 2026-11-02

### Added
- **Spy, Facebook stories.** The stories pass now reads the tracked Facebook
  profiles too: `GET /stories/<storyRef>/` with the session (no tab, so nothing is
  marked as seen) carries the profile's bucket under `unified_stories_with_notes`.
  Each card becomes a story like an Instagram item: video (HD progressive, length
  from the DASH manifest) or photo, time, expiry (`reply_thread_expiration_time`),
  link sticker, music and the reactions at capture. A profile without a storyRef
  has no story to read. Photo stories were not measured live. Needs hub 1.0.0.
- **A paused platform no longer stops the other.** The pass skips the profiles of
  a platform paused by an earlier 429/login and goes on with the rest; a Facebook
  login wall pauses Facebook, not Instagram.

## [1.27.0] — 2026-11-02

### Added
- **Spy, Facebook: bio and link.** The daily reels-tab reading now sends the
  intro text under the name (`profile_status_text`) and the link Facebook marks in
  it. The link is cut out of the bio by Facebook's offsets, which count code points
  (an emoji is one), not UTF-16 units. Hub fields `bio` / `externalUrl`.
- **Spy, Facebook: each reel's numbers, AI mark and audio.** Reels sent to the hub
  carry likes and comments (exact), shares (abbreviated), the caption, Meta's AI
  mark (`ai_generated_detected_info.gen_ai_transparency_type`, raw: NONE,
  PAIGM_CLASSIFIER, PROVENANCE_…) and the audio (`track_title`,
  `is_original_audio_on_facebook`). Needs hub 0.99.0.

### Fixed
- **First reels page lost its numbers.** The reels-tab HTML ships likes, comments,
  shares and the AI mark in other blocks than the reels list, and only the list was
  read. `parseFbReelsHtml` now reads those blocks too and `reelsStart` keeps only
  the profile's reels. Checked on two live profiles: 10 of 10 reels complete.

## [1.26.2] — 2026-11-02

### Fixed
- **Facebook feed, search and hashtag: Like found again.** Posts now read
  `React with Like to X's post` and `Remove Like from X's post`, which matched
  nothing, so inline comment "Like" buttons could be picked instead. Like and
  Comment now anchor on `data-ad-rendering-role`, which is not a translated string.
  Liked labels match by prefix. Checked live in en; other reactions not measured.
- **Facebook counts read the new labels.** `COUNT_LBL` accepts the count suffix and
  `Comment on X's post`; the feed row returned `null` before. The comment scraper's
  opener accepts the same forms.

## [1.26.1] — 2026-11-02

### Fixed
- **Facebook Reels: Like and Comment found again.** The reel rail now appends a
  count to its labels (`Like, 6.8K reactions`, `Remove Like, 6.8K reactions`,
  `Comment, 431 comments`), so the exact-membership checks matched nothing and
  `fbActiveReelContainer` lost the active reel. `fbAria` now keeps only the part
  before the comma. Checked live on an English account, on an unliked and a liked
  reel; pt-br labels not measured.

### Known issue
- The feed changed its labels too (`React with Like to X's post`,
  `Comment on X's post, N comments`) and is not covered here. Neither are the rail
  labels in `COUNT_LBL` (`src/lib/shared/fbCounts.js`).

## [1.26.0] — 2026-10-30

### Added
- **TikTok: the rail on the photo view.** `/@user/photo/<id>` has no `<video>`, so the rail now hangs on its swiper, with "Baixar fotos", cover, comments and like, below TikTok's close button. A photo post in For You still has no rail: none appeared in the feed to measure.

### Fixed
- **TikTok: closing a video or a photo takes its rail with it.** The rail stayed floating over the grid, on every player since the rail moved to its own layer.
- **TikTok: a long collection keeps its first videos.** The bridge held 500 videos while a collection reaches about 960 and the capture keeps 1200, so the oldest ones silently left the panel, the spreadsheet and the ZIP. It holds 1200 now.

### Checked on the installed public build, with the real session
- Pinterest's real `document.open()` boot: 21 and 17 buttons at +174 and +239 ms, where it used to stay at 0.
- TikTok: grid 32 of 32 rails, a real ZIP to `✓ 4/4`, stop and resume, For You 3 of 3, Stories with data.
- Facebook: "Miniaturas" and "Vídeos" with both stops.

## [1.25.0] — 2026-10-30

### Added
- **TikTok: photo posts and photo stories.** They used to have no rail and nothing to download (9 of 19 stories on a real feed). The capture now reads the slides at full size (`imagePost`, 1440x2788 measured), so a photo tile gets the rail with "Baixar fotos", and the Ordenar, Playlists and Stories panels download them. One photo lands as a file; several land as one ZIP named after the post. Not on the `/photo/` page or a photo post in For You: the player rail hangs on a `<video>`, and those have none.

### Changed
- **TikTok: "Tudo" and "Tudo em HD" save one ZIP and can stop.** They used to drop loose files with no way out. The ZIP follows the filters and order you see, and holds videos and every slide of a photo post. A second click stops and saves what it has; the next one takes only the rest. The run lives in the panel (`lib/bulkZip.js`), so it survives walking around TikTok and switching tools, and closing the panel ends it. Only one runs at a time. Same archive path as Facebook (`FBW_ZIP_ADD`, `FBW_ZIP_FINISH`), which now installs the TikTok Referer rule when it needs it. The loop itself moved to `lib/shared/bulkDownload.js`, one definition for both.

## [1.24.2] — 2026-10-30

### Fixed
- **TikTok: the first download no longer alters the site's own API calls.** The session rule that adds a Referer for the CDN also matched `www.tiktok.com`, so from the first download until the browser closed every API call of the page left with `Referer: https://www.tiktok.com/` instead of its real page. It now excludes requests the site itself starts (`excludedInitiatorDomains`). Checked in the real browser: the page's Referer is intact on 20 of 20 calls, and the extension's own fetch still gets 206 from the video CDN, where it gets 403 with no rule.
- **TikTok: the rail is back on For You.** The player's card no longer holds a `/video/` link, so the open video had no id and the rail silently never appeared. The id now comes from the player's wrapper (`xgwrapper-<n>-<id>`). Checked on the real feed: 4 of 4 videos, with TikTok's own numbers.
- **TikTok: the first videos of For You are captured.** They now arrive server-rendered in `webapp.updated-items` and no API response carries them, so the first three videos had no record and nothing to download. Read at document_start with the rest of the blob, 1080p included.
- **TikTok: Stories capture again.** The site now loads them in one call for the accounts you follow (`/api/story/batch/item_list/`), which the capture did not recognise, so the tab stayed empty. 19 stories from 10 accounts on the real feed. Photo stories keep their cover but have no media to download.

## [1.24.1] — 2026-10-30

### Fixed
- **Pinterest: the card buttons never appeared on the home feed.** On a logged-in home, Pinterest's own boot script (`writeDocument`, inline) can call `document.open()` and write the page in, 1.6 s after the content script started. That replaces `<html>` and `<body>` and erases every listener, so the overlay's observer went silent: 48 tiles, 0 buttons after 20 s, and neither scrolling nor switching tabs woke it. It watches `document` now, which survives, and re-adds its `visibilitychange` listener. Its stylesheet is found by id instead of a flag, because `document.open()` takes the `<head>` too and the buttons would have come back unstyled.
- **Pinterest: the buttons arrive with the images.** The render waited for a 300 ms gap in a grid that mutates for seconds during boot, then for idle time. It is throttled now (150 ms, then idle up to 200 ms): 0.9–1.4 s after the images became 0.2–0.3 s, and 505 ms became 371 ms when scrolling. Same long tasks, no React errors. A tile that gains its size without a DOM mutation is retried, at most 20 times.

## [1.24.0] — 2026-10-30

### Changed
- **"Miniaturas" works like "Vídeos".** The covers of a run go into `<perfil>-fb-miniaturas-<data>.zip` at 1080x1920, instead of loose files. A click while collecting ends the collection and downloads what came; a click while downloading saves the ZIP with what it has. The button moved from `inject.js` to `reels-capture.js`, where the collection and the records live, so both buttons are one code path (`runBulk`) and only one runs at a time.
- **The panel's links run the same ZIP.** "baixar todas as miniaturas" used to save only the reels already loaded, as loose files, with no way to stop. It now starts the page's run (`FBW_FB_REELS_BULK`), and "baixar todos os vídeos" is new beside it. A second click stops, and the links show the same progress as the bar, every 3 s.

## [1.23.0] — 2026-10-30

### Changed
- **"Vídeos" saves one ZIP instead of loose files.** The reels of a run go into `<perfil>-fb-reels-<data>.zip`, filed with the other archives. The tile's own download button still saves a single MP4. The archive is built in the offscreen document, one reel per message (`FBW_ZIP_ADD`, `FBW_ZIP_FINISH`, `src/lib/zipJobs.js`), so the content script keeps the pace, the progress and the stop button. Each file stays a Blob, which Chrome can spill to disk. An archive closes at 2 GiB and the next one opens as `-parte2`. Checked with a real run of 50 reels (79.9 MB, `unzip -t` clean) and a 2 GiB blob through `chrome.downloads`.
- **A click while collecting ends the collection and downloads what came.** A click while downloading saves the ZIP with what it already has. The next run leaves out only what is in a saved ZIP, so a failed archive costs nothing, and a reel saved on its own from the tile is included.

## [1.22.0] — 2026-10-30

### Added
- **"Vídeos" in the Facebook Reels sort bar.** Next to "Miniaturas": one click scrolls the grid to the end and downloads every reel, one at a time, to the usual videos folder. Nothing is opened: the grid's records already carry the MP4, in the page's own data and in every pagination page (50 of 50 reels measured on `/lovethelawofattraction/reels/`). Files are 720x1280 H.264 + AAC, the progressive rendition Facebook serves. A second click stops; the next one resumes and skips what this page already saved. It follows the panel's filters and sort. One click collects up to 80 scroll rounds (about 800 reels at the 10 per round measured); the button then reads "tem mais" and the next click scrolls on from there. `src/content/fb/reels-capture.js`, `fbBulkDownload` in `src/lib/shared/fbReelActions.js`.

### Changed
- **The reel record stores hold 2000 reels, up from 1000** (`video-capture.js`, `reels-capture.js`), so a long collection does not evict the MP4 of the first reels before they are downloaded.

## [1.21.0] — 2026-10-28

### Added
- **Routines switch at the top of the Spy tab ("Rotinas automáticas").** One switch now covers everything the Spy does on its own: the 23:00 pass, the Facebook reels job, the stories passes, the measurement of a Facebook profile when it is visited, and the hub's line (the WebSocket that brings the Top's collection jobs and "Coletar stories"). Off, the extension only saves profiles, sends what the owner visits (passive capture) and measures one profile at a time. **The private build ships it off:** a browser profile that just got the extension inherits the hub's whole list, and a fragile account should not read a hundred profiles on its first night. Installs that had already run passes keep the routines on (`settleRoutinesSwitch`, once, on update); the public build keeps them on by default. The switch replaces "Atualizar perfis salvos uma vez por dia" in Opções (same key, `fbw_spy_prefs.daily`, read through `autoOn()`); the Instagram cap stays there. `src/lib/spyStore.js`, `src/background/spy.js`, `src/background/spyStories.js`, `src/background.js`, `src/components/tools/SpyTool.jsx`, `src/components/ui/OptionsModal.jsx`.
- **"Medir" on one Instagram profile.** The per-profile button the Facebook rows had is now on Instagram rows too: a manual batch of that profile alone (followers, the week's grid and the Reels tab, in the usual background tab), routines on or off. It counts against the day's Instagram cap and skips a profile whose views were read in the last 2 h, like "Medir agora". `FBW_SPY_MEASURE_ONE` → `measureIgProfile`.

### Changed
- With the routines off, "Medir agora" (every profile) is refused and hidden; the panel reads "rotinas desligadas" where it said "medição desligada em Opções". A stories pass in progress stops at its next tick when the switch goes off.

## [1.20.1] — 2026-10-28

### Fixed
- **A resumed run no longer reloads the page forever on a Facebook login screen.** Measured 2026-10-28: a profile whose Facebook session had dropped kept bouncing between `/reel/` and `/index.php?next=…/reel/` ("Continuar como …"). The resume IIFE navigated to the mode's target before checking for a wall, and that saved-account page has no email/password fields, so `detectStop` did not see it. Now a resumed run checks the page first and halts (`barreira de login`), and `/index.php` or `/login` with a `next=` parameter counts as a login wall. `src/content.js`.
- **The Reels niche gate fails closed.** `getRelevanceInfo` fails open (score 1) so a model hiccup never blocks the posts loop, where the score only nudges the like chance; in Reels the score decides save/like/follow outright, so a failed, errored or stalled model (no answer in 8 s) now means "only watched" (`· nicho indisponível (modelo não respondeu) — só assistiu`). The relevance model is preloaded when a gated Reels run starts. Checked live on Facebook: every reel scored and logged, nothing acted on with an unreachable bar.

## [1.20.0] — 2026-10-28

### Added
- **Warm, Reels: the niche-relevance gate now applies to Reels too.** With a `keyword` and `relevanceMin > 0` in `FBW_START` settings, a Reel is saved, liked or followed only when its caption's cosine to the keyword reaches `relevanceMin`; the rest are just watched, logged as `· fora do nicho (rel 0.07 "caption…") — só assistiu` / `· dentro do nicho (rel 0.29 "…")`. Until now the gate lived only in the posts loop (modes A/B). Why: a Reels feed has no niche URL — measured live 2026-10-28 on Facebook, `/search/reels/?q=` answers "This content isn't available right now" and the For-you feed of a warming account was 1 in 6 on-niche — so engaging only with on-niche Reels is how a niche reaches that feed. Off by default (`relevanceMin` 0), so the panel's runs are unchanged. Calibrated live with "manifestation soulmate twinflame": a twin-flame caption scored 0.29, tarot 0.13, unrelated captions -0.05–0.09; the orchestrator that sends these settings (adspower-autom) uses 0.2. `doVideoActions` in `src/content.js`.

## [1.19.1] — 2026-10-28

### Fixed
- **Warm, Facebook feed mode: the engine finds posts again instead of scrolling until it gives up.** Measured live 2026-10-28 on facebook.com (en): the home feed has no `[role="feed"]` any more (0 on the page, before and after scrolling); the list is a plain div, one post per item, each post the outermost `[aria-labelledby]` unit inside `[role="main"]`. `fbPickPost` only looked inside `[role="feed"]`, so it returned nothing forever. New `fbFeedPosts()` tries `[role="feed"]` first and falls back to those units; the empty-scroll progress count uses it too. Verified by running the engine's own code read-only against the live feed: 4 posts picked in 8 scrolls, each with its post key, author, menu and Like control; the unit count grew 1 → 19. `src/content.js`.

## [1.19.0] — 2026-10-28

### Added
- **A public, open-source build from the same tree: socialRadar.** `npm run build:public` (`PUBLIC=1`) drops the hub, the Instagram Scraper export and the warm engine; `// @private` / `// @public` regions pick each variant (`src/build/stripRegions.js`), and `npm run export:public` writes the open-source tree and runs its tests and build there. This private build behaves as before (bundles compared unminified: only reordered declarations). Details: `docs/ARCHITECTURE.md` §9.
- **Public build only:** the Spy runs on a local hub (the hub's spy code on sql.js in the service worker, persisted to IndexedDB, `src/hub-local/`), with its dashboard as an extension page (`dashboard.html`, the hub's Spy panel without the AI reports), opened from a highlighted **Painel** button in the side panel header. Its own name and mark: socialRadar, a radar on the same squircle (`public/icon-public.svg` → `public/icons-public/` via `scripts/gen-icons.mjs`). Verified live: Spy save + "Medir agora" on a real Instagram profile, dashboard and Ordenar with real data.
- `npm run setup` (`scripts/fetch-assets.mjs`): the models, ffmpeg core and ORT wasm pinned to their upstream sources by sha256.
- `docs/store/`: Chrome Web Store listing, permission justifications and images (from synthetic data) for the public build.

## [1.18.0] — 2026-10-26

### Added
- **Spanish transcription.** The language picker (page menus, Arquivo, Opções) has a fourth option, **ES / Español**, between EN and AUTO. Whisper gets the `es` token; Facebook picks its Spanish caption track when there is one; TikTok tracks named `spa`/`es` and transcripts made in ES get the "ES" badge. Automático is unchanged (still decides between EN and PT only). Verified live 2026-10-26 in the real install: one synthetic Spanish clip through the offscreen Whisper came out in Spanish with `es` and as mangled English with `en`. `src/lib/shared/txLang.js` (regenerated inline into the content scripts), `src/lib/transcriptionLanguage.js`, `src/lib/shared/fbVideoMedia.js`.

## [1.17.2] — 2026-10-25

### Fixed
- **The Hub no longer shows "extensão desconectada" for minutes after the Mac wakes.** Measured 2026-10-25: lid opened at 07:57:11, the Mac worker was back at 07:57:16, the extension only at 08:00:06. After 6 failed connects the analysis relay waited 5 minutes between tries, and the minute alarm's `ensure()` did nothing while a retry was pending (timers also stand still while the Mac sleeps). Now the 5-minute mode is gone (2–60 s backoff), and the alarm connects at once, backoff or not. `src/background/analysisRelay.js`.
- **Only a refused token stops the relay.** The Hub closes with 1008 for a wrong token, a malformed hello and a hello that came late; the extension took every 1008 as a wrong token and stayed off until the token changed. Now only `unauthorized` waits; the others retry.
- Two wake-ups at once (start-up and the alarm) opened two sockets; now one.

## [1.17.1] — 2026-10-22

### Fixed
- **Vídeo das análises: a post whose page hands no video link no longer ends in `collect_video_missing` (`unavailable: no_link`) when its public embed page has one.** The collector reads `/p/<code>/embed/captioned/` once per job, logged out (`credentials: "omit"`), and takes the video only when the embed names the same post. It also serves the transcription and a link that is still expired after the page's fresh look. Measured live 2026-10-22: the embed carries the post as a JSON string (`contextJSON` → `gql_data.shortcode_media`) whose `video_url` is a progressive MP4 on the CDN; the real collector, with a page stand-in that gave no link, downloaded it (9.3 MB, `ftyp`, 720×1280) and handed the same link to Whisper. `igEmbedVideo` / `fetchEmbedVideo` in `src/lib/analysisMedia.js`, `embedOnce` in `src/background/analysisCollect.js`. The panel's "Agora" says "· embed" next to the size when it is used.

## [1.17.0] — 2026-10-22

### Added
- **Comentários (Instagram) → "Coletar todos".** On the post open in the Instagram tab, the page reads the whole thread through Instagram's own REST endpoints — top-level pages, then the replies of every comment whose preview is short — one request every 4–8 s, with likes, reply counts, dates and who each reply answers. A 429, Instagram's wait message or a login wall stops it and keeps what came in; "Parar" stops it at once and a second press carries on from the same cursor. Measured live 2026-10-22: 15 comments a page, `next_min_id` paged by `has_more_headload_comments`, replies paged head-first by `next_min_child_cursor` (`src/lib/shared/igCommentPages.js`, `collectThread` in `src/content/ig/main-world.js`). On a 60-comment post it read 40 comments and 6 replies (every reply the comments announced) in 6 requests; Instagram's count includes comments it does not serve.
- **CSV and XLSX exports** next to JSON: one row per comment, replies under their comment, with "Responde a", the parent's id and the profile link (`igCommentRows`, `toCsv` in `src/lib/igComments.js`).

### Changed
- A post's comment store holds up to 10,000 comments (was 3,000), so a full collection is not cut.

## [1.16.0] — 2026-10-22

### Added
- **Hub button on an Instagram profile.** The socialMate mark sits right after the "…" (Opções) in a profile's header, on the posts, Reels and tagged tabs. A click saves the profile to the Spy list, so it reaches the Hub without opening the panel (`FBW_SPY_SAVE`, as the panel does). Not tracked, it is an outline in Instagram's own text colour; tracked, it is the extension's sky square with a green dot. A click on a tracked profile only says "Já trackeado no Hub": stopping a track stays in the panel and the Hub. Hidden on your own profile (its header links to "Editar perfil"). `src/lib/shared/igHubButton.js`, wired in `src/content/ig/bridge.js`.

## [1.15.5] — 2026-10-20

### Changed
- **The daily measurement runs at 23:00–23:29, not after midnight.** The owner turns the Mac off at night; the pass ran at 00:10–01:29 and, with the Mac off, only when the browser came back, near or after the 07:00 analysis. The measurement's day now starts at 23:00 (`MEASURE_SHIFT_MS`, `measureDayKey` in `lib/spyStore.js`): what is due, the attempts and the panel's "medidos" follow it; the days readings are filed under and the daily caps stay the calendar's. A pass missed at 23:00 still runs when the browser is back.
- **The stories passes' slots start at 23:00 too, with the same 0–29 min spread** (was midnight plus 10–89 min): with 2 passes a day, 23:00 and 11:00.

## [1.15.4] — 2026-10-20

### Fixed
- **The Reels tab is read even when the profile's numbers arrive first.** A batch asked a profile's page for its Reels tab (the views) only when the page fired "complete" while the profile was still the batch's current one; the followers often arrive in the page's first second and clear it, and the Reels tab was skipped. Measured in Edge: 12 of 18 profiles on the night of 2026-10-20, and 2 of 18 in a "Medir agora" at 19:39 the same day — followers read, no views. The batch now keeps the profile it opened (`igBatch.opened`) and asks its Reels tab on "complete" either way; after the last profile's followers the tab stays open for that reading, or until the next step.

### Known
- Not reproduced, not fixed: on the same night 6 profile pages opened with nothing on them (no posts, no Reels tab, no numbers).

## [1.15.3] — 2026-10-19

### Fixed
- **A visit no longer counts as an Instagram measurement.** Opening a saved profile in a tab of your own reads its followers only, but it set `lastMeasuredAt`, which the batches used to decide what was measured. A profile you keep open therefore went last in "Medir agora" (and a cap cut it), was dropped from a running batch by a visit made meanwhile, and could be skipped by the daily pass — its views were never read (@agnestarot_, all of 2026-10-19). An Instagram profile is now measured when its views (Reels tab) were read: `measuredAt()` in `lib/spyStore.js`, from `fbw_spy_state.igViewsAt` (this browser) or the hub's `viewsReadAt` (any browser, hub 0.38.0). The daily pass, "Medir agora" (order: never-read views first), a running batch, the 2 h skip and the panel all use it.
- **The 2 h skip works from the first click after an update:** it counts the hub's `viewsReadAt`, not only the readings this version made.

### Changed
- Panel: an Instagram profile with only its followers read says "só seguidores lidos · views na próxima medição", and "Hoje: x de y medidos" counts views read.
- A profile whose views fail every day (a private one) is tried twice a day, like any failed reading, instead of once.

## [1.15.2] — 2026-10-19

### Fixed
- **Opções → Leituras do Instagram por dia:** the number was saved only on blur, so closing the modal with Escape or a click outside kept the old value (a cap changed to 100 stayed 50). It is now saved when the modal closes too.

### Changed
- The Instagram cap goes up to 200 (was 60). It is a safety ceiling; the real protection is the 12-hour pause on the first 429 or login wall.
- **Medir agora** skips Instagram profiles whose views were read in the last 2 h (`fbw_spy_state.igViewsAt`), so the daily cap goes to the profiles behind instead of re-reading the same ones; the log says how many were left out, or that all were fresh. "Medir este perfil" is unchanged.

## [1.15.1] — 2026-10-19

### Fixed
- **Views dos reels do Instagram:** since 2026-10-16 Instagram sends the profile tabs' queries to `/api/graphql` (the first load still uses `/graphql/query`). The week reading only noted requests to `/graphql/query`, so every Reels-tab reading ended in `no_reels` and no views per period reached the Hub for three days. Both endpoints are noted now, and the extra pages go to the endpoint the page itself used (`src/content/ig/main-world.js`).
- **Vídeo das análises:** the analysis tab answered as soon as the post was named, even by a grid or "more posts" payload without the video links, and the video was then reported unavailable. A reel now waits (within the same 20 s) for its own payload's links (`src/content/ig/bridge.js`).

### Changed
- A video that could not be collected is reported to the Hub as `collect_video_missing` with why (`unavailable: no_link`, `unavailable: download_failed`, `expired`…), so the run's log and the Hub's collection health say which step broke.

## [1.15.0] — 2026-10-19

### Added
- **Stories das contas trackeadas (Hub):** for every Instagram profile with "Trackear stories" on in the Hub, the worker reads `instagram.com/stories/<user>/` with the session — no tab, no click, so nothing is marked as seen — reduces each story (times, duration, link sticker unwrapped, music, mentions, AI label) and sends the Hub the metadata, a 144 px WebP poster and the whole video or photo, one story in memory at a time. `src/lib/spyStories.js` (parser, reducer, slots), `src/background/spyStories.js` (the pass).
- **Passes by slot:** the local day split in `passesPerDay` slots (Hub setting, default 2), one pass per slot after a 10–90 min jitter; a slot whose window closed is never run late. One profile per 20–40 s step, the job persisted and resumed by the Spy's minute tick (alarm `fbw-spy-stories`). A 401/403/429 or a login wall pauses Instagram like the other readings.
- **"Coletar stories" (Hub button):** the relay socket now takes `command` frames (`stories.collect`) and answers `command_progress` per profile and `command_result`; the hello advertises `capabilities.commands`. A pass already running answers `busy`.
- **Leituras:** readings of kind `stories` (`pass` or `manual`), with the stories added; history lines in the Spy panel for the pass's start, each profile and the end.
- `putStoryMedia` in `lib/syncClient.js` (raw `PUT` of a story's poster or media); `toThumbBlob` in `lib/thumbCache.js` (the thumbnail as a Blob, `toDurableThumb` now wraps it); medias that could not be sent wait in `pendingMedia` (3 tries, 30 h).

### Changed
- The Spy's queue has a `stories` kind; the Hub's `settings.stories` (passes per day, days kept) is kept in the Spy state after every list.

## [1.14.1] — 2026-10-17

### Fixed
- **Transcripts filed by the Top analysis had no author, picture, numbers or date** (four Library/Acervo cards on 17/10 showed "desconhecido" and "sem prévia"). The analysis' collection built its own transcription request and left the post's metadata out. Both Instagram paths now take it from one function (`igTranscriptMeta` in the bridge), the collection hands it to the transcription, and a transcript it finds already done without author or picture is completed (never transcribed again).

## [1.14.0] — 2026-10-17

### Added
- **Análises do Top (Hub):** the extension takes the Hub's collection jobs over `/ws/socialmate-extension` (Acervo sync token in the first frame). Each job opens the post in a background tab of its own (`#socialmate-analysis`), reads the full caption and the video renditions, fetches a 720p MP4 (100 MiB / 10 min cap, one fresh look on an expired link), uploads it under the task's lease, runs the extension's Whisper job when the Acervo has no transcript, and files the evidence. Comments are not collected for the analysis: their count is a number the Hub already has. Each step is reported live to the Hub's "Agora" panel; unacknowledged results survive reconnects and worker restarts.
- **Instagram Scraper destinations** (Opções → "Instagram Scraper"): local and production backends, each with its own outbox and confirmations, a presence socket and a connection test. Posts with the full caption (up to 20,000), comments and finished Instagram transcripts reach `/ingest/socialmate`.
- Ordenar: **Transcrever todos** (one Whisper job at a time) and **Comentários de todos** (up to 15 listed posts, one at a time in a tab of its own, 20–40 s apart) for the Instagram Scraper destinations.
- Comentários: **Abrir respostas** on the open post (200 comments, 20 presses or 90 s), saying where it stopped.

### Changed
- Instagram is shared with the Spy: the Spy's pause stops the collector, a running Spy batch makes it wait, and a login wall or rate limit seen by the collector pauses the Spy too. Collection never counts as a daily reading.

## [1.13.1] — 2026-10-15

### Fixed
- Instagram Spy reads video duration from the DASH manifest already included in profile-grid responses when `video_duration` is absent. Automatic collections now send duration to the Hub without per-video enrichment requests.
- Duration-only updates reach the bridge even when counters are unchanged, and later sparse payloads preserve known duration for bridge replay. Durations retain fractional seconds.

## [1.13.0] — 2026-10-13

### Added
- Instagram Spy forwards video duration in seconds and the observation timestamp to the Hub, enabling duration averages in Top posts and post-level measurement history.
- Offline Spy uploads retain distinct timestamped observations. Partial updates of the same observation preserve known counters and duration; newly available duration triggers a new upload even when counts did not change.

## [1.12.1] — 2026-10-11

### Corrigido
- Spy: a lista consulta o hub a cada 15 segundos enquanto visível e ao voltar ao painel, para refletir exclusões feitas no hub mesmo com a medição diária desligada. Não dispara medições nas redes sociais. Falhas mantêm os perfis em cache e são tentadas novamente; o aviso some quando a conexão volta.

## [1.12.0] — 2026-10-10

### Adicionado
- Spy: cada leitura da aba Reels do Instagram agora é registrada no hub (deu certo, com as páginas lidas, ou o motivo da falha), como o Facebook já fazia. O hub (0.15.0) usa a hora dessa leitura para somar as views dos reels publicados nas 24 h, 3 e 7 dias antes dela, e a aba Leituras do painel passa a mostrar essas leituras.

### Observado
- A aba Reels do Facebook só traz as visualizações abreviadas (“53K”), sem o número exato (sonda de 2026-10-10). As views do Facebook continuam arredondadas.

## [1.11.5] — 2026-10-09

### Corrigido
- Downloads: deixar “Pasta” vazia agora salva todos os arquivos diretamente na pasta de downloads do navegador, mesmo com “Tudo numa pasta só” desligado. Miniaturas, imagens, vídeos, áudios e dados não criam subpastas. O exemplo nas opções reflete esse destino; a organização por tipo continua disponível quando uma pasta é preenchida.

## [1.11.4] — 2026-10-08

### Alterado
- O tema (paleta Nord, tokens do shadcn, utilidade de texto) agora vem de `src/theme/nord.css`, cópia de `~/Code/libs/nord-theme` v1.0.0 — a mesma fonte dos outros apps e extensões. Nada muda na tela: cores, raios e estilos computados conferidos iguais nos dois temas.

## [1.11.3] — 2026-10-08

### Corrigido
- Tema claro: texto mais contrastado. O texto translúcido (`text-fg/40` e afins) ganha opacidade só no claro, o texto base ficou um tom mais escuro e os acentos (amber, sky, good, danger, violet) passaram de ~3.5:1 para ≥4.8:1 sobre o fundo. O tema escuro não muda.

## [1.11.2] — 2026-10-06

### Alterado
- Organização interna: a parte do Spy saiu do arquivo principal do service worker para um módulo próprio. Nada muda no uso; a medição e o envio ao hub foram conferidos com a extensão recarregada.

## [1.11.1] — 2026-10-06

### Corrigido
- Dependências com alertas de segurança atualizadas (tar, sharp, @crxjs/vite-plugin, postcss e outras do build). Nenhuma mudança de comportamento: os scripts das páginas continuam no mesmo formato e foram conferidos com a extensão recarregada.

## [1.11.0] — 2026-10-05

### Adicionado
- **Top 3 da semana:** a extensão envia ao hub visualizações, curtidas e comentários dos posts e reels de cada perfil, e miniaturas dos 3 mais vistos da semana (hub 0.11.0). No Instagram as visualizações vêm da aba Reels do perfil: depois do grid, a leitura clica na aba Reels do próprio perfil (uma navegação dentro da página, como um clique de usuário).
- **Semana sempre completa:** toda leitura do Instagram cobre os últimos 7 dias (15 na primeira), qualquer que seja o número de posts. No Facebook, quando a leitura diária não alcança 7 dias, os reels são paginados no mesmo dia para atualizar as visualizações da semana.
- **Painel lateral:** a lista de perfis salvos mostra 5 perfis com um esmaecido e "Mostrar todos", que abre o resto com animação.

### Corrigido
- O pedido de leitura da semana podia ir para a página anterior da aba do lote e se perder; agora só vai para a página do perfil, com novas tentativas até a página responder.
- Em aba oculta as esperas da leitura levavam até 5× mais; agora reagem às mudanças da página.
- Números novos de um post que ainda esperava envio se perdiam.
- Mensagens do histórico da leitura da semana em linguagem simples.

---

## [1.10.0] — 2026-10-05

### Corrigido
- **Posts por dia — posts de outras contas:** a página de um perfil do Instagram também carrega o feed da conta logada (outras contas e anúncios), e esses posts entravam como se fossem do perfil. Agora só contam posts do próprio perfil ou em parceria com ele. O hub (0.10.0) apaga uma vez os posts coletados antes e recoleta na próxima leitura.
- **Datas no fuso local:** o overlay mostrava a data em UTC (um reel às 23:56 em São Paulo aparecia como o dia seguinte), enquanto o hub conta no seu fuso. Agora os dois usam a data local.
- **Reels sem data:** itens da aba Reels vêm sem data de publicação; a data agora sai do id do post (cerca de 30 s antes da publicação).

### Adicionado
- **Leitura inicial do grid:** na primeira leitura de um perfil do Instagram, o lote busca até 4 páginas a mais do grid (até 15 dias), uma a cada poucos segundos, porque a aba em segundo plano só recebe os 12 posts mais recentes. Depois disso, cada leitura diária pega só a primeira página.

---

## [1.9.0] — 2026-10-05

### Adicionado
- **Área Spy — posts por dia (Instagram):** ao ler um perfil salvo (passada diária, "Medir agora" ou visita), a extensão envia ao hub os posts do grid com a data de publicação e se estão fixados. Um post em parceria conta para cada autor. Nenhuma requisição nova ao Instagram: a página do perfil já carrega os posts mais recentes (cerca de 24). O hub mostra "posts ontem/hoje" e os últimos 14 dias (hub 0.9.0). No Facebook a contagem por dia vem dos reels que já são lidos.

---

## [1.8.0] — 2026-10-05

### Adicionado
- **Opções → "Leituras do Instagram por dia":** o limite diário de leituras do Instagram (antes fixo em 20) agora é configurável, de 1 a 60, padrão 20. Vale para a passada diária e para o "Medir agora"; mudar o valor afeta o lote em andamento. O painel mostra "N de X leituras do dia" com o valor escolhido, e o histórico aponta para Opções quando o limite é atingido.

### Corrigido
- Salvar a opção diária não apaga mais as outras preferências da área Spy.

---

## [1.7.1] — 2026-10-05

### Alterado
- **"Medir agora" com a medição diária desligada:** a opção "Atualizar perfis salvos uma vez por dia" desligada agora para só a passada automática. O "Medir agora" mede todas as contas (Instagram e Facebook) mesmo assim, e a fila que ele cria vai até o fim. O painel e a dica em Opções dizem isso.

---

## [1.7.0] — 2026-10-05

### Adicionado
- **Área Spy — cartão "Medição":** mostra o que está rodando agora. Lote do Instagram (manual ou diário, quantos perfis já foram e quantos falharam, o perfil sendo lido ou o próximo com contagem regressiva, a fila depois dele), a fila do "Medir agora" no Facebook, a leitura de reels, pausas da plataforma com o motivo e a hora da próxima passada automática. O botão "Medir agora" fica travado em "medindo…" enquanto a passada roda.
- **Área Spy — "Histórico":** cada passo com hora e motivo (pedido recebido, lote aberto, perfil lido com seguidores, falha com a causa, por que o lote parou, leitura de reels, falha e retomada do envio ao hub). Guarda os últimos 40.
- **Hub:** a linha de envio conta também leituras e reels na fila e diz quando o último envio falhou e por quê (hub fora do ar, token recusado, hub sem área spy).

---

## [1.6.1] — 2026-10-05

### Corrigido
- **"Medir agora" no Instagram:** o botão seguia as regras da passada diária e ignorava perfis já medidos hoje ou em intervalo de nova tentativa — depois da passada diária, clicar não fazia nada. Agora abre (ou amplia) o lote com todos os perfis salvos; a leitura entra como manual. Pausas da plataforma e o limite de 20 por dia continuam valendo.
- **"Medir agora" no Facebook:** media só um perfil por clique; agora enfileira todos e mede um por minuto.
- **Tick da área spy adiado sem fim:** cada captura recriava o alarme de 1 minuto, então nenhum tick disparava durante um lote do Instagram.

---

## [1.6.0] — 2026-10-03

### Adicionado
- **Reels do Facebook como "posts":** a leitura diária do Facebook busca a aba de reels — a mesma requisição única traz os seguidores e os 10 reels mais novos, que o hub guarda e conta.
- **Leitura inicial completa:** cada perfil do Facebook é lido por inteiro uma vez, numa aba própria em segundo plano (`#socialmate-reels`), uma página a cada 20–40 s, até 30 páginas por perfil e 60 por dia; o cursor fica salvo e a leitura continua no dia seguinte. Dias com mais de 10 reels novos disparam uma continuação que para no primeiro reel conhecido.
- **Histórico de leituras:** toda leitura (seguidores ou reels, sucesso ou falha, com a origem) vai para o hub, que mostra os últimos 3 dias na aba "Leituras".
- **Painel:** cada perfil do Facebook mostra o andamento da contagem de reels.

---

## [1.5.4] — 2026-10-03

### Alterado
- **Publicação:** build da revisão do Spy (1.5.2–1.5.3) integrada à `main`. Sem mudança funcional em relação à 1.5.3.

---

## [1.5.3] — 2026-10-03

### Adicionado
- **Status por perfil no Spy:** cada perfil diz se está medindo, salvo localmente aguardando o hub, em pausa até um horário, no limite diário do Instagram, com nova tentativa marcada, com falha no dia ou medido aguardando envio. O rodapé mostra quantas alterações aguardam envio.

### Alterado
- **Pacote 21,6 MB menor:** a cópia com hash do wasm do ONNX Runtime, nunca carregada (os workers usam `assets/`), deixa de ser emitida.

---

## [1.5.2] — 2026-10-03

### Corrigido
- **Tentativas de coleta do Facebook:** toda coleta reserva a tentativa antes da requisição; 404 e falhas de leitura contam uma vez e respeitam intervalo de 6 h e limite diário. "Medir agora" continua imediato e só respeita o bloqueio da plataforma.
- **Coleta duplicada em visitas:** eventos de carregamento e título não disparam coletas; requisições simultâneas do mesmo perfil (visita, diário, manual) compartilham uma só.
- **Sincronização que não voltava:** alterações feitas durante um envio ganham novo envio; um alarme próprio retoma a fila após suspensão do service worker ou reinício do navegador, mesmo com a coleta diária desligada.
- **Perfil fantasma:** salvar recusado pelo hub (limite de 100) é desfeito e informado.
- **Lista apagada por hub sem os perfis:** um envio só reconcilia os perfis que ele próprio alterou.
- **Replay do Instagram:** perfis capturados antes da ponte também são reenviados.
- **Agendamento:** a próxima passada considera retentativas e fim de bloqueio no mesmo dia; tentativas de ontem não passam para hoje.
- **Medir no Instagram:** o botão some; o link do perfil indica a medição por captura passiva.
- **Lotes e prazos:** snapshots, operações e erros entram no particionamento por tamanho; requisições ao hub têm prazo de 120 s e a leitura do perfil Facebook, 30 s.

---

## [1.5.1] — 2026-10-02

### Adicionado
- **Medição sob demanda por perfil:** botão com ícone de recarga em cada card de perfil na aba Spy para disparar a medição imediata individual.

### Corrigido
- **Expurgo de cache ao remover ou readicionar perfil:** quando um perfil é removido e salvo novamente, medições antigas, snapshots, tentativas e avatares são zerados no Hub e na extensão, tratando o perfil do zero e permitindo nova leitura imediata.

---

## [1.5.0] — 2026-10-02

### Adicionado
- **Exibição de nomes de perfil:** no painel lateral da aba Spy, perfis acompanhados exibem o nome do criador em vez de apenas identificadores numéricos.
- **Status visual de medição:** indicador em tempo real ("medindo agora...", "aguardando medição" e "medido há...") e botão para disparar a medição sob demanda.

### Alterado
- **Pasta de download padrão:** a pasta padrão de downloads agora é a raiz da pasta de downloads do navegador (`""`), sem criar subpastas raiz desnecessárias.

### Corrigido
- **Avatar do perfil no Facebook:** isolamento da foto do perfil em relação ao avatar de navegação da barra superior e renovação do thumbnail em medições.

---

## [1.4.0] — 2026-10-02

### Adicionado
- **Área Spy no painel lateral:** aba Spy dedicada para salvar e gerenciar perfis monitorados de Instagram e Facebook com detecção do perfil aberto na aba ativa.
- **Medição autônoma e agendada:** alarme diário (`fbw-spy-tick`) que mede seguidores de perfis salvos uma vez por dia (lote de Instagram via aba isolada sem intervenção do usuário e Facebook via requisição direta no service worker).
- **Observação passiva on-visit:** detecção e registro de contagens de seguidores ao navegar normalmente em perfis salvos do Instagram e Facebook.
- **Sincronização com o Acervo:** envio bidirecional de lista e snapshots para o backend socialMate Hub.
- **Opção em configurações:** switch para ativar/desativar a passada diária em segundo plano.

---

## [1.3.0] — 2026-10-02

### Adicionado
- Reels do Facebook com ordenação e filtros sincronizados entre a grade e o painel: curtidas, comentários, compartilhamentos, publicação, views/dia e taxas de engajamento.
- Captura passiva dos dados de hidratação e paginação, incluindo mídia, autor, publicação e métricas associadas pelo ID do reel.
- Salvar na biblioteca, baixar vídeo/miniatura, transcrever, extrair voz e copiar link nos cards; salvar, miniatura, voz e link também no player.

### Alterado
- Ações do Facebook unificadas em uma coluna à esquerda, com ícone de elo para copiar link e métricas sem o prefixo de aproximação.
- Download de miniaturas em lote integrado à direita da barra de ordenação do Facebook, com progresso e erros.

### Corrigido
- Contagens abreviadas preservam a escala; valores ausentes continuam desconhecidos.
- Navegação entre perfis numéricos não mistura a grade anterior; filtros preservam cards ocultos.
- Busca iniciada a partir de um reel mantém a captura de mídia durante a navegação interna.
- Fragmentos que contêm apenas o autor também enriquecem o reel aberto diretamente.

---

## [1.2.3] — 2026-09-28

### Corrigido
- **Seletor de ordenação em perfis do Instagram sem barra final.** Links como
  `/jeanniejonh?stkn=…` agora exibem a barra, assim como `/jeanniejonh/`, mantendo
  as restrições para páginas que não são grades de posts.
- O script de abertura do navegador deste projeto usa o lançador compartilhado
  `~/.local/bin/open-agent-chrome`, preservando o mesmo perfil entre as IAs.

---

## [1.2.2] — 2026-09-26

### Corrigido
- **Explicações das métricas no Instagram e no TikTok.** Velocidade (`views/dia`)
  é a média desde a publicação, não uma medida em tempo real. Alcance
  (`views ÷ seguidores`) compara as views ao tamanho da conta, sem inferir
  pessoas únicas ou distribuição fora da base. A legenda também esclarece
  que esses números dependem dos dados disponíveis.
- **Explicação dos pesos do TE no Instagram** respeita os pesos escolhidos,
  sem afirmar que comentário e repost sempre valem mais que curtida.
- Versão do pacote no lockfile sincronizada com o manifesto.

---

## [1.2.1] — 2026-09-26

### Adicionado
- **"O que significam os números" no Ordenar do Instagram.** A legenda que só o
  TikTok tinha agora existe nas duas redes, cada uma com os ícones do seu card,
  na mesma ordem: Alcance (antena), Velocidade (↗, o "xx/dia"), views, curtidas,
  comentários, reposts, TE (o raio — com a fórmula e os pesos atuais) e data, mais
  a escala de cores do Alcance. Os cards da página não aceitam tooltip (não
  capturam o mouse, para o clique chegar no post), então a explicação mora aqui.

### Corrigido
- **Legenda do TikTok com ícones do card.** Compartilhamentos aparecia com o
  ícone de "compartilhar", mas o card usa o de repost; e a Velocidade entrou na
  lista.

---

## [1.2.0] — 2026-09-26

### Adicionado
- **Velocidade (views por dia) em todo vídeo.** Views ÷ dias desde a postagem
  (post com menos de um dia conta como um dia). Diferente do Alcance, não depende
  dos seguidores do autor — e em hashtag e busca o Instagram não manda esse número
  (medido em #soulmate: 0 de 28 posts; e o endpoint de perfil respondeu 429 no
  primeiro pedido, então buscar seguidor autor a autor ficou descartado). Por isso
  a Velocidade existe onde o Alcance não existe: nos cards do Instagram e do
  TikTok, na grade e no vídeo aberto, e como opção de ordenar na barra e no
  painel ("Velocidade (views/dia)"). Ao vivo: #soulmate 24/24 cards, grade do
  TikTok 16/16.
- **Alcance ganhou ícone próprio** (antena de transmissão); a setinha ↗ passou a
  ser a Velocidade — nos cards e na legenda "O que significam os números".

---

## [1.1.2] — 2026-09-26

### Alterado
- **Seguidores e Duração saíram das opções de ordenar** — da barra na página, do
  "Ordenar por" do painel e dos critérios de desempate, no Instagram e no TikTok.
  Não fazem sentido como ordem de uma grade de posts; continuam disponíveis como
  regra de filtro ("seguidores ≥ 10 mil", "duração ≤ 30 s") em "Filtros e
  desempate".

---

## [1.1.1] — 2026-09-26

### Alterado
- **Card do Instagram mais enxuto.** O Alcance ("0.33×") agora tem o tamanho das
  outras linhas — continua no topo e com a cor da faixa —, e a linha de
  seguidores saiu do card: o Alcance já a carrega, e o número segue no painel e na
  planilha.

---

## [1.1.0] — 2026-09-26

A partir desta versão a numeração segue 1.x: depois da 0.99 vem a 1.0 (a antiga
"0.100.0" virou 1.0.0).

### Adicionado
- **Alcance no card do Instagram.** Views ÷ seguidores — quantas vezes o post foi
  visto em relação ao público que a conta já tinha — agora abre o rail do
  Instagram com a mesma setinha, as mesmas faixas de cor e a mesma dica do
  TikTok (código reaproveitado, então as duas redes nunca discordam de uma
  faixa). Só aparece quando o post tem views e o número de seguidores do autor
  foi capturado; foto e carrossel continuam começando pelas curtidas. O card
  também se redesenha quando os seguidores chegam depois das views.

### Corrigido
- **Carrosséis do Instagram viravam vários posts.** O Instagram passou a mandar
  um shortcode também em cada slide do carrossel, e o scanner, que separava
  slide de post justamente pela falta dele, listava cada slide como um post sem
  curtidas nem data (em @iivymooon: um carrossel de 3 fotos virava 4 cards).
  Agora slides nunca são lidos como posts — continuam dentro do carrossel.
- **Alcance abaixo de 1× aparecia como "0×".** Um vídeo de 2,1 mi de views numa
  conta de 163 mi de seguidores mostrava "0×"; agora mostra "0.01×" (e
  "<0.01×" abaixo disso).

---

## [1.0.0] — 2026-09-26

### Adicionado
- **Ordenar a grade do próprio site.** Instagram (perfil, reels, marcados,
  salvos, busca por palavra/hashtag/local) e TikTok (perfil, busca, hashtag, som,
  Explorar) agora reordenam a grade NATIVA, não só a lista do painel. A consulta
  é uma só por plataforma (`sw_ig_query` / `sw_tt_query`): o "Ordenar por" do
  painel e a barrinha que aparece embaixo da página escrevem no mesmo lugar, então
  ordenar em um reordena o outro. "Padrão" devolve a ordem exata do site. Tiles
  que chegam com a rolagem entram já na posição certa (medido: perfil do TikTok de
  32 → 111 tiles, 0 fora de ordem). No Instagram a grade é em linhas de 3, então
  as células trocam de linha com marcadores de posição e cada linha continua com
  3. A barra acompanha a chave de sobreposição da plataforma e recolhe num botão.
  Toda vez que uma página de grade abre (carregar, aba nova, ir para outro
  perfil ou busca), o sort volta para o "Padrão do site"; os filtros continuam.
- **Filtros e desempate (construtor de regras).** "Filtros e desempate" nas duas
  ferramentas Ordenar: regras campo / operador / valor (≥, ≤, >, <, entre, =, ≠,
  contém, não contém, é um de, tem valor), ligadas por "todas" ou "qualquer uma",
  e critérios de desempate depois do "Ordenar por". Campos novos derivados:
  curtidas/views, comentários/views, reposts/views (IG), compartilhamentos/views e
  salvos/views (TikTok), além de duração, legenda, perfil, hashtags e tipo. Vale
  também para a grade da página: o que não passa no filtro some de lá.
- **Comentários do Instagram.** Ferramenta nova "Comentários" no Instagram, no
  mesmo formato da do TikTok (busca, ordem da conversa / curtidas / data,
  respostas aninhadas, copiar, JSON). Captura passiva, do que o próprio Instagram
  carrega ao abrir um post: a primeira página vem no HTML
  (`xdt_api__v1__media__media_id__comments__connection`), as seguintes chegam ao
  rolar a conversa (`PolarisPostCommentsPaginationQuery`) e as respostas ao tocar
  em "ver respostas" (`PolarisPostChildCommentsQuery`) — tudo verificado ao vivo
  em 26/09 (62 comentários de um post do @instagram em 3 rolagens).
- **Views do TikTok pelas props do próprio tile.** Um tile cujo request a captura
  não viu (aba restaurada do cache, extensão recarregada com a página aberta) ainda
  é desenhado a partir do item completo — e esse item fica nas React props do tile
  (`…props.children[3].props.item` na grade de perfil, verificado ao vivo em
  26/09). O MAIN world lê essas props para todo tile sem registro, com o mesmo
  `ttLiteItem` da captura de rede, então o registro sai idêntico.
- **Views do TikTok pelo DOM, como último recurso.** Tile de grade sem registro
  nenhum ganha um rail só com as views que o próprio TikTok imprime
  (`[data-e2e="video-views"]`), trocado pelo rail completo quando o registro
  chega. A página de um vídeo não imprime views (só curtidas, comentários, salvos
  e compartilhamentos — verificado ao vivo), então lá continua valendo o SSR.
- **Instagram: tile na tela sem registro é enriquecido direto.** As props da
  grade do Instagram só guardam uma referência Relay (`{pk, code, __id}`) — os
  números ficam no store do Relay —, mas o shortcode já É o pk, e
  `/api/v1/media/<pk>/info/` responde para qualquer tipo de mídia.
- **Instagram: varredura dos blobs `script[type="application/json"]`** a cada
  segundo, como rede de segurança do hook de `JSON.parse` (remove o prefixo
  `for (;;);`, cada blob é lido uma vez).

### Corrigido
- **TikTok: o sort da página misturava a caixa de Atividade no grid.** O TikTok
  mantém a caixa de notificações inteira no DOM (escondida), e as linhas dela
  também linkam para vídeos. O sort pegava todo `a[href*="/video/"]` da página e
  trocava células entre o grid e a caixa: 13 tiles foram parar dentro da caixa e
  as notificações ("curtiu seu comentário…") apareceram no grid. Agora só entram
  links dentro das listas de grade do TikTok.
- **Views do Instagram em todas as chaves.** Além de `play_count`,
  `ig_play_count` e `view_count`, agora `video_view_count` e
  `content_views_count`. `fb_play_count` (plays no Facebook de um reel
  compartilhado) fica no próprio campo, sem se misturar às views do Instagram.
- **TikTok: a pilha de botões presa na borda direita da janela saiu.** Ela
  repetia salvar/baixar/transcrever do rail do player e ficava por cima da coluna
  "Você pode gostar". Os dois botões que só ela tinha — Coletar comentários e
  Curtir — foram para o rail do player.

---

## [0.99.1] — 2026-09-26

### Corrigido
- **As views do Instagram demoravam a aparecer no card.** A grade de perfil e a
  busca não trazem views, então cada vídeo precisa de um
  `/api/v1/media/<pk>/info/` — e esses pedidos saíam numa fila serial, um por
  segundo, na ordem de captura. O tile N esperava ~N segundos: numa página de 24,
  o último card ficava meio minuto sem views, enquanto o SortFeed mostrava na hora.
  Agora é igual ao SortFeed: todo pedido sai no momento da captura, em paralelo,
  com os tiles que estão na tela indo primeiro. Não espera mais o Instagram mandar
  o próprio `x-ig-app-id` — usa o id web fixo (`936619743392459`) até capturar o
  da página — e não pausa com a aba escondida.
- **O card esperava ~0,3–1 s depois de o dado chegar.** Instagram e TikTok
  repintavam só depois de um debounce de 300/250 ms que reiniciava a cada mutação
  da página, mais `requestIdleCallback`; numa página que não para de mutar
  (autoplay, grade virtualizada) isso empurrava o desenho indefinidamente. Dado
  novo agora pinta no próximo frame, e o debounce de mutações tem teto de 1 s.

---

## [0.99.0] — 2026-09-22

### Corrigido
- **A pesquisa mostrava a página errada.** O Instagram parou de servir
  `/explore/tags/<t>/` — ele redireciona para
  `/explore/search/keyword/?q=%23<t>`. O `igSurfaceKey` só lia `location.pathname`,
  então TODA página de hashtag caía em `p.startsWith("/explore")` e era arquivada
  como `explore`: o mesmo balde do feed Explorar e o de qualquer outra hashtag.
  Medido ao vivo em 22/09: 30 posts de tarô capturados em `#soulmate` voltaram
  carimbados `explore`, numa lista que ainda tinha carros e fotos de formatura de
  uma visita anterior ao Explorar — e nenhum scroll removia. A query string agora
  é lida: `?q=#x` → `tag:x`, `?q=x` → `search:x`.
- **Abrir um item esvaziava a grade.** `/p/<code>/` e `/reel/<code>/` viravam
  `feed`, e no TikTok `/@user/video/<id>` virava `profile:<autor>` — em ambos os
  casos o filtro de superfície do painel derrubava a lista inteira enquanto o item
  estava aberto. Pior no TikTok, porque a página de vídeo É um feed de
  recomendação: os 12 vídeos que ela carrega (mrbeast, adv.devedores,
  cinemaaquiagora…) eram carimbados como sendo daquele perfil. Medido: a lista de
  `#soulmate` ia de 25 itens para 2. Rotas de detalhe agora são **transparentes**
  (`src/lib/shared/surfaceTracker.js`): a grade de origem continua sendo exibida, o
  item aberto mantém o carimbo que já tinha, e o que a página de detalhe captura
  vai para `related:<grade>` — guardado e visível no seletor, nunca misturado.
- **`/reels/<code>/` caía em `feed`** (achado ao vivo: clicar em Reels na nav leva
  para lá), juntando o feed de Reels com a timeline. Agora é `reels`. Note a letra:
  `/reel/<code>/` no singular é permalink de grade e segue transparente.
- **Baldes que faltavam.** Instagram: `/<u>/tagged/` → `tagged:<u>` e
  `/<u>/saved/…` → `saved:<u>` (eram `feed`; como `profile:` exige que o autor seja
  o dono, virar `profile:` teria esvaziado a aba). TikTok: `/@u/playlist/…` →
  `playlist:<id>`, `/music/…` → `music:<id>`, `/discover/<t>` → `search:<t>`,
  `/following` e `/live` com balde próprio — todos dividiam `feed` com o For You.

### Adicionado
- **Seletor de página** no IG Sort e no TikTok Sort, no lugar de
  "N coletados · \<chave crua\>" + "mostrar tudo". A captura continua guardando
  tudo que a aba viu; a grade mostra uma página e o seletor diz qual, com a
  contagem de cada uma — dá para voltar numa hashtag já rolada sem rolar de novo.
  "Seguir a página" é o padrão e se re-aponta sozinho enquanto você navega.
  Os nomes aparecem em pt-BR (`#soulmate`, `@ivy`, `busca: tarot`,
  `relacionados · #soulmate`) — a chave crua era o que escondia o bug: "explore"
  parece uma resposta plausível.
- **Pasta de download configurável** (Opções → Downloads). Campo de pasta (vazio =
  direto na pasta de downloads do navegador, aceita aninhada como
  `pesquisa/instagram`) e chave "Tudo numa pasta só", que desliga
  `videos/ imagens/ dados/`. **Limite do Chrome, dito na própria UI:** o caminho é
  sempre RELATIVO à pasta de downloads do navegador — caminho absoluto é rejeitado
  pela API, então mudar de disco é `chrome://settings/downloads`.

### Alterado
- **O @ do perfil agora vem primeiro no nome do arquivo**:
  `ivymoontarot7-ig-DaBFBcgxZIi.mp4`, não `ig-ivymoontarot7-…`. Numa pasta única a
  ordem alfabética é a única estrutura que existe, e agrupar por plataforma não
  serve para nada — agrupar por criador serve. Vale para IG, TikTok, Facebook,
  Pinterest, stories, capas, o ZIP de álbum, o JSON de comentários do TikTok e as
  transcrições .txt/.srt. O JSON de comentários do Facebook fica sem prefixo: o
  envelope guarda o id e a url do post, nunca o autor dele.
- `underDownloadRoot()` reconstrói o caminho em vez de remendar o prefixo — com a
  pasta virando ajuste, um caminho pode chegar montado sob a configuração antiga.
- `FbCommentsTool` passou a usar `fbComments.filenameFor()` em vez de montar o nome
  à mão: era o único dos dois caminhos do mesmo arquivo que não usava o namer.

## [0.98.0] — 2026-09-19

### Adicionado
- **Idioma "Automático"** (BR · EN · AUTO, nos botões das páginas, no Arquivo e
  em Opções): antes do Whisper, a legenda do post decide entre inglês e
  português (franc, restrito às duas línguas — sem restrição ele chamava
  português de italiano). Sem legenda útil (só hashtags, curta demais, empate) →
  inglês. O card mostra "EN · auto" quando o idioma foi adivinhado.
- **Fila de transcrição**: um Whisper por vez. Antes, vários cliques rodavam
  juntos no mesmo worker — cada um mais lento, a barra de um aparecia no card
  de outro, e o estouro de tempo de um cancelava todos. O card mostra "na
  fila…" enquanto espera; clicar duas vezes no mesmo vídeo é um job só.
- **Linhas com horário sempre visíveis** na transcrição do Arquivo, não só com
  o vídeo tocando na aba (aí continuam acompanhando e clicáveis).
- "copiado ✓" ao copiar; "nenhuma fala detectada" quando o Whisper termina sem
  texto (antes o card ficava em "transcrevendo…" para sempre).

### Corrigido
- **Transcrição presa em "transcrevendo…"** depois de recarregar a extensão ou
  fechar o navegador no meio do job: ao iniciar, o background marca esses
  registros como interrompidos (nos dois stores) e o acervo recebe o erro.
- **Cópia salva (estrela) apertada durante o job** agora recebe o resultado.
- **Tempo limite**: era 3 min fixos. Agora escala com a duração do vídeo
  (mín. 3 min, máx. 1 h; 30 min sem duração) e um vigia derruba o job se ficar
  2 min sem nenhum progresso. O worker do Whisper que cai falha o job na hora.
- **Retranscrever em outro idioma** não troca mais a etiqueta do texto antigo
  no início (nem para sempre, se o job falhar); o idioma é gravado com o
  resultado, e o card mostra "transcrevendo de novo…" com a barra.
- **Espaço duplo em toda transcrição do Whisper** (26 de 26 no acervo): cada
  trecho já começa com espaço e era unido com outro. Registros antigos são
  limpos na exibição, no copiar e no .txt.
- **Loop do Whisper** (a mesma frase repetida em trechos seguidos, típico em
  silêncio/música) passava pelo filtro, que só olhava dentro de cada trecho.
  Agora a 3ª repetição seguida em diante é descartada.
- Tela vazia do Arquivo cita Instagram e TikTok, não só Facebook.

## [0.97.1] — 2026-09-19

### Alterado
- **Transcrição agora sai em inglês por padrão** (antes, português). Vale para
  os botões Transcrever das páginas (Facebook, Instagram, TikTok), para os
  painéis e para Opções. O padrão é aplicado **uma vez** nesta atualização por
  cima da escolha que já estava salva — sem isso ele nunca chegaria a quem já
  tinha tocado BR/EN alguma vez. Escolher BR depois disso fica valendo.
- O padrão do painel e o das páginas eram dois literais mantidos à mão; o do
  painel agora é reexportado de `lib/shared/txLang.js`, então não divergem mais.

## [0.97.0] — 2026-09-18

### Adicionado
- **Penalidade de repetição do Whisper virou configuração** (`Opções →
  Transcrição`): liga/desliga e, ligada, a intensidade (1.05 · 1.1 · 1.2). Ela
  evita loops em silêncio ou música, mas faz o modelo pular palavras que se
  repetem de verdade — num clipe de 57 s em inglês, o 1.1 fixo de antes errou
  28 de 180 palavras e cortou o final; desligada, nenhuma. Vale a partir da
  próxima transcrição.
- **Cada transcrição guarda a penalidade usada** (`repetitionPenalty`, 1 =
  desligada) e ela vai para o acervo, que mostra em "detalhes do registro" — para
  rastrear uma transcrição ruim até a configuração que a produziu. Transcrições
  vindas da legenda da própria plataforma não passam pelo Whisper e ficam sem o
  campo.

### Alterado
- **A penalidade vem desligada por padrão.** Antes era 1.1 fixo, sem motivo
  registrado. A proteção contra loop que continua ativa sempre é a do
  `cleanChunks` (descarta trechos que repetem a mesma sequência de palavras).

---

## [0.96.0] — 2026-09-18

### Adicionado
- **Luz de conexão do acervo**, ao lado da engrenagem: uma bolinha **verde** que
  respira enquanto o servidor (socialmate.rheav.dev) responde, e **amarela**
  quando não responde — token recusado, sync desligado lá, ou nenhuma resposta. O
  painel testa ao abrir e a cada 60 s enquanto está visível, e um envio real (que
  dá certo ou falha) também muda a cor; vale o sinal mais recente. Passar o mouse
  diz o porquê ("Acervo conectado · verificado há 20 s"); clicar abre Opções. Sem
  sync configurado, ela não aparece.

---

## [0.95.0] — 2026-09-16

### Adicionado
- **O limite de 20 transcrições virou configuração** (`Opções → Arquivo`): 20, 50,
  100, 300 ou **sem limite**. O número nunca foi o ponto — o store é **um objeto
  só**, reserializado a cada escrita e relido por todo painel e overlay que o
  observa, com a miniatura dentro de cada registro (6–20KB). O teto é o que
  mantém uma escrita barata; de quem é esse teto passou a ser decisão sua, com o
  custo de "sem limite" dito na tela em vez de descoberto no uso.
  Um valor corrompido na storage cai para o padrão (20), **nunca** para
  ilimitado: uma chave quebrada não pode remover em silêncio a proteção de toda
  escrita. Teto rígido de 2000.
  E vale lembrar: o que já subiu para o acervo **não** é apagado quando um
  registro sai daqui — é exatamente para isso que ele existe.

---

## [0.94.1] — 2026-09-16

### Corrigido
- **Vídeos do Instagram continuavam sem miniatura mesmo depois de "recuperar
  miniaturas".** O embed do Instagram (`/p/<code>/embed/captioned/`) responde
  *"O link desta foto ou vídeo pode estar quebrado ou o post pode ter sido
  removido"* para posts que estão **públicos e no ar** — 6 de 6 reportados. O
  resolvedor lia esse vazio como "post removido" e parava ali.
  Agora a recuperação é uma **cadeia de rotas, não uma só**: embed primeiro
  (240KB) e, se ele não trouxer nada, a **página do post** (`/p/<code>/`, 737KB),
  cujo `og:image` é renderizado no servidor e público — é o que todo preview de
  link do mundo lê. Medido nos 6 códigos: 6/6 recuperados, imagens de 35–45KB.
  Uma rota que falha também não esconde mais a seguinte: o erro só sobe se
  **nenhuma** responder.

---

## [0.94.0] — 2026-09-15

### Adicionado
- **Botão `enviar ao acervo` nas duas abas do Arquivo** (Transcrições e Salvos).
  O painel é por instalação — o acervo não é —, então o envio tem que ser dado na
  máquina que guarda a coleção de verdade, não escondido dentro de Opções.
- O envio manual agora **funciona com o automático desligado**: `enabled` passou a
  significar "o worker manda sozinho", e apertar o botão já é a permissão
  (`isSyncConfigured` × `isSyncReady`). Antes, um acervo configurado com o
  automático off recusava também o clique.

### Infraestrutura
- Acervo no ar em **https://socialmate.rheav.dev** (EasyPanel `my-projects/socialmate-hub`,
  repo `rheav/socialmate-hub`, volume `socialmate-hub-data` em `/app/data`,
  autoDeploy por webhook de push).

---

## [0.93.0] — 2026-09-15

### Adicionado
- **Acervo no servidor (socialMate hub).** O Arquivo local é limitado de
  propósito — 20 transcrições e 300 salvos, cada um carregando a miniatura em
  base64 —, então a extensão descarta o próprio histórico enquanto trabalha.
  Agora cada transcrição e cada vídeo salvo também sobem para um backend próprio
  (`~/Code/apps/socialmate-hub`, Express + SQLite, gerado do starter
  `mini-backend`), onde nada expira, "limpar tudo" não chega e uma reinstalação
  não zera nada.
  - **Envio é só de ida.** A extensão continua sendo a fonte da verdade; o
    servidor não edita registro nenhum, e **apagar aqui não apaga lá** — o teto
    local é justamente o motivo do acervo existir.
  - **Fila persistida** (`fbw_sync_queue`): um service worker morre depois de 30s
    parado, e um registro que só existisse numa variável nunca seria enviado.
  - **Id estável `<plataforma>:<videoId>`** e última-escrita-vence pelo
    `updatedAt` da extensão: duas máquinas convergem para uma linha só e uma
    instalação desatualizada não regride o registro.
  - **Lotes por tamanho serializado, não por contagem**: 25 registros de texto é
    um request pequeno, 25 com miniatura de 200KB é um de 5MB. Corte em 4MB.
  - Retry com backoff (2s→30s) só para o que outra tentativa resolve: 401 e 400
    falham igual para sempre.
  - `Opções → Acervo (backend)`: endereço, token, **testar conexão** e
    **sincronizar tudo**. Um endereço diferente do que vem no manifesto pede a
    permissão de host na hora do clique (Chrome exige gesto do usuário) em vez de
    falhar depois com um erro com cara de CORS.
- **Painel web por rede social** (no mesmo servidor): grade de cards com
  miniatura e métricas, abas Transcrições/Salvos, filtro por plataforma, busca em
  legenda/autor/transcrição (feita em SQLite, não no navegador) e leitor de
  transcrição com `copiar`/`.txt`/`.srt` — os mesmos arquivos que a extensão
  exporta. Mesma paleta Nord do painel lateral.

---

## [0.92.0] — 2026-09-15

### Corrigido
- **Os vídeos salvos perdiam a miniatura depois de alguns dias.** O registro
  estava intacto — o LINK é que morria. Facebook, Instagram e TikTok entregam a
  miniatura numa URL **assinada e com validade**, e era ela que ficava gravada:
  `oe=<hex>` + `oh=` no fbcdn/cdninstagram (poucos dias) e
  `x-expires=` + `x-signature=` no tiktokcdn (~48h medidos). Passado o prazo a CDN
  responde **403** e o card vira o ícone de imagem quebrada, para sempre. O trilho
  de transcrição do Facebook nunca teve o problema porque ele desenha um quadro do
  `<video>` num canvas e grava um `data:` URL; todo o resto guardava a URL.
  Agora **o background materializa a miniatura na escrita**: baixa os bytes uma vez
  e grava WebP de 180px (`lib/thumbCache.js`). Como ele é o único escritor dos dois
  mapas, os dez pontos de escrita ficaram cobertos de uma vez — painéis, overlays de
  página e o trilho de transcrição. Falha na rede mantém a URL antiga em vez de
  apagar a miniatura.
- **Instagram preferia a URL do JSON ao quadro do vídeo** (`grabThumb` em
  `content/ig/bridge.js` só canvasava quando não havia registro capturado), que é
  exatamente por que a aba Transcrições do print estava vazia — os cards eram de
  `2026-09-08`, já fora da validade.

### Adicionado
- **"recuperar miniaturas (n)"** no Arquivo (Transcrições e Salvos): repara os
  registros que já estão gravados com link morto. Rotas verificadas ao vivo
  (`lib/thumbRecover.js`):
  - **Instagram** — `/p/<code>/embed/captioned/` → `display_url`. Responde 200 até
    **deslogado**, sem `x-ig-app-id` e sem `pk`: basta o shortcode, que todo
    registro carrega.
  - **Facebook** — `/plugins/video.php?href=<permalink>` → primeira imagem
    `t15.*`/`t51.*` (o bucket `t39.30808-1` é o avatar do autor e aparece quatro
    vezes na marcação). **Parcial por natureza**: um vídeo sem incorporação pública
    devolve um shell de ~59KB sem imagem — 2 de 4 registros testados voltaram.
  - **TikTok** — `/oembed?url=<permalink>` → `thumbnail_url`. JSON público, sem
    autenticação.
  - **Pinterest** — `i.pinimg.com` **não é assinado**, nunca expirou; a recuperação
    só rebaixa os bytes para `data:`.
  A varredura é sequencial, com intervalo por plataforma (1,2s IG / 1,5s FB /
  0,8s TT), escreve em lotes de 4 e **não mexe no `updatedAt`** — recuperar uma
  imagem não é editar o registro, e o Arquivo é ordenado por ele. Um `<img>` que
  falha ao carregar marca o registro como quebrado, o que pega os links que morrem
  sem carimbo de validade.
  Medido neste install: **9 de 9 recuperadas**, miniaturas de 6 a 16KB.

---

## [0.91.0] — 2026-09-07

### Adicionado
- **Ordenação na aba Salvos**, a mesma linha de controle das abas de pesquisa
  (`Ordenar por` + inverter). Ordena dentro de cada plataforma, porque a grade é
  agrupada por rede — uma ordem única com os cabeçalhos no meio não se enxerga.
  Critérios: visualizações, curtidas, comentários, data do post e "salvo em";
  `Padrão` é a ordem em que você salvou. Registros anteriores ao schema 2 guardam
  contagens já formatadas ("8,3 mil") e agora ordenam pelo valor, não no fim da
  lista.
- **"limpar" por rede social** no cabeçalho de cada grupo: apaga só os salvos
  daquela plataforma e não toca nas outras. Dois toques para confirmar, como o
  "limpar tudo" da linha de cima.

### Alterado
- **Um grupo colapsado continua colapsado na próxima abertura do painel.** O
  estado morava em `useState` e o painel é montado do zero toda vez que a barra
  lateral abre, então todo grupo voltava aberto. Vai para
  `fbw_saved_collapsed` — só as plataformas FECHADAS são gravadas, então "tudo
  aberto" é o objeto vazio, e a mudança chega às outras janelas do painel pelo
  `storage.onChanged`.

---

## [0.90.1] — 2026-09-07

### Corrigido
- **Salvar um post deixou de dizer que está transcrevendo.** Os cards de
  Transcrições e os de Salvos são o mesmo componente sobre dois stores, e ele lia
  "sem texto" como "job em andamento". Vale para `fbw_transcripts`, onde todo
  registro existe porque um job o criou; não vale para `fbw_saved`, onde um post
  salvo da grade nunca pediu transcrição alguma — e ficava para sempre sob
  "transcrevendo…" sem nada rodando por trás. Agora a decisão é do chamador
  (`isTranscribing`, testada): no Salvos só um transcript favoritado com
  `status: "running"` conta.
- **Um card salvo sem transcrição diz "sem transcrição"** em vez de terminar na
  legenda e deixar o motivo para adivinhação. Transcrever continua sendo uma ação
  do post (o ⧉ do card o abre).

---

## [0.90.0] — 2026-09-06

### Adicionado
- **Botão de miniatura em cada reel da grade do perfil**: um rail no canto
  superior direito de cada tile baixa a capa daquele reel, sem depender do
  download em lote. O arquivo sai como `social-mate/imagens/fb-<perfil>-<id>.jpg`,
  o mesmo destino e nome do botão "Baixar miniaturas dos reels" e do painel.

### Corrigido
- **A grade de reels de um perfil numérico deixou de ser invisível para a
  extensão.** `/profile.php?id=…&sk=owner_reels` tem caminho `/profile.php`, então
  os testes que procuravam `reels_tab` ou `/reels` no caminho falhavam: o botão de
  lote não aparecia e o Reels Sort do painel recebia lista vazia nessa URL. As três
  formas da grade (`sk=owner_reels`, `sk=reels_tab`, `/<perfil>/reels`) passam por
  uma única checagem testada, `isReelsGridUrl`.

### Alterado
- **As miniaturas de reel deixaram de ir para uma subpasta por perfil.** O botão
  de lote criava `social-mate/imagens/<perfil>/reel_<id>.jpg`; agora os três
  caminhos (tile, lote, painel) gravam direto em `social-mate/imagens/` como
  `fb-<perfil>-<id>.jpg` — o nome já diz de quem é.
- **As capas de reel agora são salvas em 1080x1920**, não nos 540x960 que a grade
  pinta — vale para os dois downloads em lote e para o botão novo. O `oh` da fbcdn
  assina `stp` e `cstp` (mexer neles dá 403), mas `ctp` é um corte livre do cliente:
  removê-lo entrega o quadro nativo. Isso vale para capas de reel (`t15.5256-10`) e
  não para as fotos de perfil em `t39` — lá o corte é assinado.

---

## [0.89.0] — 2026-09-05

### Adicionado
- **Extrair voz dos reels do Instagram**: modelo MDX Voc_FT local, com WebGPU e
  fallback WASM, gera um MP3 `*-voz.mp3` em `Downloads/social-mate/`.
- Percentual no botão do vídeo e cancelamento ao tocar novamente no mesmo botão.
  Workers e blobs são liberados ao terminar; resultados atrasados de jobs
  cancelados não iniciam downloads.

### Alterado
- Removido o toast de extração: progresso, resultado e erros ficam no botão do vídeo.

---

## [0.88.1] — 2026-08-31

### Alterado
- **O ícone da extensão em Nord**, para casar com o painel de 0.88.0: quadrado no
  `sky` (#8ECAE6, o mesmo token `primary`) e chama no `onaccent` (#232833) — o
  mesmo quadrado de identidade que o cabeçalho desenha. Saíram o gradiente
  azul→seafoam do fundo e o verniz branco por cima dele; o núcleo interno virou
  `sky-soft` e a fagulha, `onaccent`. Geometria intacta.
  Fonte em `public/icon.svg`, PNGs regerados por `node scripts/gen-icons.mjs`
  (16/32/48/128/256).

---

## [0.88.0] — 2026-08-31

### Alterado
- **O painel veste a linguagem visual do app de gestão** (`apps/gestao`): paleta
  Nord com chão índigo, acentos pastéis no escuro e os mesmos matizes com croma
  cheio no claro. Migração de tema, não de componentes — o painel já falava
  `bg-card`, `text-muted-foreground`, `border-border` (101, 54 e 41 usos), então
  trocar os tokens re-skinou quase tudo sem tocar nos componentes.

  O que mudou de fato:
  - **Tokens em hex + `color-mix`**, não mais triplas HSL. Duas cores-base
    (`--color-fg`, `--color-panel`) que invertem, e todo o resto sai delas por
    alpha (`text-fg/45`, `bg-panel/[0.05]`, `border-panel/10`), mais os cinco
    acentos do Nord: `sky`, `amber`, `good`, `danger`, `violet`.
  - **Claro continua o padrão** e `.dark` continua sendo a classe (o inverso do
    gestão, que é escuro-primeiro). O painel segue o SO na primeira abertura e a
    escolha em Opções manda depois — nada mudou nessa mecânica.
  - **Fim dos gradientes.** Eram a identidade antiga (azul→seafoam no claro,
    vermelho→amarelo no escuro) e a linguagem nova não tem nenhum. O primário
    virou o `sky` chapado: logo, trilho do Segmented, sublinhado do TabNav,
    switches e botões.
  - **Cada rede ganhou cor própria** no lugar do gradiente por marca: o hex da
    marca entra em `oklch(from … )` mantendo o MATIZ e tomando luminância e croma
    do TEMA (`platformAccent()` + `[data-sw-seed]`). É o mesmo truque de cor de
    coluna do gestão — o magenta do Instagram e o vermelho do Pinterest
    continuam reconhecíveis e legíveis nos dois temas, sem duas cores por rede.
  - **Aba escolhida** no padrão do gestão: banho de `sky/15` com aro `sky/30`,
    rótulo em `fg` cheio e o ícone aceso — em vez do retângulo sólido, que na
    largura do painel lia como botão preenchido, não como seleção.
  - **77 classes de paleta cruas** (`text-red-400`, `bg-emerald-500/10`,
    `text-amber-700`…) remapeadas para os acentos do tema, então erro, sucesso e
    aviso passam a inverter junto com o resto. Preenchimentos sólidos de acento
    ganharam `text-onaccent`: branco sobre o `amber` pastel do escuro era
    ilegível.
  - **Blocos de console** (transcrição corrida, log do aquecedor) viraram um
    utilitário `console` sobre o `scrim` — escuros nos dois temas de propósito,
    porque são texto de máquina.
  - **Fonte do sistema** no lugar da Outfit empacotada: −4 arquivos de fonte no
    bundle da extensão, e é a stack que o gestão usa.
  - `input`, `select` e `button` adotaram as medidas de lá (h-8/h-7,
    `rounded-lg`, anel de foco de 3px, press que afunda 1px).

  Sobrevivem intactos os sistemas que são do painel e não existem no gestão: as
  bolhas de dica em CSS (`.sw-tips`), o colapso por container query do ToolBar, o
  stagger da grade e o piso de 260px. O sinal de "rodando" do aquecedor deixou de
  ter cor própria: virou o `amber`, que é a cor de calor da paleta.

  Fora de escopo: as sobreposições desenhadas nas páginas do Instagram, TikTok e
  Pinterest mantêm o vidro preto próprio.

---

## [0.87.0] — 2026-08-31

### Alterado
- **Todas as opções do painel num modal só** (engrenagem no cabeçalho →
  **Opções**), no lugar do menuzinho suspenso da versão anterior. Antes cada
  ajuste morava na tela que por acaso precisava dele: o tema no cabeçalho, as
  sobreposições no toolbar de cada ferramenta Ordenar, o idioma de transcrição na
  aba Arquivo — e a sobreposição do Pinterest não tinha interruptor nenhum, só
  dava para mudar editando o storage.

  O modal reúne:
  - **Painel** — Mostrar Aquecer · Tema (Claro/Escuro).
  - **Sobreposições nas páginas** — Instagram · TikTok · **Pinterest** (novo).
  - **Transcrição** — idioma padrão das próximas transcrições.

  O botão de tema saiu do cabeçalho (que agora tem só a engrenagem); a chave é a
  mesma, então quem já estava no escuro continua no escuro.

  O que NÃO foi para lá: a engrenagem do aquecedor (ritmo, limites, captura
  automática). Aquilo configura a sessão que você vai rodar e pertence ao
  formulário que a roda.

- **Os interruptores de sobreposição das ferramentas e os do modal são o mesmo
  interruptor.** Antes o toolbar lia a chave só na montagem, então desligar pelo
  outro lado deixava o switch mentindo até a ferramenta remontar; agora ambos
  usam `useStoredFlag`, que segue `storage.onChanged`. Verificado nos dois
  sentidos no painel aberto, sem remontar nada.

---

## [0.86.0] — 2026-08-31

### Adicionado
- **Configurações do painel** (engrenagem no cabeçalho, ao lado do tema) com o
  primeiro interruptor: **Mostrar Aquecer**. Desligado, a aba do aquecedor some
  da navegação em todas as janelas — e nada é apagado: sessões, ritmo, limites e
  a plataforma em que você estava continuam salvos e voltam ao religar.
  Se a aba for escondida enquanto ela está aberta, o painel cai em Pesquisa em vez
  de ficar numa aba sem volta (`resolveTab` em `src/lib/uiPrefs.js`).
  Preferências ficam em `sw_ui_prefs` e seguem `storage.onChanged`, como o tema.

### Corrigido
- **O rail flutuante não aparecia no modal de post** — abrir um post a partir da
  grade deixava o player sem estatísticas, salvar, baixar nem transcrever, mesmo
  com o tile atrás dele todo anotado.

  Causa: as duas metades não se falavam. O mundo MAIN carimba o player com o **pk**
  lido das props do React; a grade, porém, é capturada por um payload que manda só
  o **shortcode**, então `lite()` gravava `pk: ""` e a busca do bridge
  (comparação de string inteira) não achava registro nenhum.

  Correção: `src/lib/shared/igCode.js` — shortcode e pk são a mesma coisa em
  base64url (`3964608873797160540` ⇄ `DcFHsPsCo5c`, verificado ao vivo nos dois
  sentidos), então o registro passa a nascer com os dois nomes e `igRefMatches`
  compara reduzindo ambos os lados ao pk (tolerando o formato `<pk>_<dono>` do
  campo `id`, que antes ia inteiro para `pk` e dava 404 na URL de enriquecimento).

  Efeito colateral bem-vindo: com pk, o enriquecimento por mídia
  (`/api/v1/media/<pk>/info/`) volta a rodar para os registros vindos da grade —
  as **visualizações** que ficavam em branco agora aparecem. Medido com a extensão
  recarregada: grade 24/24 rails, todos com views; modal 1 rail (era 0).

---

## [0.85.2] — 2026-08-31

### Corrigido
- **Os overlays de estatísticas do Instagram apareciam dentro do CARTÃO DE
  PERFIL** — aquele popover que abre ao passar o mouse sobre um @usuário no feed
  ou nos comentários. O cartão traz as três últimas publicações da conta como
  miniaturas de 120x120 com link permanente real (`/p/<code>/`), então a
  varredura de tiles do `renderOverlays` casava com elas e desenhava um rail
  inteiro (views, curtidas, comentários, ER, data) sobre cada miniatura — maior
  que a própria miniatura, cobrindo o cartão que o usuário queria ler.

  Causa: a varredura aceitava QUALQUER `a[href*="/p/"]` com mais de 80x80,
  sem perguntar em que superfície o link estava.

  Correção: `onIgRailSurface()` em `src/lib/shared/igPlayerHost.js` — um rail só
  é desenhado dentro de `main` ou de `[role="dialog"]`. Medido ao vivo em
  `/p/<code>/` → hover no autor (2026-08-31): as miniaturas do cartão têm
  `closest("main")` E `closest('[role=dialog]')` nulos, enquanto toda superfície
  legítima responde a um dos dois — grade de perfil/explore e o player de
  `/reels/` ficam dentro de `<main>`, e o modal de post é um portal próprio em
  `[role="dialog"]` (fora de `<main>`, por isso exigir só `main` mataria o rail
  do modal). Tamanho não serve de critério: numa janela estreita os tiles reais
  encolhem para perto dos mesmos 120px.

  Verificado no navegador com a extensão recarregada: grade de perfil 36 tiles /
  36 rails, cartão de perfil 3 miniaturas / 0 rails, com os MESMOS códigos já
  presentes no cache — ou seja, o filtro é de superfície, não falta de dados.

---

## [0.85.1] — 2026-08-25

### Corrigido
- **O rail flutuante do TikTok (salvar / baixar / transcrever / comentários /
  curtir) aparecia em páginas de GRADE**, encostado na direita da janela, em
  `/search/video?q=…`, num perfil, em qualquer lista de tiles.

  Causa: `maintainOverlay` decidia se havia player com

  ```js
  const onVideo = /\/video\/\d+/.test(path) || path.startsWith("/foryou")
               || path === "/" || !!centered;
  ```

  `centered` é só o `<video>` mais centralizado da página, e um tile de grade
  toca uma prévia muda — grande o bastante para passar do piso de 120px. Um único
  tile tocando bastava. Medido ao vivo na grade de `#auralytrend`: 1 `<video>` na
  página, dentro de um tile que já tinha o próprio rail, e o rail flutuante em
  x=1454.

  E não era só poluição visual: os botões agem sobre `currentRecord(centered)`,
  então "Baixar" ali baixava o tile que por acaso estivesse mais perto do meio da
  tela.

  Correção: a decisão virou estrutural, igual à do Instagram — um tile está
  embrulhado no permalink do próprio post, um player nunca está
  (`src/lib/shared/ttPlayerHost.js`, 10 testes; verificado ao vivo que os dois
  `<video>` de uma página `/video/` não têm âncora de permalink acima).
  De quebra, a guarda do rail de estatísticas deixou de usar `a[data-sw-id]` —
  aquilo é anotação NOSSA, presente só em tiles que já ganharam rail, então um
  tile ainda sem registro capturado passava como se fosse player.

---

## [0.85.0] — 2026-08-25

### Adicionado
- **Segunda linha nos cards de Biblioteca → Transcrições: os dados do post.**
  Sob os números de desempenho (👍 💬 👁 ↗) agora vem o que se sabe da
  publicação — 📅 data, ⏱ duração, 👤 seguidores do autor e 📈 alcance
  (visualizações ÷ seguidores). Cada chip só aparece quando aquele dado existe
  de verdade; um card sem nada a acrescentar continua com uma linha só.

  **Nenhuma requisição nova.** Tudo já estava na mão de quem captura:

  - **Instagram** — `taken_at`, `video_duration`, `media_repost_count` e o
    `follower_count` já unido ao registro. O rail na página desenha esses campos
    há tempos; `ovlTranscribe` (e o painel, em `IgSortTool`) simplesmente nunca
    os encaminhava. Reposts passam a preencher `counts.share`, que o card já
    sabia mostrar.
  - **Facebook** — a duração honesta, lida do `<video>` do DOM em `grabMeta`, e
    não de `durationHint`: aquela dica é retida de propósito para ids vindos de
    permalink, então um reel aberto na própria página não trazia duração alguma.
    Data da publicação, visualizações e seguidores **não existem** ali sem uma
    requisição nova — verificado ao vivo num reel: o JSON embutido que já
    percorremos não tem `creation_time`, seu `owner` é só `{__typename, id}`, e
    o DOM não traz nenhum elemento de data. Por isso a linha do Facebook mostra
    a duração e para, em vez de inventar precisão que não temos.

  - **TikTok** — `createTime`, `duration` e o `followerCount` do autor, que já
    vêm no mesmo payload que o painel usa para ordenar. É a única das três em que
    a linha fica completa dos quatro chips, porque o alcance precisa de
    visualizações E seguidores. Vale para os três pontos que pedem transcrição:
    o rail na página, a aba Ordenar e a aba Stories.

  A escolha dos chips virou um módulo puro e testado
  (`src/lib/transcriptMeta.js`, 13 testes), inclusive o cuidado com registros
  anteriores ao schema 2 — eles guardam contagens como texto já formatado
  ("101,2 mil"), que não divide, então o chip de alcance some em vez de imprimir
  `NaN`.

### Alterado
- **A faixa de números nos cards ganhou fundo próprio.** Era um gradiente
  `from-black/80 to-transparent`, e um gradiente por definição tem o topo
  transparente — justo as linhas mais altas ficavam lendo contra o que houvesse
  no frame. Rosto claro ou legenda queimada no vídeo venciam o texto, e ficou
  pior quando a segunda linha entrou. Agora é um bloco sólido sob o texto, com
  um gradiente curto acima para não cortar a imagem com uma borda dura, mais um
  `text-shadow` leve. Sem `backdrop-filter`: o painel rola uma dúzia desses ao
  mesmo tempo e o overlay da página já mediu o preço disso (68 ms → 8 ms por
  quadro depois de remover).
- Os dois pontos onde `background.js` grava a metadata de um registro (caminho
  de legenda e caminho Whisper) eram duas cópias da mesma lista de campos, à mão.
  Viraram `transcriptMetaPatch()` — acrescentar um campo agora é um lugar só, e
  um registro escrito pelo caminho de legenda deixa de perder o que o outro
  aprendeu a guardar.

---

## [0.84.1] — 2026-08-25

### Corrigido
- **Abrir um post a partir de uma grade do Instagram enchia a tela de overlays
  duplicados por cima do modal.** Reproduzido em
  `/explore/search/keyword/?q=%23auralytrend` → clique em qualquer resultado
  (`/p/DbrWBt5v4Tu/`): 25 caixas de métricas e 25 pilhas de botões apareciam
  sobre a legenda, os comentários e o campo de comentar — e, como
  `.sw-acts` é `pointer-events:auto`, elas ainda roubavam os cliques do modal.

  Causa: quem é "o player" era decidido só pela ROTA. `main-world.js`
  (`annotateReelPlayer`) e `bridge.js` (`renderOverlays`) testavam
  `/^\/(reels?|p)\//` e então tratavam TODO vídeo com mais de 200px como player.
  Isso só vale quando a página do post é aberta sozinha: clicar num resultado de
  grade empurra `/p/<code>/` mas **mantém a grade montada atrás do modal**. Medido
  ao vivo: 25 hosts marcados, 24 deles tiles de 279×372 e um único player real.
  Cada tile ganhava um SEGUNDO rail dentro de `#sw-ig-layer`, que é
  `position:fixed` com `z-index:2147483000` — acima do próprio diálogo do
  Instagram. 75 nós fantasma, com números de outro post ao lado do vídeo.

  Segundo vazamento, na mesma tela: fechar o modal não limpava nada.
  `syncIgLayer()` só removia rail de host desconectado, e os tiles continuam
  conectados — sobravam 72 nós órfãos (12 ainda visíveis) flutuando sobre a
  grade, por cima dos rails corretos dos tiles.

  Correção: a decisão virou **estrutural, não de rota**, num único módulo testado
  (`src/lib/shared/igPlayerHost.js`, inlinado nos dois mundos): um tile está
  sempre embrulhado no próprio permalink `<a>`, o player nunca está. O mundo MAIN
  para de marcar tiles antes da caminhada cara pelos props do React (deixa de
  rodar para ~24 caixas por segundo), o bridge repete o teste por conta própria
  (o mundo MAIN sobrevive a um reload da extensão e o isolado não), e a camada
  passa a ser **reconciliada** contra o conjunto de players de cada passada em vez
  de só receber `append` — inclusive quando nada é construído, que era exatamente
  o caso do modal fechado. Medido depois: 25 → 1 host marcado, 75 → 3 nós na
  camada, 72 → 0 órfãos; player em tela cheia `/reels/`, `/p/` direto e modal de
  perfil seguem com o rail.

---

## [0.84.0] — 2026-08-17

### Corrigido
- **Baixar vídeo do TikTok salvava um `.html` de 502 bytes.** O arquivo era a
  página de erro 403 da CDN, renomeada pelo Chrome por causa do `content-type`
  — e o painel ainda marcava sucesso em verde.

  Duas causas, ambas necessárias para o bug aparecer:

  1. `chrome.downloads.download()` é uma requisição iniciada pelo NAVEGADOR, não
     pela extensão. A regra de sessão do declarativeNetRequest que injeta o
     `Referer: https://www.tiktok.com/` nunca é aplicada a ela, e sem o Referer
     a CDN responde 403. Medido lado a lado na MESMA URL: `fetch()` de uma
     página da extensão devolve `200 video/mp4` com 12,4 MB; `downloads.download()`
     devolve `403 text/html` com 502 bytes.
  2. `chrome.downloads.download()` RESOLVE quando o item é CRIADO, não quando os
     bytes chegam. Por isso o 403 era reportado como `{ ok: true }` e o ícone
     ficava verde em cima de uma página de erro salva no disco.

  Correção: vídeo do TikTok agora passa pelo documento offscreen — `fetch` ali
  carrega o Referer, e o `blob:` resultante é o que vai para o download. Se o
  offscreen não estiver disponível, o worker busca os mesmos bytes e entrega um
  `data:`. E todo download direto passou a esperar o item sair de `in_progress`,
  então uma falha do servidor vira erro no painel em vez de tique verde.

  A exclusão do TikTok em `downloadImageViaOffscreen` existia pela suspeita de
  que a regra não alcançaria um `fetch` do nosso próprio offscreen. Alcança —
  a suspeita nunca tinha sido testada. A função virou `downloadViaOffscreen` e
  atende imagem e vídeo.

### Adicionado
- **Stagger ao reordenar o grid.** Mudar a ordenação reorganizava os cards em um
  quadro só. Agora eles sobem em ordem de leitura (260ms, atraso de 22ms por
  card, travado no 12º para uma coleta de 137 não deixar o último esperando três
  segundos).

  O grid NÃO é remontado: os cards seguram `<img>` que perderiam o cache e
  buscariam de novo a cada ordenação. Em vez disso o container alterna entre
  duas keyframes idênticas (`sw-a` / `sw-b`), o que troca o `animation-name` de
  cada filho e reexecuta a animação nos mesmos nós do DOM — 24/24 `<img>`
  sobreviveram à inversão de ordem, medido. Um re-render que não muda a ordem
  (um download terminando) não reanima nada.
- **Entrada do popup de opções (engrenagem).** O `<Select>` do Radix já se
  animava; este é escrito à mão e aparecia pronto, sem dizer de onde veio.

### Alterado
- **Uma curva e uma duração para o painel inteiro.** `transition-all` /
  `transition-colors` do shadcn carregam o padrão do Tailwind (150ms, outra
  curva), e `transition-all` ainda anima LAYOUT — largura e padding entravam na
  transição, a um reflow por quadro. Agora botões, ícones, inputs, switch,
  abas, segmented, plataformas e o voltar usam `.sw-hoverable`: cor/fundo/borda/
  sombra em 160ms e `transform` em 110ms, porque um clique precisa acontecer sob
  o dedo, não correr atrás dele.

---

## [0.83.0] — 2026-08-17

### Adicionado
- **Movimento no painel.** Estava tudo brusco: trocar de aba repintava o corpo
  inteiro em um quadro, um `<details>` pulava aberto e o dropdown aparecia sem
  dizer de onde veio. Nada aqui é enfeite — cada animação responde "o que mudou,
  e de onde veio?", que é a pergunta que uma troca instantânea deixa para você
  resolver sozinho.
  - **Troca de aba / ferramenta**: fade + 4px de subida (180ms). Usa `key` para
    remontar — uma transição CSS não dispararia, porque a subárvore antiga é
    destruída, não reestilizada.
  - **Dropdown**: cresce a partir da borda do gatilho (antes aparecia centrado
    em si mesmo, então abrir para baixo e para cima eram indistinguíveis).
    Fechar é mais rápido que abrir — dispensar deve parecer sair da frente.
    O chevron do gatilho gira junto.
  - **Seções recolhíveis** (Peso do TE, legenda): altura animada via
    `interpolate-size` + `::details-content`.
  - Uma única curva (`--sw-ease`) para o painel inteiro, para o app se mover
    como uma coisa só.
- Tudo entre 140–220ms e **tudo desligado sob `prefers-reduced-motion`**.

---

## [0.82.1] — 2026-08-17

### Corrigido
- **Ordenar por alcance estava lá, com outro nome.** O menu dizia "Views por
  seguidor" enquanto o card imprimia `352×` ao lado do ícone de tendência e
  chamava de **Alcance** — mesmo número, dois nomes, então a opção não era
  encontrável. Agora o menu diz `Alcance (×)`, e ela sobe para a SEGUNDA
  posição, logo abaixo de Padrão, porque é a métrica que lidera o card.
  A coluna da planilha acompanha: `Alcance (views/seguidor)`.
  Verificado ao vivo em `#cardreading`: 352 → 45 → 35 → 10 → 8.9 → 8.4 → 6.3.

---

## [0.82.0] — 2026-08-17

### Adicionado
- **Alcance (views por seguidor) virou o primeiro número do card**, com nota por
  cor. Views dizem o tamanho do número; alcance diz se o FORMATO funcionou,
  independente do tamanho da conta — que é a pergunta que se faz varrendo uma
  grade de hashtag. A escala:

  | | | |
  |---|---|---|
  | cinza | `< 1×` | ficou na base de seguidores |
  | azul | `1–3×` | alcance normal |
  | verde | `3–10×` | o formato funcionou |
  | âmbar | `10–50×` | alcance forte |
  | laranja | `50×+` | estourou |

  Medido ao vivo em `#cardreading` (24 vídeos): 5 / 6 / 10 / 2 / 1 — a escala
  separa de verdade, não empilha tudo num balde só. Um `352×` laranja com brilho
  salta da grade; um `0.2×` cinza some. Sem vermelho de propósito: aqui não
  existe estado de erro, e vermelho leria como alerta.
- **Legenda "O que significam os números"** no painel: cada ícone do trilho
  explicado, a fórmula do TE com os PESOS ATUAIS (não uma genérica que envelhece)
  e a escala de alcance — desenhada a partir do mesmo `REACH_TIERS` de que os
  cards se pintam, então a legenda não tem como descrever uma escala que os
  cards não usam.

### Corrigido
- **`3.4K · 352×` dividido em duas linhas.** Os dois números dividiam o ícone de
  seguidores, então lia-se como se ambos fossem seguidores. Agora seguidores tem
  o ícone de pessoa e o alcance tem o seu (`trending-up`).
- **A barra de ferramentas do TikTok cabia em uma linha só e não cabia.** Oito
  controles espremiam os dois selects até "P…" e "To…" — os selects são os
  membros flexíveis da linha, então a largura de cada botão saía deles. Selects
  ganharam uma linha própria; os botões, a seguinte.
- **Pesos do TE recolhidos** num `<details>` com os valores no resumo
  (`1·4·4·2`). É ajuste de uma vez por nicho, não controle de sessão, e aberto
  custava duas linhas logo acima da grade.

---

## [0.81.0] — 2026-08-17

### Corrigido
- **A busca do TikTok não capturava NADA.** Abrir
  `tiktok.com/search?q=%23cardreading` — a superfície onde uma pesquisa de hashtag
  de fato começa — rendia zero registros, por dois motivos independentes que se
  escondiam um atrás do outro:

  - o regex de endpoints cobria `/api/<algo>/item_list`, e a busca não tem essa
    forma: a aba padrão "Melhores" é `/api/search/general/full/` e a aba "Vídeos"
    é `/api/search/item/full/`. Nenhuma das duas batia;
  - e mesmo que batessem, o leitor só olhava `itemList` / `items`, enquanto a
    busca responde `item_list` (snake_case) ou `data[] → {type, item}`.

  As duas metades agora estão cobertas, junto com `/api/search/user/full/` e
  `/api/user/detail/` (estatísticas do criador). Medido ao vivo: 0 → 48 vídeos em
  três rolagens.

- **A página de um vídeo dependia de um blob que o TikTok apaga.** O item aberto
  não vem por fetch nenhum — é renderizado no servidor dentro de
  `__UNIVERSAL_DATA_FOR_REHYDRATION__`. Esse blob era lido pela ponte isolada, que
  roda em `document_idle`, e o TikTok registra um service worker: numa carga
  quente a mesma URL que tinha servido o blob minutos antes vinha sem ele. Agora
  são três fontes, nessa ordem: a captura de fetch, o blob lido em
  `document_start` (antes da hidratação poder removê-lo) e, por último, os números
  que estão na tela (`data-e2e="like-count"` e vizinhos). Views não aparecem no
  DOM de uma página de vídeo, então nessa terceira via o TE fica nulo em vez de
  ser inventado sobre um denominador menor.

### Adicionado
- **A sobreposição de estatísticas do Instagram, agora no TikTok.** Cada tile de
  grade e o player ganham o mesmo painel: views, curtidas, comentários,
  compartilhamentos, salvamentos, TE %, seguidores · views por seguidor e data —
  mais os botões salvar / baixar vídeo / baixar miniatura / transcrever. Liga e
  desliga pelo painel (`sw_tt_overlay`).

  Dois detalhes que só aparecem ao vivo: o player do TikTok pinta uma camada de
  clique sobre toda a sua subárvore (a mesma armadilha do Instagram, onde nosso
  botão chegava em SEXTO no `elementsFromPoint`), então os trilhos do player moram
  numa camada fixa de topo posicionada sobre ele; e o TikTok mistura tamanhos de
  tile na mesma página — 185×249 na barra "Você pode gostar" contra 252×336 na
  busca — então abaixo de 230px o painel cai para três linhas em vez de estourar
  a borda e cortar os próprios números.

- **Seguidores e views por seguidor, de graça.** `authorStats` viaja em todo item
  de lista do TikTok. O mesmo número no Instagram custa uma requisição de
  enriquecimento por post, e views por seguidor lá não dá nem para ordenar.

- **Paridade do painel Ordenar:** filtro de período, "Coletar (rolar 10×)",
  exportação `.xlsx` (23 colunas, com áudio, hashtags, local e a URL da legenda
  automática), ordenação por seguidores e por views/seguidor, e pesos de TE
  editáveis — quatro termos aqui (curtida, comentário, compartilhamento, salvo)
  contra três no Instagram, porque o TikTok expõe shares e saves.

  A coleta rola `<main>`, não a janela: a grade do TikTok não rola o documento
  (`document.scrollingElement.scrollHeight === clientHeight` enquanto
  `main.scrollHeight` ia de 2250 a 7287), então rolar a janela ali não paginava
  coisa nenhuma.

- **Transcrição sem Whisper quando dá.** ~2/3 dos vídeos trazem uma faixa WebVTT
  de ASR pronta em `subtitleInfos` / `claInfo.captionInfos`; o resto continua indo
  para o Whisper.

- `docs/research/tiktok-data-map.md` — o mapa de endpoints, o que a grade tem
  contra o que a página do vídeo tem, e as duas armadilhas de medição (um hook de
  `fetch` instalado depois do load não pega nada, e
  `performance.getEntriesByType("resource")` corta em 250 entradas, que os ~220
  chunks estáticos do TikTok estouram antes da primeira chamada de API).

### Mudado
- `src/lib/shared/` ganhou `ttItems.js` (uma única tradução de payload → registro,
  no lugar das duas que já tinham divergido: `liteItem` na captura e `mapItem` na
  ponte), `ttFormat.js`, `fmt.js` (`fmtDate`/`fmtER`, que existiam em duas cópias)
  e `harvest.js` (período e cadência de rolagem, que não tinham nada de Instagram
  apesar de morarem em `igFilters.js`).
- A superfície de um registro do TikTok passa a ser carimbada onde ele é
  capturado, não na hora de repassar — um replay reenvia tudo que a captura já
  viu, e o carimbo tardio renomeava os vídeos do perfil anterior como sendo do
  perfil aberto agora. O Instagram já tinha aprendido isso.

---

## [0.80.0] — 2026-08-17

### Mudado
- **Downloads: 22 pastas viraram 3.** A árvore era
  `social-mate/<plataforma>/<tipo>/`, montada por um mapa de plataformas mais um
  mapa de tipos POR plataforma — que é como o Facebook acabou com `fotos` enquanto
  todo mundo tinha `imagens`. Agora:

  ```
  social-mate/
    videos/    fb-astravale-1234.mp4   ig-ivy-DaBFBcgxZIi.mp4   tt-veloria691-765….mp4
    imagens/   fb-astravale-1234.jpg   tt-veloria691-765…-thumb.jpg
    dados/     tt-765…-2026-08-16.json   ig-tag_cardreading-2026-08-16.xlsx
  ```

### Por que os dois mapas não valiam nada
- **Todo nome de arquivo já dizia as duas coisas.** `tt-veloria691-765….mp4` diz a
  plataforma no prefixo e o tipo na extensão — então
  `social-mate/tiktok/videos/tt-…-765….mp4` falava "tiktok" duas vezes e "vídeo"
  duas vezes.
- **Só uma coisa ainda justifica uma pasta:** manter o volume de lixo longe do
  arquivo que você foi buscar. Um despejo de capas são 50–200 miniaturas e
  JSON/XLSX são dados, não mídia. Isso são três baldes, e mais nada.
- Os nomes **não mudaram**: prefixo `fb-`/`ig-`/`tt-`/`pin-`, autor, id e o sufixo
  `-thumb` continuam exatamente como estavam. Quem some é a pasta, não a
  informação.

### Corrigido
- **O ZIP do álbum do Facebook ia parar junto com as fotos.** Ele é nomeado pelo
  tipo `image` (contém fotos), então caía em `facebook/fotos/`. A extensão é o
  sinal honesto do que são os bytes, e agora ela vence o tipo declarado: `.json`,
  `.xlsx`, `.csv`, `.txt`, `.vtt`, `.srt` e `.zip` vão para `dados/` venha de onde
  vier.
- **`resolveDownloadPath` distingue caminho pronto de nome cru pelo SEGMENTO RAIZ,
  não pelos campos da mensagem.** Um painel manda `kind: "video"` junto com o
  caminho que ele mesmo montou; decidir por `kind` gerava
  `social-mate/videos/social-mate/videos/tt-x.mp4`. Tem teste de idempotência
  travando isso.

### Migração
- Nada se move. O Chrome não mexe no que já gravou — os arquivos antigos ficam
  onde estão e só os novos usam a árvore nova.

---

## [0.79.0] — 2026-08-16

### Adicionado
- **Barra de progresso no player do Instagram** (`/p/…`, `/reel/…`, `/reels/…`):
  fina na borda de baixo do vídeo, engorda no hover, e clicar/arrastar navega no
  vídeo. Verificado ao vivo nos dois formatos — post 25,7 s e reel 33,58 s.

### Como ela é leve (e por que não é um ticker)
- **Quem anima é o navegador, não nós.** O preenchimento é UMA animação Web
  Animations (`transform: scaleX`) com duração igual ao tempo que falta: roda no
  compositor, como uma transição CSS. **Zero JavaScript por quadro** — nada de
  `requestAnimationFrame`, nada de `setInterval`.
- Medido antes de escrever a barra: uma animação dessas acompanha o relógio do
  vídeo com **15 a 29 ms** de diferença em 6 segundos. Um laço de rAF gastaria uma
  chamada por quadro, numa página que já re-renderiza sem parar, para não chegar
  mais perto do que isso.
- `timeupdate` (que o Instagram já dispara ~4×/s, então não custa nada a mais) é
  só conferência: acima de 250 ms de diferença a animação leva um empurrão; um
  salto maior que 1,5 s é loop ou scrub e ela é refeita. Custo por player: 3 divs,
  8 listeners, 1 animação, 0 timers.
- Pausar cancela a animação e deixa o preenchimento parado no ponto certo
  (verificado: 0.064 → 0.064 parado, volta a andar ao despausar).

### Detalhes que não são óbvios
- **Os controles nativos (`video.controls = true`) até aparecem** — e seriam de
  graça — mas o Instagram pinta uma camada `role="presentation"` por cima da
  faixa de controle, e o `<video>` não escapa desse contexto de empilhamento sem
  mexer nos contêineres do próprio Instagram. Brigar com isso em cada superfície
  é justamente a gambiarra que este approach evita: a barra mora na camada
  própria da extensão (`#sw-ig-layer`), que já ganha o hit-test.
- **O vídeo do Instagram é MSE** (`src` é `blob:`): `duration` só existe depois que
  o player alimenta o MediaSource, então toda conta checa isso antes — buscar
  `NaN` lança. O clipe inteiro entra no buffer em segundos (33,6 de 33,6), então
  arrastar para qualquer ponto responde na hora.
- **Reels dão loop**: o `currentTime` volta para ~0 sozinho. Isso chega como um
  salto para trás e refaz a animação, em vez de ser tratado como desvio.
- O clique na barra é engolido (`stopPropagation` + `preventDefault`) porque o
  player alterna play/pause na sequência de ponteiro — arrastar não pode virar
  uma pausa.

---

## [0.78.2] — 2026-08-15

Varredura de bugs sobre o código todo (revisão + conferência ao vivo no navegador).

### Corrigido
- **O peso do TE nunca chegava ao overlay do Instagram.** Duas falhas em série:
  1. `ER_WEIGHTS_KEY` era lido no topo do bridge.js mas declarado ~300 linhas
     abaixo, na região inlinada do igFormat — zona morta temporal. O
     `ReferenceError` caía no `catch (_) {}`, então a leitura inicial E o listener
     de `onChanged` morriam calados, e o overlay ficava nos pesos padrão para
     sempre. A fiação de storage foi movida para DEPOIS da região.
  2. mesmo corrigido, nada repintava: a assinatura que decide se um tile precisa
     ser redesenhado é feita das CONTAGENS do post, então trocar o peso
     re-renderizava e pulava todo tile já na tela. Os pesos entram na assinatura.
  - Conferido ao vivo em um perfil: `(28 + 4×50 + 3×50)/650` → o tile foi de
    8,62% para 58,2% e voltou, sem recarregar a página.
- **O player de reels agia no reel anterior.** O carimbo `data-sw-media` é escrito
  na CAIXA do player (que sobrevive à troca de reel, ao contrário do `<video>`),
  mas um host já carimbado era pulado para sempre — então rolar para o próximo
  reel deixava o id antigo no lugar, e stats/baixar/salvar/transcrever atuavam no
  vídeo errado. Agora o carimbo é refeito quando a mídia sob a caixa muda
  (identidade do `<video>` + `src`), e o carimbo velho é REMOVIDO antes: não
  resolver nada é recuperável, apontar para o reel errado não é.
- **Link do card virava reel mesmo quando era vídeo de página.** `fbCardLink`
  reescrevia qualquer `/watch/?v=` como `/reel/<id>`, mas a captura grava watch de
  propósito para post de vídeo (`/<página>/videos/<id>` e o teatro `?v=`). A
  captura agora grava também a FORMA do link (`videoKind`), e só registro sem essa
  marca — os antigos, de antes da correção — continua sendo reescrito.
- **Enriquecimento carimbava a superfície errada.** A fila anda a 1 req/s e pausa
  com a aba escondida, então uma página de 24 leva ≥24 s: sair da hashtag para um
  perfil nesse meio tempo fazia os pendentes carimbarem `profile:<user>` em posts
  de hashtag (e o bridge ainda preenchia o username por ali). A superfície agora
  viaja com o `pk` na fila.
- **Playhead deixava uma porta órfã viva.** `bind()` chamava `drop()` e só então
  esperava `tabs.query`; dois gatilhos juntos (`onActivated` + `onUpdated` de SPA)
  abriam duas portas, e a perdedora nunca era desconectada — seu `onDisconnect`
  comparava com `portRef.current` e nunca batia. Agora cada `bind` tem senha: a
  antiga desconecta e para de emitir tick.
- **Parar a coleta sem coleta rodando travava a próxima.** `igScrollStop` só era
  limpo ao fim de um ciclo; um Parar clicado depois do fim real deixava a flag
  armada e o próximo Coletar saía no primeiro passo. Limpa no início do ciclo.
  Conferido ao vivo: Parar sem ciclo → Coletar → `scrollY 0 → 3234`.
- **Planilha .xlsx quebrava sem superfície.** `surface` é null antes da primeira
  resposta da página (e com "mostrar tudo" numa página sem superfície), e
  `surface.replace(...)` lançava TypeError — clique sem download e sem aviso. Cai
  para `tudo`.
- **Limpar um campo de peso zerava o peso.** `Number("")` é 0, finito e ≥ 0, então
  passava pela validação: apagar para redigitar zerava o termo e reescrevia o
  campo como "0". Campo vazio agora significa "usar o padrão".
- **Pinterest no Aquecer era um beco sem saída.** O seletor do topo oferece as
  quatro plataformas, mas o Aquecer só existe para três: escolher Pinterest ali
  mostrava a plataforma selecionada e o corpo caindo num seletor que não a lista.
  Agora essa escolha leva para a Pesquisa, que toda plataforma tem.
- Índice `igUsersByName` sem teto (só `igUsers` era podado), bytes de controle
  crus no regex do `xlsx.js` (mesmo conjunto, agora escapado) e import morto no
  `Shell.jsx`.

---

## [0.78.1] — 2026-08-15

Auditoria do filtro da pesquisa (0.77.0), com o custo medido na página.

### Alterado
- **A passada deixou de percorrer o feed inteiro.** Ela lia um
  `getBoundingClientRect()` por post JÁ carregado a cada quadro de rolagem —
  medido: 0,4 ms para 33 filhos, ou seja ~4 ms por quadro numa sessão de hashtag
  com 300 posts, para reaprender o que o IntersectionObserver já sabia. Agora o
  observador É a lista de trabalho: a passada olha só o que está perto da tela
  (mais os poucos posts devendo uma reconferência), e o custo não cresce mais com
  o tamanho do feed. `pending` virou contador, não varredura.
- Mudar a regra continua refiltrando o feed todo na hora — agora por um
  `sweepAll()` explícito, disparado só quando a regra muda, e não por acidente a
  cada quadro.

### Corrigido
- **Veredito zerado ficava para sempre.** A releitura só valia para post
  APROVADO; um REPROVADO nunca era reconferido — e ele está escondido, então nada
  mais olhava para ele. Se a barra de ações montasse um quadro antes dos números
  pintarem, o post era lido como 0/0/0, reprovava e sumia da pesquisa pelo resto
  da sessão. Agora uma leitura sem número nenhum é marcada e reconferida (até 3
  vezes, 1,2 s de intervalo) antes de o zero ser aceito.
- **Referências presas ao sair da pesquisa.** `near`/`recheck` seguram os
  elementos do feed (diferente de `verdicts`, que é WeakMap); sem limpá-los, todo
  post de toda pesquisa feita na aba continuava alcançável. `teardown()` esvazia
  os dois.
- **Timer órfão a cada reload da extensão.** A geração que sai de cena parava os
  observadores mas deixava o vigia de navegação SPA (700 ms) rodando para sempre;
  agora ele também é encerrado.

---

## [0.78.0] — 2026-08-15

Oito melhorias no Instagram, medidas contra a extensão de referência (IG Sorter
2.4.1) e contra o que o Instagram realmente manda hoje.

### Corrigido
- **As visualizações voltaram.** A busca por palavra-chave
  (`xdt_fbsearch__top_serp_graphql`) parou de mandar views: medido ao vivo em
  15/08/2026, `view_count: null` em 24 de 24 vídeos e nenhuma chave `play_count` /
  `ig_play_count` — com `like_count` presente nos 24 e
  `like_and_view_counts_disabled` falso. O campo não mudou de nome; aquele endpoint
  simplesmente parou de trazer. `/api/v1/media/<pk>/info/` responde play_count 52222
  para o mesmo post, então um vídeo sem views vira um pedido — **um por segundo, e
  só com a aba visível**. (A referência dispara os 24 de uma vez, sem fila.) O
  `x-ig-app-id` é pego do tráfego do próprio Instagram, não fixado no código.

### Adicionado
- **Tamanho do criador.** Seguidores, seguindo, nº de posts, nº de reels, bio,
  link da bio e conta comercial, colhidos passivamente dos payloads que já
  passavam por aqui — zero requisições novas. O overlay ganhou a linha de
  seguidores; a planilha ganhou "views por seguidor", que é o número que separa
  "foi bem" de "foi bem PARA uma conta desse tamanho".
- **Áudio do reel.** `audio_id`, autor e duração do som original (ou da faixa
  licenciada) — o link `instagram.com/reels/audio/<id>/` lista todo mundo que
  está usando aquele som.
- **Filtro por período** — 7/14/30/90/180 dias, 1 e 2 anos. Um post sem data é
  MANTIDO: as grades costumam omitir `taken_at`, e escondê-los pareceria que o
  filtro comeu resultados.
- **Peso do TE editável** (curtida / comentário / repost). O overlay na página lê
  os mesmos números que o painel usa para ordenar.
- **Coleta em ritmo humano** — rola a página para o Instagram paginar, com pausas
  que crescem (3 s nas primeiras 5, 6 s nas 5 seguintes, 10 s daí em diante).
- **Planilha .xlsx** com link, perfil, seguidores, views, curtidas, comentários,
  reposts, TE, views/seguidor, data, legenda, áudio e bio. Escrita sobre o
  `zipWriter` que já existe: um .xlsx é um zip de XML, e a referência carrega o
  ExcelJS inteiro (a maior parte dos 970 KB dela) para fazer o mesmo. A miniatura
  vai como link, não embutida.
- **Overlay no player de reels e no permalink** (`/reels/<code>/`, `/reel/…`,
  `/p/…`). Lá não existe `<a>` em volta do vídeo, então a varredura por link não
  achava nada — a página onde a estatística mais importa era a única sem ela.
  Verificado ao vivo em `/reels/DaBFBcgxZIi/`: 17 players marcados, 17 raias com
  93,3 mil views · 4,6 mil · 1,4 mil · 271 · 12,2% · data.
- **Os botões não pausam mais o reel — e agora recebem o clique.** O player do
  Instagram pinta uma camada `role="button"` do tamanho do vídeo POR CIMA de tudo
  que está dentro da subárvore dele. Com a raia pendurada ali, o clique real nunca
  chegava aos nossos botões: `elementsFromPoint` no centro do botão devolvia a
  camada do Instagram em 1º e o nosso `button` em 6º. Nenhum z-index resolve isso
  de dentro da subárvore, então as raias do player passaram a viver numa camada
  própria (`#sw-ig-layer`, `position:fixed`, z-index alto, pendurada no `<html>`,
  fora da raiz do React), posicionada sobre o player a cada passada e reposicionada
  no scroll/resize — a mesma forma que o overlay do Facebook já usava, pelo mesmo
  motivo.
  As duas raias também engolem a sequência de ponteiro
  (`pointerdown`/`mousedown`/`pointerup`/`mouseup`), com `stopPropagation` e não
  `stopImmediatePropagation`, para o menu de idioma do próprio botão continuar
  funcionando.
  Verificado com CLIQUE REAL (não evento sintético — o sintético pula o hit-test e
  passava mesmo quebrado): miniatura baixou `ig-agnestarot-DaBFBcgxZIi-thumb.jpg`,
  vídeo baixou 5,4 MB, salvar gravou na Biblioteca, transcrever abriu o menu
  BR/EN — e em todos os quatro o reel continuou tocando.
- **A raia do player deixou de congelar.** Ela era montada uma vez e nunca mais:
  como as views chegam ~1 s depois (o enriquecimento por mídia), a raia ficava
  para sempre com curtidas/comentários/data e SEM views e SEM TE — exatamente o
  que apareceu no player. A verificação de assinatura já cobria isso; o `continue`
  que eu tinha posto antes dela é que impedia qualquer remontagem.
- **A raia do player subiu para o meio** (60% da altura, ancorada pela camada).
  Colada embaixo ela disputava espaço com o botão de mudo do Instagram e se lia
  como parte da legenda.
- **Botão de transcrever na raia do reel/post.** A raia tinha salvar, baixar mídia
  e baixar miniatura; transcrever só existia nos stories e no painel. Mesmo caminho
  do Whisper, com o badge BR/EN e o mesmo menu de dois toques dos stories
  (idioma primeiro, job depois — o badge seria mentira se o botão não deixasse
  trocar). Verificado ponta a ponta: `DaBFBcgxZIi` → `done`, 725 caracteres, com
  views/curtidas/comentários no registro.

### Detalhes que não são óbvios
- `ER_WEIGHTS` passou a ter UMA definição (`lib/shared/igFilters.js`): duas cópias
  inlinadas no mesmo content script são `const` repetido — SyntaxError que derruba
  a bridge inteira.
- O bloco dos pesos não pode ser inicializado no topo do script: a região inlinada
  vem depois, e ler a constante ali é temporal dead zone (`Cannot access 'D' before
  initialization`). Começa `null`; `engagementRate` já cai no padrão.
- **As props do React só existem no mundo MAIN.** A primeira tentativa de ler
  `media$key.id` / `videoFBID` foi escrita na bridge, que roda no mundo ISOLADO: os
  dois mundos compartilham o DOM, não as propriedades JS penduradas nos elementos,
  então a busca não encontrava nada e nada aparecia. Agora quem resolve é o
  main-world, que escreve o id de volta como ATRIBUTO (`data-sw-media`) — atributo
  atravessa a fronteira. A extensão de referência não tem esse problema porque o
  script dela inteiro roda no MAIN.
- Estatísticas de criador não existem em NENHUM payload de busca — nem no
  `/info/`, cujo `user` não traz `follower_count`. Elas chegam em payloads de
  perfil, então o join também casa por @handle: os itens da própria timeline de
  perfil não carregam objeto `user`.

---

## [0.77.0] — 2026-08-15

Filtro de engajamento na pesquisa do Facebook. Você diz o mínimo de curtidas,
comentários e compartilhamentos; enquanto rola `/search/*` ou `/hashtag/*`, quem
não bate a regra sai do feed. Combinação E/OU: "2000 comentários OU 200
compartilhamentos", ou os dois ao mesmo tempo.

### Adicionado
- **Ferramenta "Filtrar"** (Pesquisa → Facebook): liga/desliga, três mínimos
  (branco = ignora a métrica) e o combinador E/OU, com contagem ao vivo
  ("4 exibidos · 7 ocultos"). A regra vive em `chrome.storage.local`
  (`sw_fb_filter`), então continua valendo com o painel fechado, depois de um
  reload e em qualquer outra aba do Facebook.
- **`src/content/fb/feed-filter.js`** — o filtro em si. Fatos medidos ao vivo em
  `/search/top?q=%23auralytrend` (2026-08-15) que sustentam o desenho:
  - o Facebook JÁ virtualiza esse feed: filho fora da tela perde o conteúdo mas
    mantém a altura, e filhos só são acrescentados, nunca removidos → **o filho do
    `[role="feed"]` é a identidade do post**. Permalink não serve: dois posts
    diferentes carregavam o mesmo `/stories/…`;
  - a faixa de montagem é ~−0,5 a +2,3 telas, ou seja, dá para ler as contagens de
    um post ~2 telas antes de ele ser visto e escondê-lo em silêncio;
  - `display:none` no filho encolhe a página exatamente na altura dele, não mexe no
    `scrollY` e **não trava a paginação** (38 → 54 filhos com 47 escondidos, até
    "End of results").
  - Custo em regime: 0,2–0,3 ms por passada. As passadas são disparadas por
    IntersectionObserver (margem 200%) + MutationObserver de `childList`, com um
    tique de 500 ms que só roda enquanto existe post indeciso.
- **Chip na página** (canto inferior esquerdo): mostra exibidos/ocultos e liga ou
  desliga o filtro sem sair do feed. Fica pendurado no `<html>`, fora da raiz React
  do Facebook — dentro do feed ele morreria no próximo re-render.
- **`readCountsByControl()`** em `src/lib/shared/fbCounts.js`: lê a barra de ações
  arquivando cada número no controle a que ele pertence (por conter o número ou
  pela distância até o centro), com recuo para a leitura posicional.

### Corrigido
- **Contagem zero deslocava a leitura.** O Facebook não imprime número nenhum ao
  lado de um controle zerado, então um post com 4 reações, 0 comentários e 2
  compartilhamentos renderiza "4 … 2" — e a leitura POSICIONAL de
  `readPostCounts` arquivava os 2 compartilhamentos como 2 comentários, passando
  num filtro de "≥ 2 comentários". Medido ao vivo: números em x≈1027 e x≈1131
  contra controles em curtir x≈1013, comentar x≈1065, compartilhar x≈1117.
  `readPostCounts` (usada pelos scrapers de reel) segue como estava.

### Notas de comportamento
- Mudar o limite NÃO exige rolar de novo: as contagens já lidas ficam em cache e
  são reavaliadas contra a nova regra na hora, inclusive para posts que o Facebook
  já desmontou.
- Esconder um post que ficou ACIMA da tela devolve a mesma distância ao scroll (e
  o inverso ao reexibir), senão a página pula debaixo dos olhos de quem lê.
- Post que ainda não montou não é escondido — indeciso continua visível e é
  julgado quando o Facebook o renderiza. Aba em segundo plano não monta nada, e
  aí o filtro simplesmente espera.
- Sair da pesquisa (navegação SPA) devolve todos os posts e remove o chip.

---

## [0.76.0] — 2026-08-15

### Corrigido
- **O link do card abria outro reel.** Um reel capturado a partir de um FEED era
  salvo com `/watch/?v=<id>` — a rota /watch cai no FEED de reels quando o Facebook
  não serve o item, e aí toca qualquer coisa. Agora a captura guarda a FORMA do
  link do próprio post (`/reel/<id>` para reel, `/watch/?v=` para vídeo de página),
  e os registros antigos em forma de watch são reescritos como `/reel/<id>` na hora
  de abrir. Conferido ao vivo: `/reel/1846308513007203` abre o vídeo do James Love
  Guide, que é exatamente o dono do registro.
  - Nota honesta: uma primeira leitura disso concluiu que `/watch/?v=` SEMPRE
    desvia reels para o feed. Aquilo foi medido enquanto o Facebook servia páginas
    de erro para este perfil, e a mesma sonda deu resposta oposta uma hora depois.
    O sinal de redirect não é confiável e não há nada construído sobre ele.

### Alterado
- **Três abas no topo: Pesquisa · Aquecer · Arquivo.** "Aquecimento" virou
  "Pesquisa", o "Aquecer" saiu de dentro dela e subiu para o topo, e "Biblioteca"
  virou "Arquivo". A aba Pesquisa lista só as ferramentas de pesquisa da
  plataforma; o seletor de plataforma é o mesmo componente nas duas abas.
- O warmer só existe para Facebook, Instagram e TikTok, então a aba Aquecer oferece
  apenas essas três — `WarmTool` lê `PLATFORMS[platform].defaultMode` no mount e
  quebraria com Pinterest.
- Nada de navegação salva se perde: `tab: "warm"` guardado continua significando o
  warmer (agora no topo), e uma ferramenta lembrada que sumiu da aba Pesquisa cai
  para a primeira da plataforma.

---

## [0.75.0] — 2026-08-15

Karaokê. A transcrição salva acompanha o vídeo que está tocando na aba: a linha
que está sendo falada fica destacada, a lista rola sozinha, e clicar numa linha
pula o vídeo para aquele ponto. Vale para Transcrições e para Salvos.

### Adicionado
- **Playhead da página → painel.** O content script publica `{videoId, t, paused}`
  numa porta (`fbw-playhead`); o painel decide qual linha é (`lib/playhead.js`).
  A página é dona do relógio — medido ao vivo: `timeupdate` dispara ~3,8×/s
  (intervalo mediano 265 ms), o que dá ~5 atualizações por chunk de 1,31 s. Sem
  rAF, sem polling.
- **Clicar numa linha pula o vídeo.** Verificado ao vivo: o Facebook não briga com
  o seek (11,71 → 23,71 parou em 24,00 e continuou tocando).
- **`lib/playhead.js`** — `chunkIndexAt(chunks, t)`, puro e testado: início do chunk
  pertence ao próprio chunk, buraco entre legendas segura a linha anterior em vez de
  piscar, e a última linha fica acesa quando o vídeo passa do fim da transcrição.
  Destaca 150 ms adiantado — a linha que aparece exatamente na primeira sílaba é
  lida como atrasada.

### Detalhes que não são óbvios
- **O `videoId` viaja em TODO tick.** Uma página de reel troca a URL 150-175 ms antes
  de trocar o card montado (medido), então tempo e id colhidos separados podem ser de
  reels diferentes. Junto, o painel recusa o par trocado em vez de rolar a
  transcrição errada. O mesmo vale para o seek: pedido com id de outro vídeo é
  ignorado.
- **A rolagem é do container, não `scrollIntoView`.** A lista vive numa caixa de
  176 px dentro da Biblioteca, que também rola; `scrollIntoView` sobe por todos os
  ancestros roláveis e sacudiria o painel inteiro a cada linha.
- **Nada de player próprio.** Tocar o vídeo dentro do painel funciona (um
  `progressive_url` do fbcdn carrega no `chrome-extension://`), mas 1 em 3 reels
  testados não expõe URL nenhuma (os que chegam por paginação SPA) e a URL expira
  em ~5 dias. O vídeo da própria aba não tem nenhum desses problemas.
- Sem transcrição para o vídeo que está tocando, nada muda na tela.

---

## [0.74.1] — 2026-08-10

### Corrigido
- **Transcrever no feed pegava OUTRO post.** Reproduzido ao vivo em
  `facebook.com/hashtag/soulmate`: o trilho sobre o vídeo de 7,9 s disparou o job do
  vídeo de 35,1 s — metadados, áudio e transcrição do post errado.

  Causa: os trilhos do feed são `position: fixed` e só acompanham o post por um
  handler de scroll, e esse handler usava `requestAnimationFrame` **sem nunca
  limpar a flag de fila**. `requestAnimationFrame` não roda em aba em segundo
  plano — então um scroll com a aba escondida travava a flag em `true` para
  sempre. Dali em diante os trilhos ficavam parados na TELA enquanto o feed rolava
  por baixo, e o botão que aparecia ao lado do post B pertencia ao post A.

  Duas correções: um `setTimeout` corre junto com o frame (a flag sempre limpa) e
  voltar a ficar visível reposiciona na hora; e, no clique, a geometria decide —
  um trilho flutuante que não está mais sobre o vídeo a que foi vinculado usa o
  vídeo que está de fato embaixo dele, e se não houver nenhum o job falha em vez
  de transcrever o post errado em silêncio (`src/lib/shared/railTarget.js`).

---

## [0.74.0] — 2026-08-10

### Adicionado
- **Barra de progresso real** na transcrição, no card da Biblioteca. Não é
  estimativa: são bytes do modelo (`progress_callback`), bytes do áudio
  (`content-length` + leitura em stream) e as janelas de 30 s do Whisper, contadas
  pelo `WhisperTextStreamer` — o total de janelas é conhecido pelo PCM decodificado
  antes da primeira rodar.
- O progresso trafega em mensagens (`FBW_TX_PROGRESS`), **nunca em storage**: o
  mapa de transcrições é único, enfileirado e cheio de miniaturas — escrevê-lo a
  cada token derrubaria o painel. Painel fechado só perde a barra; o registro cai
  igual.
- Tudo isso é **consultivo**: o streamer é construído em `try/catch` próprio e cada
  emissão é protegida. Uma versão do Transformers.js que pare de aceitar `streamer`
  custa a barra, não a transcrição.

### Corrigido
- Falha de transcrição aparecia como **"Transcription failed"**, sem nada para
  investigar: o worker reportava `err.message`, e o runtime ONNX lança erros com
  mensagem vazia. Agora vai a primeira linha do stack (ou o nome do erro) quando
  não há mensagem.

---

## [0.73.0] — 2026-08-10

### Adicionado
- Escolha de idioma **BR/EN** onde antes só o Facebook tinha: no botão Transcrever
  dos **stories do Instagram**, no botão do **TikTok**, e um seletor no topo da aba
  **Transcrições** que vale para os botões do painel (Instagram Reels, TikTok
  Ordenar, TikTok Stories). Instagram e TikTok liam `fbw_transcript_language` mas
  não tinham como escrevê-lo: o idioma era o que o Facebook tivesse deixado lá.
- O controle é um só (`src/lib/shared/txLang.js`, embutido nos content scripts pelo
  gerador). As três cópias manuais de `normTxLang`/`getTxLang` saíram.

### Corrigido
- Transcrição vinda de **legenda** (TikTok `subtitleInfos`) era rotulada com a
  escolha BR/EN do usuário — mas o Whisper nunca roda nesse caminho: o texto está
  no idioma em que a TikTok escreveu a própria legenda. Agora o registro leva o
  idioma da faixa (`LanguageCodeName`), e quando ela é de um idioma que a
  Biblioteca não rotula, fica **sem etiqueta** em vez de mentir.

---

## [0.72.1] — 2026-08-10

### Corrigido
- A Biblioteca marcava **BR** em transcrições feitas em inglês. A etiqueta usava o
  padrão do produto (`br`) quando o registro não tinha idioma nenhum — e nenhuma
  transcrição anterior à 0.72 tem: aquelas rodaram com o idioma **omitido**, que o
  Transformers.js decodifica como inglês. Agora a etiqueta só aparece quando o job
  realmente registrou um idioma. (Verificado ao vivo: escolher **English** grava
  `language: "en"` e o Whisper devolve texto em inglês — o caminho já estava certo,
  quem mentia era o rótulo.)
- Excluir uma transcrição não dizia nada quando não excluía nada. O painel ignorava
  a resposta do background, então uma remoção que apagou zero registros — ou um
  service worker morto — ficava idêntica a uma que funcionou: o card continuava lá,
  em silêncio, exatamente como um botão sem handler. Agora falha aparece no card
  (e no "limpar tudo").

---

## [0.72.0] — 2026-08-02

### Adicionado
- Transcrição com escolha rápida de idioma **BR/EN** no botão do Facebook.
- O idioma escolhido fica salvo em `fbw_transcript_language` e é reutilizado por
  Facebook, Instagram e TikTok.

### Corrigido
- O valor de produto agora é `br`; valores legados `pt` ainda são aceitos, mas o
  Whisper recebe o token correto `pt` internamente.

---

## [0.71.1] — 2026-08-01

Um reel transcrito podia chegar à Biblioteca **sem curtidas, comentários e
compartilhamentos** — e, uma vez sem, nunca mais os recuperava. A causa não era
"sair do reel antes de terminar": os números eram lidos **uma única vez**, no
instante do clique, e congelados na mensagem do job. Se aquele instante não desse
certo, o registro ficava com `counts: null` para sempre.

### Corrigido
- **Os números são lidos pelo controle de comentário, não pelo de curtida.**
  `Curtir` é o único rótulo que muda de estado: depois que a conta reage ele vira
  `Amei` / `Remover Curtir`, e a busca ancorada nele não achava a linha de ações —
  devolvia `null` para tudo. Verificado ao vivo no mesmo reel: com o rótulo
  reagido, o código antigo lia `null` e o novo lê `462 mil / 6,2 mil / 28 mil`.
- **A varredura passa a ler nós de texto**, não elementos-folha. O Facebook tem
  variantes em que o número divide o `span` com um ícone; um `span` com filhos era
  pulado e o número sumia.
- **A captura espera a página assentar.** Medido ao vivo (amostragem por frame, três
  trocas de reel): a URL muda ~150-175 ms **antes** do card montado trocar, e o id
  vem da URL enquanto autor/legenda/números vêm do DOM — uma leitura nessa janela
  arquiva o engajamento de um reel sob o id do outro. Agora duas leituras
  consecutivas precisam concordar (`sameCapture`) antes de o job sair.
- **Quando os números chegam tarde, o registro é remendado.** `FBW_META_PATCH`
  tenta de novo em 400/1000/2200 ms enquanto a página ainda mostra aquele vídeo, e
  só preenche o que falta.
- **Nenhuma escrita rebaixa o registro.** `mergeMeta` trata `null` no patch como
  "não vi", não como "apague" — era assim que re-transcrever um reel apagava os
  números que já estavam salvos.
- **O mapa de transcrições tem um escritor só.** Ele tinha quatro (job, remendo,
  card instantâneo da página, excluir/limpar do painel), cada um com
  get → mutate → set: duas escritas simultâneas e uma sumia. Tudo passa pelo
  background, em fila (`lib/serialQueue.js`, agora compartilhada com `fbw_saved`).

### Adicionado
- `src/lib/shared/fbCounts.js`, `src/lib/shared/captureIdentity.js`,
  `src/lib/shared/metaMerge.js`, `src/lib/serialQueue.js` — todos com testes
  (`happy-dom` para os que leem DOM).
- Mensagens `FBW_TRANSCRIPT_PUT`, `FBW_TRANSCRIPT_REMOVE`, `FBW_META_PATCH`.

---

## [0.69.0] — 2026-07-26

Os ajudantes que os content scripts copiavam à mão agora são embutidos pela build a
partir de uma única fonte testada, a Biblioteca passa a ter um formato de registro e
um único escritor, e um download que falha diz por quê.

### Adicionado
- **`src/lib/shared/` + `npm run gen:inline`.** Um content script **não pode
  importar**: qualquer `import` faz o CRXJS gerar um `*-loader.js` que chama
  `await import(chrome.runtime.getURL(...))` em vez de um IIFE autocontido — dá para
  ver em `dist/manifest.json`, onde só `content.js` e `pin-api.js` têm loader. Num
  script de mundo MAIN esse import dinâmico obedece à CSP **da página**, que no
  Facebook/Instagram pode matá-lo e desligar a captura em silêncio.
  A solução anterior era copiar os ajudantes à mão com um comentário "espelho de
  `src/lib/x.js`" — nada garantia a cópia, e seis delas já haviam divergido. Agora a
  fonte canônica (testada, e reexportada pelas libs do painel) é copiada para uma
  região marcada de cada content script:
  ```js
  // <<< inline:src/lib/shared/counts.js
  // >>> inline:end
  ```
  `npm run build` e a suíte de testes rodam `--check` e **falham** se alguma cópia
  estiver velha. Ver `src/lib/shared/README.md`.
- **`src/lib/bg.js`** (`sendBg`/`requireOk`) e **`src/lib/useItemStatus.js`**: uma
  conversa com o service worker e um estado por item para os painéis, em vez de sete
  cópias de cada.

### Corrigido
- **Divergência real que estava em produção:** a cópia de `parseCount` dentro de
  `comments-scrape.js` tinha **5** palavras de unidade localizadas contra as **13**
  da lib testada, então uma contagem de reações como `"1,2 rb"` (id/nórdico/polonês)
  virava `null` na página enquanto os testes passavam. Também: `parseReactions` tinha
  um regex mais estreito, e o `catch` de `cleanAuthorUrl` devolvia `id: null` em vez
  de derivar o slug — perdendo a identidade do autor. As três cópias agora vêm da
  mesma fonte.
- **`MAX_PHOTOS`/`MAX_SCROLLS` tinham duas casas** (o content script e
  `HARVEST_CAPS`); agora só `src/lib/shared/fbPhotoIds.js`.
- **A Biblioteca (`fbw_saved`) tinha dez escritores e cinco formatos.** Cada um fazia
  seu próprio `get → mutate → set`, que é uma corrida de atualização perdida (painel
  + overlay da página, ou duas abas, e um sobrescreve o outro em silêncio). E os
  formatos divergiam: contagens pré-formatadas por um `fmtCount(null)` **sem guarda**,
  o Pinterest gravando a string `"—"` em views onde os outros gravavam `null`,
  `sourceUrl` presente em alguns e ausente em outros (sem ele o VideoCard cai num
  link morto `facebook.com/reel/<id>`), e o TikTok guardando como `thumb` uma URL de
  CDN assinada que expira.
  Agora: `src/lib/shared/savedEntry.js` monta o registro (contagens em **números
  crus**, `schema: 2`, permalink e URL de perfil **derivados** por plataforma, para
  ninguém esquecer), e o background é o único escritor, com as escritas
  serializadas numa fila (`FBW_SAVED_TOGGLE` / `_UPSERT` / `_REMOVE`).
  A formatação virou responsabilidade de renderização no `TranscriptsPanel`, que
  ainda aceita as strings dos registros antigos.
- **Um download que falhava não dizia por quê:** o `catch` de cada painel só pintava
  o ícone de vermelho e descartava a mensagem. Agora o motivo aparece no `title` do
  botão ("Falhou: …").
- **Uma falha ao baixar a MINIATURA pintava o botão de mídia ao lado**, porque as
  duas ações compartilhavam a mesma chave de estado. Cada ação tem a sua
  (`statusKey(id, "thumb")`).
- Paridade de contagens no TikTok: `share`/`save` eram gravados pelo overlay da
  página e ignorados pelos painéis, então o mesmo vídeo virava registros diferentes
  dependendo de onde você salvava.
- **Os marcadores do Pinterest e das Coleções do TikTok nunca acendiam** (não havia
  espelho de `fbw_saved` nesses painéis), então salvar parecia não fazer nada e o
  segundo toque removia o item em silêncio. Agora acendem, ficam vermelhos com o
  motivo em caso de falha e ficam desabilitados durante a escrita.

### Notas
- 19 arquivos de teste, 345 testes. Dois deles são guardas de contrato, não testes de
  unidade: `src/lib/inline.test.js` roda `gen-inline --check` (uma cópia velha
  quebra a suíte) e o bloco do livro-caixa em `sessionMath.test.js` exige que
  `persist()` e o resume cubram o mesmo conjunto de chaves.

---

## [0.68.0] — 2026-07-26

Nenhum arquivo de relatório é mais baixado ao fim de cada execução, os limites de
segurança do aquecimento deixam de zerar a cada navegação, e um download que falha
para de se mostrar como sucesso.

### Removido
- **O JSON de telemetria baixado ao fim de TODA execução acabou.** Não existe mais
  `Downloads/social-mate/sessoes/run-*.json`, nem a mensagem `FBW_WRITE_RUN_LOG`, nem
  o buffer `fbw_run_events` em `chrome.storage`, nem o fluxo de eventos estruturados
  (`emit()`, `runMeta()`, `runCounters()`, `flushEvents()`, `flushOrphanRun()`,
  `loadEventBuffer()`) — cerca de 300 linhas de `src/content.js` que só existiam para
  alimentar aquele arquivo. **Não reintroduza um download aqui.** A execução continua
  se reportando pelas três superfícies que o painel já lê: `fbw_session` (ao vivo),
  `fbw_history` (últimas 50 execuções) e `fbw_last_summary` (o card de resumo).
  A chave `fbw_run_events` deixada por versões anteriores é apagada uma vez no
  `onInstalled`.
- `fbSavePost()` de `src/content.js`: código morto (o aquecimento no Facebook é
  somente curtir; reels usam `fbSaveReel`) e o regex do menu era só em inglês,
  contradizendo os dicionários localizados usados em todo o resto.
- `requiresTab` em `src/lib/tools.jsx` (declarado, nunca lido) e a chave `commented`
  duplicada no literal de `persist()`.

### Corrigido
- **Os limites de segurança sobreviviam mal a uma navegação.** `persist()` gravava os
  contadores mas não o *livro-caixa* de segurança, e o resume o recriava zerado — ou
  seja, `MAX_LIKES_PER_HOUR`, `MAX_LIKES_PER_AUTHOR` e os limites por autor de
  comentário voltavam a zero em toda navegação. E toda execução no modo A começa com
  uma (`location.assign` até a hashtag), assim como o fim de resultados da busca do
  TikTok (`location.reload`). Agora `likeTimes`, `authorLikes`, `commentTimes`,
  `authorComments`, `commentedIds`, `capturedIds`, `consecLikes`, `consecFollows`,
  `consecComments`, `softFailStreak` e `lastPhrase` são persistidos e restaurados.
- **Downloads que falhavam apareciam como sucesso.** O `bg()` local de cada painel
  nunca lia `chrome.runtime.lastError` e nenhum chamador checava o `.ok` que o
  service worker realmente envia — o botão ficava verde tivesse o arquivo chegado ao
  disco ou não. Agora existe um único `src/lib/bg.js` (`sendBg`/`requireOk`) usado
  por todos os painéis, e os overlays injetados (Instagram, TikTok, Pinterest, que
  são import-free de propósito) checam a resposta e piscam o estado de erro.
- **Transcrição desistia cedo demais no feed do Facebook.** Quando a legenda falhava,
  o Whisper só era tentado se houvesse `mediaUrl` ou `candidates` — que é exatamente
  o que um job de feed não tem (os `candidates` são removidos de propósito: ids de
  vizinhos contaminam). Agora `durationHint`/`primedAt` também contam, e é o
  `resolveTracks` que decide.
- **A terceira varredura do coletor de comentários era código morto.** A fase 1 só
  sai quando `stable` chega a 4 e a fase 3 exigia `stable < 3` sem reiniciar o
  contador. Além disso, uma página sem painel de comentários rodava a coleta inteira
  (~7 min) sobre um DOM vazio e baixava `{count: 0}` — agora aborta na hora.
- O estado de erro dos botões injetados existia no CSS mas nunca era acionado
  (`progress("err")` nunca era enviado); uma coleta que falha agora fica vermelha em
  vez de girar para sempre.
- `EMPTY_SCROLL_LIMIT` era declarado como 14 e ignorado por um `> 10` fixo no
  `postsLoop`, enquanto o `videoLoop` usava a constante.

### Notas
- `src/content.js` saiu de 2997 para 2732 linhas.

---

## [0.67.0] — 2026-07-25

Tradução completa para pt-BR, Facebook ganha download em massa de fotos, e todos os
downloads passam a viver numa única pasta.

### Adicionado
- **Extensão 100% em português do Brasil.** Painel, ferramentas, botões injetados nas
  páginas e as mensagens do log de execução. O idioma do painel é independente do
  idioma da página: o dicionário `L` de `aria-label`s do Facebook/Instagram
  (`curtir`, `seguir`, `salvar`…) **não** foi traduzido — ele casa com o idioma do
  site, não com o nosso. Traduzi-lo quebraria o warmer.
- **Facebook: baixar todas as fotos de um perfil como ZIP** (aba `Fotos`). A grade é
  paginada por rolagem e cada foto sai em resolução cheia.
- **Pinterest: botões de baixar/salvar direto na página**, nos tiles e no closeup —
  paridade com Facebook, Instagram e TikTok, que já tinham.
- **Tooltips nos controles que viram só ícone** em painel estreito, inclusive na
  navegação de ferramentas.

### Alterado
- **Layout responsivo**: nada mais é cortado na largura mínima do painel. Abaixo de
  ~340px os botões colapsam para só ícone. Os rótulos em português são mais longos
  que os originais em inglês, que é parte de por que passou a cortar.
- **Todos os downloads agora vivem em `Downloads/social-mate/`**, organizados por
  plataforma e tipo (`facebook/fotos`, `instagram/videos`, `sessoes`…). Antes havia
  quatro pastas diferentes — uma delas com maiúscula trocada — e a maior parte da
  mídia caía solta na raiz do Downloads. Um único `src/lib/downloadPath.js` passa a
  ser dono de todo caminho, para não divergir de novo.
- **Fotos do Facebook: a URL cheia vem do GraphQL**, não de abrir cada foto. A mesma
  resposta que monta a grade traz `image.uri` (o recorte quadrado que o tile pinta) e
  `viewer_image.uri` (a foto inteira). Antes a extensão percorria o visualizador foto
  a foto: **57s → 9s**, e a aba do usuário não é mais navegada.

### Corrigido
- **Pinterest, Idea Pins**: a resolução cheia vinha vazia porque esses pins usam
  `images.originals` (plural) e não `images.orig` — 29% de uma pasta baixava em 736px
  sem avisar.
- **Pinterest, pastas com acento**: `ingl%C3%AAs` era enviado percent-encoded e a API
  devolvia 404. Toda pasta com acento era inutilizável.
- **Pinterest, teto de páginas**: "coletar de novo" não avançava — nenhum cursor era
  guardado, então a coleta refazia a página 1. Uma pasta de 6689 pins parava em 870.
- **O botão `Iniciar` podia ficar morto sem explicação.** Ele era desabilitado por um
  ping respondido por `transcription/inject.js`, enquanto quem executa o start é o
  `content.js` — a trava usava evidência que nunca disse nada sobre o motor que ela
  travava. O painel também engolia o `{ok:false, error}` que o próprio motor devolvia.
- **Links de autor quebrados na Biblioteca**: `author.url` absoluto recebia um domínio
  prefixado, gerando URL aninhada. Conserta também registros do TikTok já salvos.
- **`NAV_PLATFORMS` travava plataformas novas**: qualquer plataforma recém-registrada
  era silenciosamente inalcançável no painel.

### Notas
- Um hook MAIN-world no `XMLHttpRequest` passa a rodar em toda página do facebook.com
  (filtrado por `indexOf("viewer_image")` antes de qualquer parse). É a origem mais
  movimentada que a extensão toca — primeiro lugar a investigar se algo estranhar.
- Sem cobertura de execução real: os ramos `inject`/`reload` do `reviveTab` e os tetos
  de coleta de fotos. Ambos têm teste unitário; o Chrome se auto-cura antes do
  primeiro, e o perfil de teste é pequeno demais para o segundo.

## [0.66.0] — 2026-07-25

- **New platform: Pinterest.** Fourth platform in the switcher, with a single `Board` tool.
- **Active fetch, not passive capture.** Pinterest's `/resource/*` API is unsigned and cookie-authenticated, so `src/content/pin/pin-api.js` calls it directly and walks the cursor — a whole board is harvested without the user scrolling. This is the first platform in the extension that works this way.
- **`filter_section_pins: false`** is what makes bulk possible; Pinterest's own site sends `true`, which returns only un-sectioned pins (a 6689-pin board returns 6).
- **HLS→MP4.** ~80% of Pinterest videos expose only an HLS manifest. Guessing MP4 paths does not work; the variant filename is read from the master `.m3u8` and the directory swapped `/hls/` → `/expMp4/`.
- Full-resolution images come from `images.orig` — the common `/236x/` → `/originals/` rewrite 403s when the original's extension differs.
- No background or engine changes: `FBW_DL_MEDIA` already covered both media kinds; Pinterest has no Warm adapter.

### Fixed
- **Platform switcher unreachable for new platforms.** `NAV_PLATFORMS` in `src/lib/navState.js` maintains a hardcoded allowlist; as the sole code path that ever sets the active platform in the panel, any newly registered platform would have been silently unreachable — selecting Pinterest would collapse straight back to Home. A latent bug any future platform would have hit. Pinterest was added to the allowlist; note this is a second registration site (alongside `PLATFORMS`/`PLATFORM_ORDER` in `platforms.jsx`, `PLATFORM_HOST` in `tabs.js`, and `TOOLS` in `tools.jsx`).
- **Author links nested for absolute URLs.** `VideoCard` in `src/components/TranscriptsPanel.jsx` unconditionally prepended an origin to `author.url`, assuming relative paths; for absolute URLs this nested one URL inside another, breaking the link. Fixed for Pinterest; also repairs author links on already-saved **TikTok** records (which store absolute URLs), so existing Library transcripts now surface correct clickable author links — a silent repair to pre-existing data.

## [0.65.0] — 2026-07-25

Audit-driven cleanup pass: dead code removal, memory-leak fixes and hot-path
performance work. Every deletion below was verified unreachable by grep across
`src/`, `manifest.config.js` and `index.html` before removal — nothing was inferred
from naming.

### Removed — dead assets (−39.5 MB packaged)
- **4 unreferenced ORT wasm binaries + 1 loader** deleted from `public/assets/`
  (58 MB → 21 MB). Two independent proofs: the built workers only ever name
  `ort-wasm-simd-threaded.jsep.{mjs,wasm}`, and three of the deleted files
  (`ort-wasm.wasm`, `ort-wasm-simd.wasm`, `ort-wasm-threaded.wasm`) **don't exist in
  the installed onnxruntime-web 1.22 at all** — they're ORT ≤1.17 filenames.
  `numThreads=1` does not switch binaries, it only stops thread spawning.
  **Verified by running a real Whisper transcription afterwards** (1786-char
  transcript, `source:"whisper"`) — the risky deletion is proven, not assumed.

### Removed — dead code
- 4 orphaned components: `DownloadPanel.jsx`, `ui/Launcher.jsx`, `ui/badge.jsx`,
  `ui/collapsible.jsx`, plus the cluster only `DownloadPanel` produced
  (`FBW_PAGE_INFO` / `FBW_COLLECT_REEL_THUMBS` handlers, `fbPageInfo`,
  `collectReelThumbs`).
- 5 dead background message handlers (`FBW_GET_ACTIVE_VIDEO`, `FBW_CURRENT`,
  `FBW_DO_TRANSCRIBE`, `FBW_DO_DOWNLOAD`, `FBW_LIST_TRANSCRIPTS`,
  `FBW_DEBUG_REGISTRY`) and 2 notifications nothing listened to
  (`FBW_TRANSCRIBE_PROGRESS`, `FBW_DOWNLOAD_PROGRESS`), plus `CURRENT_KEY` /
  `currentTabId` and the unused `pickByDuration` import.
- `globalTools()`, `commentIdFromHref()` (superseded by `commentRefs()` in the
  content script), `requiresTab` (10 declarations, 0 reads), the dead
  `.bottom-dock`/`.dock-icon` CSS block.
- **`THEMES` trimmed to what's actually read.** The `NEUTRAL` bundle
  (`--sw-action`/`--sw-switch`/`--sw-wash`/`--radius`/`--primary`/`--ring`) and
  `--sw-from`/`--sw-to`/`--sw-glow` were never read off the object; only
  `--sw-grad` is, for the Home picker's platform tiles. Stale comment corrected.
- 3 unused dependencies: `@ffmpeg/util`, `@radix-ui/react-tabs`,
  `@radix-ui/react-collapsible`.

### Fixed — memory
- **Offscreen runtimes are released when idle (~300 MB).** Whisper (~180 MB
  resident), MiniLM and ffmpeg (heap grown to the largest video ever muxed) were
  loaded once and held for the whole browser session — nothing terminated the
  workers or closed the document. Now in-flight jobs are counted; 45 s after the last
  one the workers/ffmpeg are terminated, pending resolvers settled, blob URLs revoked,
  and the SW closes the document (WASM heaps only shrink by being discarded).
  **Verified live: the document auto-closed between 30–45 s after a transcription.**
- **Generation takeover added to `ig/bridge.js`, `tt/tt-relay.js` and `content.js`.**
  Their init guards live on the isolated world's `window`, and an extension
  reload/update creates a *fresh* world — so every reload left the previous
  generation's intervals, body-wide MutationObserver, scroll listeners and stores
  running for the page's lifetime, compounding per update. Newer generation announces,
  older tears itself down (the pattern `comments-scrape.js` already used).
- **`fbw_saved` is capped (300, oldest-first by `updatedAt`).** It was the only store
  that grew forever — 9 writers, none pruning, records carrying base64 thumbs.
  Enforced centrally in the background's storage listener rather than duplicating the
  logic across all 9 writers.
- Inner-map caps added where only the outer Map was capped (`comments` items 500,
  `stories` items 100, `lists` items 300 — and `ingestListVideo` now caps `lists`
  too, since it also creates entries); `sentCom` in `tt-capture.js` was missing from
  its sibling cap block; `xpvToVideoId` now capped (600) independently of the track
  registry it used to be pruned with.
- Muxed-video blob URLs are revoked on idle release instead of only after a fixed
  5 minutes.

### Fixed — performance
- **IG `JSON.parse` hook no longer deep-walks every parse.** It wraps *every*
  `JSON.parse` on instagram.com; the media walk ran unconditionally (a recursive
  generator over the whole object graph plus a Set of every visited node) while the
  reels walk already had a string sniff. Added the same sniff
  (`image_versions2`/`video_versions`/`carousel_media`) — an `indexOf` is ~1 µs where
  the walk is milliseconds — plus a 50k-node budget alongside the depth cap.
  **Verified: IG still captures (16 records after a reload).**
- **Deleted the dead per-frame `publishCurrent` pipeline in `ig/bridge.js`.** On every
  scroll frame it did `querySelectorAll("video")` + per-video rects, up to 12 ancestor
  attribute-substring queries, and — when the record was missing — a canvas
  `toDataURL` JPEG encode plus a document-wide `innerText` scan… all feeding
  `fbw_current`, which nothing reads.
- **`repositionOverlayRails` is two-phase.** It read a rect then wrote styles per rail,
  so each of 10–30 rails forced its own synchronous layout every scroll frame; now all
  reads happen first, then all writes — one layout per frame.
- **FB reels capture**: bails immediately off a reels grid (the 3 s poll previously ran
  `scanTiles` + a walk of *megabytes* of embedded FB JSON on any facebook.com tab), and
  the embedded-JSON parse is memoized per `<script>` node in a `WeakMap` (those blobs
  are static after load).
- **TikTok overlay**: one layout pass per tick instead of two (the centered video was
  resolved twice), the per-second whole-`fbw_saved` read replaced with a
  `storage.onChanged` mirror, `ssrRecord` memoized *including failures* (it re-parsed
  the multi-MB SSR blob every tick on the FYP feed), interval 1 s → 2 s.
- **Panel polls are version-gated and pause while hidden.** New `lib/poll.js`
  `startPolling` skips ticks when the panel isn't visible and fires immediately on
  becoming visible; the TikTok bridge stamps a `storeVersion` so an unchanged poll
  answers `{unchanged:true}` (~20 bytes) instead of structured-cloning up to 500
  records — or every comment of every tracked video — across processes every 2.5 s.
  **Verified live: the gate returns `unchanged`.**
- `webRequest` filter gained `types: ["media","xmlhttprequest","other"]` — it was
  firing for every image/avatar/sticker on Facebook, thousands of dispatches a minute
  that only ever failed the `.mp4` regex while keeping the MV3 worker awake.

## [0.64.1] — 2026-07-25

### Reverted — per-platform identity retint (0.64.0)
- **The panel keeps ONE identity on every platform again** (Smart blue in light,
  Brute red→yellow in dark), as established in 0.41.0 which deliberately dropped
  per-social-network retinting. 0.64.0 wired `PLATFORMS[p].theme` into `<html>`;
  that is removed and `Shell.jsx` now carries a comment saying not to do it.
- `PLATFORMS[p].theme` stays in `platforms.jsx` — it is still read inline for the
  small per-platform icon tiles on the Home picker, which have always been branded.
- Everything else from 0.64.0's line of work (per-platform *workspaces*, tab
  following, header switcher, flame glyph, `Sort` label, `min-w-0` overflow fix) is
  unaffected — this reverts only the color retint.

## [0.64.0] — 2026-07-25

### Added — per-platform identity retint (REVERTED in 0.64.1 — do not reintroduce)
- **The panel now takes the active platform's brand gradient.** `platforms.jsx` has
  always defined a per-platform `THEMES` map whose comment claimed it was "applied to
  `<html>` on switch", but nothing ever applied it (0.63.0 documented this as dead
  code). Now `applyPlatformIdentity()` wires it up, so the logo squircle, the
  `socialMate` wordmark, the active switcher glyph + glow, the segmented thumb, the
  Start button and the toggles all retint: Facebook blue→cyan, Instagram
  orange→pink→purple, TikTok cyan→red. Home restores the default.
- **Only the four identity vars are applied** (`--sw-from`, `--sw-to`, `--sw-grad`,
  `--sw-glow`) — deliberately *not* `PLATFORMS[p].theme` wholesale, because that
  object spreads a `NEUTRAL` bundle of **light-mode** tokens (`--primary: 240 6% 10%`,
  `--ring`, `--radius`, `--sw-wash`); inline-styling those on `<html>` would beat the
  `.dark` block and wreck dark mode.
- **Label contrast pinned.** Dark mode's `--primary-foreground` is *black*, tuned for
  the Brute red→yellow accent whose yellow end kills white text. A platform gradient
  needs white, so `--primary-foreground` is pinned to white while a platform identity
  is active and removed at Home. Re-runs on the light/dark toggle.

## [0.63.0] — 2026-07-25

### Added — per-platform workspaces that follow the active browser tab
- **The panel now mirrors the active tab's platform.** Previously the platform was
  detected **once on mount** (no `chrome.tabs` listeners existed), so moving from a
  TikTok tab to an Instagram tab left the panel on TikTok until you manually went
  back to Platforms and re-picked.
- **Each platform keeps its own workspace and resumes it.** Nav state moved from a
  flat `{tab, platform, toolId}` (`sw_nav2`, which *reset* `toolId` on every platform
  change) to `{tab, platform, perPlatform:{<platform>:{toolId}}}` under the new key
  **`sw_nav3`**. Pick Stories on Instagram and Comments on TikTok, bounce between
  tabs, and each platform comes back where you left it. The legacy `sw_nav2` value is
  migrated on first run (last platform + tool preserved), never mutated.
- **Reliability/perf guards** (all in `lib/navState.js` + `useFollowActiveTab`):
  - Listeners live in the **panel**, not the background SW — zero cost while the
    panel is closed, no storage round-trip, no extra MV3 wakeups.
  - **Own-window filter**: a side panel belongs to one window, so tab events from
    other windows are ignored. `windows.onFocusChanged` is deliberately *not* used
    (another window gaining focus isn't a change to our window's tab).
  - `onUpdated` pre-filtered to real navigations of the active tab, then a **150 ms
    debounce** → a page load's event burst costs one `tabs.query`.
  - **Monotonic ticket** drops out-of-order async resolutions from fast tab switching.
  - Every `withPlatform`/`withToolId`/`withTab` returns the **same object reference**
    when nothing changes, so repeat events cause **no re-render**.
  - **Non-platform tabs are sticky** — switching to gmail/localhost keeps your last
    workspace instead of blanking the panel.
  - **Library is never disturbed** by a tab switch; the workspace updates underneath.
  - A remembered tool that no longer exists falls back to the platform's first tool.
  - Exactly **one platform's tools stay mounted** (unchanged) — deliberately *not*
    mounting all three, which would triple the tools' 2.5 s polling intervals.
- 18 new unit tests (`lib/navState.test.js`); no content-script, bridge, background,
  or tool-data changes. Spec: `docs/superpowers/specs/2026-07-25-per-platform-workspaces-design.md`.

### Changed — UI
- **Platform switcher moved into the header**, right of the `socialMate` wordmark
  (was inside `ToolFrame`, only visible within a tool). It is now visible everywhere
  and doubles as the indicator of which platform the panel is following; clicking a
  glyph jumps straight into that platform's workspace.
- **Flame glyph added inside the identity squircle** in the header (it was an empty
  gradient tile), matching the extension icon.
- **`"Sort + Download"` → `"Sort"`** (download is implicit) and `Segmented` buttons
  gained `min-w-0`. Root cause of TikTok's clipped 5th tab: flex items default to
  `min-width:auto`, so buttons wouldn't shrink below their label and the existing
  `truncate` never engaged, overflowing the track.

### Note
- `platforms.jsx` defines a per-platform `THEMES` map whose comment claims it is
  applied to `<html>` on switch — **nothing applies it** (no `setProperty` anywhere),
  so the identity gradient comes from `index.css :root` on every platform. Left
  as-is deliberately (wiring it would restyle the whole panel); documented so it
  isn't mistaken for a regression introduced here.

## [0.62.0] — 2026-07-25

### Added — TikTok Stories + Playlists/Collections tools
- **Two new TikTok tools**, unblocked after finding a creator (@edu_limoncelli) that
  actually has them — the shapes are now verified populated:
  - **Stories** — passive tee of `/api/story/item_list` (each item is a full video
    struct: HD + captions + stats). Grouped by creator; per-item **Download HD**,
    **Transcribe** (caption-first), **Save**. Verified: edu had 2 active stories.
  - **Playlists** — passive tee of `/api/user/playlist` + `/api/user/collection_list`
    (bucket metadata: `{id/mixId, name, videoCount, cover}` — edu had 10 playlists)
    plus `/api/{mix,collection}/item_list` for the videos inside. Collapsible bucket
    list; open a playlist on TikTok to load its videos, then Download-HD-all / Save.
- Capture routing added to `tt-capture` (`STORY_RE`/`MIX_RE`/`LISTMETA_RE`); the
  bridge gains `stories` + `lists` stores and `FBW_TT_STORIES` / `FBW_TT_LISTS`
  (both cleared by `FBW_TT_CLEAR`). Story/playlist videos reuse the HD + caption-first
  paths from 0.61.0.

## [0.61.0] — 2026-07-25

### Added — HD-everywhere downloads
- **TikTok downloads now pick the highest-quality rendition.** `tt-capture` reads
  `video.bitrateInfo[]` and selects the gear with the largest resolution (tie-break
  bitrate) as `hd_url` — verified live: a 1080×1920 h265 gear above TikTok's default
  720 `playAddr`. Sort-tool download + on-page overlay download both use `hd_url`
  (falls back to `downloadAddr`/`playAddr`). Instagram already serves the largest
  `image_versions2.candidates[0]` / `video_versions[0]`, and Facebook uses the
  delivered progressive/DASH, so TikTok is where the upgrade lands.

### Added — caption-first transcription (skip Whisper when captions exist)
- **TikTok ships ASR caption tracks** (`video.subtitleInfos[]`, `Format:"webvtt"`,
  direct `Url`). Transcription now downloads and parses that webvtt into text +
  timestamped chunks **instead of running Whisper** — far faster/cheaper. Whisper
  stays the fallback when no caption URL is present (and if the caption fetch fails
  but media exists). New `parseWebVtt` in `background.js`; the transcript record is
  tagged `source:"caption"`. The existing Library SRT/txt export works unchanged
  (chunks mirror the Whisper shape). `FBW_TRANSCRIBE` gains `captionUrl`.

### Added — Instagram story-link stickers
- **Swipe-up / link-sticker destinations are now captured** (`liteStory` reads
  `story_link_stickers[].story_link.url`, defensively) and shown as a tappable
  **link** chip on each story card in the Stories tool — surfacing competitors'
  actual funnel/landing-page URLs.

### Deferred (need a populated account to verify shapes)
- **TikTok Stories** (`/api/story/item_list`) and **Collections/Playlists**
  (`/api/user/{collection_list,playlist}`) — endpoints verified firing, but the
  test creator (@zachking) had no active stories and no playlists, so the populated
  item shapes couldn't be nailed. Deferred until a creator that has them is available.

## [0.60.0] — 2026-07-24

### Added — Refresh + auto-follow current video (FB / IG / TikTok)
- **Passive-capture tools accumulated across videos/surfaces** — the panel could
  show a *previous* video's comments/posts after you'd moved on. Fixed two ways:
  - **Auto-follow the current video.** The TikTok bridge now tracks
    `lastCommentAweme` (the video whose comments last loaded) and returns a
    `current` id in `FBW_TT_LIST`/`FBW_TT_COMMENTS`; the Comments tool auto-selects
    it until you manually pick a video.
  - **Refresh button** on IG Sort, IG Stories, TikTok Sort, TikTok Comments, and FB
    Comments. New `FBW_TT_CLEAR` / `FBW_IG_CLEAR` bridge messages wipe the captured
    store and re-pull the current surface, so switching context drops stale items.
    (FB Reels already re-scans live DOM via "Collect all"; FB Comments refresh jumps
    to the newest/streaming scrape.)

### Added — TikTok on-page action overlay
- **A floating action stack on TikTok videos** (feed + detail), so you can act
  without opening the side panel — mirrors the FB/IG on-page buttons. Pinned to the
  window's right edge (clear of TikTok's own rail), **no backdrop-blur**. Buttons:
  **Save** to Library, **Download** MP4, **Transcribe** (Whisper), **Scrape
  comments** (opens the comment panel + auto-scrolls to bulk-load into the passive
  capture, incl. expanding replies), **Like** (clicks TikTok's native control).
  Resolves the current video from the captured record (`byId` keyed by the URL /
  most-centered-video's aweme id); media actions disable when no record is captured
  yet. Lives in `content/tt/tt-relay.js` (isolated world, import-free).

## [0.59.0] — 2026-07-24

### Added — TikTok Sort + Download + Comments (new platform tools)
- **TikTok now has scraping tools, not just warming.** Two new tools in the TikTok
  workspace: **Sort + Download** (mirror of IG Sort) and **Comments**.
- **Capture = passive fetch/XHR response tee, NOT a JSON.parse hook.** TikTok parses
  its API responses with `fetch().json()` (native — a JSON.parse monkey-patch caught
  0/167 calls live), so `content/tt/main-world.js` wraps `window.fetch` (+ XHR) at
  document_start and tees the response bodies of `/api/{post,recommend,challenge,
  search}/item_list` and `/api/comment/list`. Passive — reads what the page already
  fetched, so **no request signing** (msToken/X-Bogus/X-Gnarly) and no flagging risk.
  `content/tt/bridge.js` (isolated, import-free like ig/bridge) keeps a surface-scoped
  video map + a per-video comment store, answering `FBW_TT_LIST` / `FBW_TT_COMMENTS`.
- **Sort + Download**: 2-col 9:16 card grid, sort by **views / likes / comments /
  shares / saves / ER% / date** (TikTok exposes shares AND saves on the list — richer
  than IG), per-card download MP4 + thumbnail + save-to-Library + transcribe (reuses
  the Whisper pipeline via the direct `playAddr` MP4). Surfaces: profile, hashtag,
  search, For You.
- **Comments**: capture-on-open (opening a video loads its comments → teed). Pick a
  captured video, search text/author, sort by thread/likes, reply-nested rows, copy
  corpus, export JSON.
- **Download referer fix**: TikTok's video CDN 403s a hotlinked download (no Referer);
  `fetch`/`downloads` can't set Referer (forbidden header), so a lazy
  `chrome.declarativeNetRequest` session rule injects `Referer: tiktok.com` on the
  video-CDN hosts (new `declarativeNetRequest` permission). Also covers the offscreen
  audio fetch for TikTok transcription.
- New pure libs `lib/ttMedia.js` + `lib/ttComments.js` (31 unit tests).
- Spec: `docs/superpowers/specs/2026-07-24-tiktok-scrape-design.md`.

### Performance — backdrop-blur removed from every scroll/grid surface
- Following the 0.58.3 IG on-page fix, removed `backdrop-filter`/`backdrop-blur` from
  **all remaining rail-over-scrolling-media surfaces** where it caused the same
  repaint-per-frame jank: the side-panel card grids (**IgSort, IgStories, FbReels**
  stat rails + action buttons, **Library/Transcripts** buttons) and the **Facebook
  on-page** action buttons (`transcription/inject.js`, was `blur(9px) saturate(140%)`).
  Compensated with darker solid backgrounds; identity styling (blue border/glow) kept.
- Left intentionally: the options dropdown/tooltip and the transcript modal — static,
  one-shot overlays that don't sit over a scrolling grid.

## [0.58.3] — 2026-07-24

### Performance — Instagram overlay scroll jank
- **Removed `backdrop-filter` blur from all IG on-page overlay styles** (grid stat
  rails, tile action buttons, story-viewer buttons). Measured live: with 28 tiles
  annotated the DOM held 112 blur surfaces, each re-rastering the moving grid
  behind it every scrolled frame — avg frame 68.3ms (~15fps, p95 96ms) vs 8.3ms
  (120fps) with blur disabled and *identical* 8.3ms with overlays hidden, i.e.
  the blur was 100% of the overlay cost. Load-time extension cost (32ms), the
  MAIN-world `JSON.parse` hook (3.6ms), and the overlay render pass (0.05ms
  selector scan) were all measured negligible.
- Compensated visually with darker solid backgrounds: rail/buttons
  `rgba(0,0,0,.42)`+blur → `.62` solid (hover `.78`); story buttons `.55`+blur →
  `.68` solid (hover `.84`). Blue border, outer glow, and text-shadow unchanged.
  `OVL.blurPx` config key removed.
- Known remaining instance (out of scope tonight): Facebook's on-page buttons
  (`transcription/inject.js`, `blur(9px) saturate(140%)`) have the same defect.
- Spec + measurements: `docs/superpowers/specs/2026-07-24-ig-overlay-blur-perf-design.md`.

## [0.58.2] — 2026-07-20

### Performance — storage I/O during live scrape
- **Live scrape no longer re-serializes the whole comment archive every tick.**
  Streaming now writes a single-post key (`fbw_comments_live`); the finished
  scrape merges that post into the archive (`fbw_comments`, ≤8 posts) and clears
  the live key. So each ~1.4s flush writes ~one post (~200KB) instead of all 8
  (~800KB).
- **Panel updates from the `storage.onChanged` event's `newValue`** (no
  re-`get`), and archive vs live are separate state — during a scrape only the
  live key changes, so the archive is never re-read either. Backward compatible:
  the archive schema is unchanged, so previously-scraped posts still show (no
  migration). A stale live key (tab navigated away mid-scrape) is ignored after
  10 min; a failed scrape clears it.

## [0.58.1] — 2026-07-20

### Performance — comment scrape hot path
- **Incremental extraction.** `collect()` re-ran the heavy `extractComment`
  (5× `querySelectorAll` + `innerText` reflows per article) over EVERY loaded
  article on EVERY tick — O(N²) (~130k extractions for a 512-comment thread).
  Now each article node is read at most once during the growth loops (a
  `WeakSet` guard), with two full re-reads at the end to pick up late reactions
  / expanded "Ver mais" text — ~1.5k extractions total (≈99% fewer). Output is
  byte-identical.
- **Rail-scoped load-more scan.** `clickLoadMore` scanned every `[role="button"]`
  in the document (hundreds once comments load); now scoped to the comment rail
  (`[role="complementary"]`).
- One `querySelectorAll` per tick reused for both collect + count (was 2–3), and
  `nudgeRail` no longer copies a 512-element array to grab the last node.

## [0.58.0] — 2026-07-20

### Added — live streaming + virtualized comment list
- The side-panel **Comments** tool now fills in **live during the scrape** (was
  a single write at the end). The scraper streams the growing thread to storage
  on a **throttled, growth-gated flush** (~1.4s, only when the count changed —
  so the whole array isn't re-serialized every tick), tagging the record
  `scraping: true` until done. The tool follows the active scrape, shows a
  spinner + `N shown · M…`, and marks the streaming post with ⏳ in the picker.
- The comment list is **virtualized with `@tanstack/react-virtual`** (dynamic
  row measurement) — a 500–1000-comment thread renders only the ~15 visible
  rows, so scrolling and live updates stay smooth.
- Default sort is now **Thread order** (calm during live streaming — new
  comments append); **Reactions** still available to rank.

## [0.57.0] — 2026-07-20

### Changed — button look
- The **Scrape comments** button now lives **in the reel action rail, below
  Transcribe** (was a detached floating pill) — a third icon-square built by
  `transcription/inject.js`; the scraper (`comments-scrape.js`, same isolated
  world) is triggered via a `__fbwScrapeComments` window event and reports
  progress back to the button via `__fbwScrapeProgress`.
- **All on-page buttons are now blue-tinted, translucent, and blurred**
  (`rgba(46,96,200,.40)` + `blur(9px) saturate(140%)` + blue border), and every
  button gets an instant **hover tooltip** (`[data-tip]:hover::after`).

### Added — side-panel Comments tool
- New **Comments** tool in the Facebook workspace renders a scraped thread:
  search (text/author), sort by **reactions**, filter **All / Top-level / Replies**,
  reply-indented rows with author link + reactions + badges + time, **Copy text**,
  re-**export JSON**, and clear. A post selector switches between recent scrapes.
- The scraper now also **stores each scrape** in `chrome.storage.local`
  (`fbw_comments`, 8 most-recent posts) alongside the JSON download, so the tool
  updates live via `storage.onChanged`.

## [0.56.0] — 2026-07-20

### Added — Facebook comment scraper
- A floating **"Scrape comments"** button on FB reel/post permalinks harvests the
  whole comment thread (top-level **and** replies) to a JSON file, for mining
  hooks / objections / sentiment from the audience's own words. Per comment:
  text, **reactions** total, author (name + profile URL + id), relative time,
  top-fan badges, `is_reply` + `parent_id`, and permalink. Output:
  `~/Downloads/socialmate-comments/fb-<reelId>-<timestamp>.json`.
- New `src/content/fb/comments-scrape.js` (isolated) + `src/lib/fbComments.js`
  (unit-tested pure helpers) + a `FBW_DL_JSON` background handler (reuses the
  run-log `jsonDataUrl` → `chrome.downloads`). No new permissions.
- Verified live on a 571-comment reel: 443 comments captured (author name +
  comment_id on 443/443, clean bodies, reactions, badges).

### Notes — how FB comments load (learned live)
- Unlike the feed/reels grid (off-thread), **comment pagination parses on the
  main thread**. But in the immersive reel viewer comments **paginate via a
  "Ver mais comentários" button, not infinite scroll** — and the only scroll
  container there is the reel FEED (scrolling it navigates to the next reel).
  So the scraper is **button-driven** (clicks "load more" + expands
  "Ver N respostas" replies + "Ver mais" truncations), never scrolls the feed.
- **Replies are flat siblings, not nested articles**; they're identified by the
  permalink's `reply_comment_id` (own id) + `comment_id` (parent). The author
  link and the timestamp permalink both carry `comment_id`, so ids come from the
  reel-permalink link (clean numeric), authors from the profile link.
- v1 is DOM-only (no JSON.parse hook), FB-only, single open post, JSON export,
  total-reactions only — each deferred item is an additive follow-up.

## [0.55.0] — 2026-07-16

### Added — Facebook Reels Sort (mirrors the IG Sort tool)
- New **Reels Sort** tool in the Facebook workspace: on a profile's
  `?sk=reels_tab` grid, collect every reel and sort them in the side panel by
  **Views / Comments / Shares** (asc/desc), as a 2-col 9:16 card grid with a
  stat rail, per-card **Save to Library** + **Download thumbnail**, and
  **download all thumbnails**.
- New `src/content/fb/reels-capture.js` (isolated) reads the grid from the
  **DOM tiles** (reel id, thumbnail, localized view count) and enriches the
  first batch with comment/share counts from the initial embedded
  `<script type="application/json">` blocks. FB paginates the reels grid off
  the main thread, so — unlike Instagram — there is no `JSON.parse` capture;
  a **Collect all** button auto-scrolls the grid to load the full list.
- New `src/lib/fbReels.js` (unit-tested): `parseCount` for localized abbreviated
  counts (`"14 mil"` → 14000, `"1,5 mil"` → 1500, `"1.2M"` → 1200000), the
  view/comment/share sort comparators, and card/filename helpers.

### Notes / limits
- **Views is the universal metric** (present on every tile). Comments/shares
  are available only for the reels in the initial embedded payload; paginated
  reels show views only. **Likes/reactions are not exposed on the FB grid** (they
  live inside the reel viewer), so there is no likes sort or ER — this is a
  Facebook data limitation, not an omission.
- Video download / transcription of a reel stays on the existing on-page reel
  buttons (open the reel); the grid tool is thumbnail + save + sort.

## [0.54.1] — 2026-07-16

### Changed — feed resolution reworked (0.54.0 MAIN-world capture reverted)
- 0.54.0 tried the IG pattern (a MAIN-world `JSON.parse` hook) on Facebook. It
  doesn't work here: instrumented live, **58 `JSON.parse` calls during a feed
  scroll carried 0 video payloads** — FB paginates the feed OFF the main thread
  (Worker), so a page-thread hook never sees the media. Removed
  `src/content/fb/`.
- Kept the honest signal it surfaced: FB's initial embedded
  `<script type="application/json">` blocks carry each video's real id, its
  **accurate** `playable_duration_in_ms` (efg's `duration_s` lies —
  preview-cut values on full videos), and its caption. New `fbEmbeddedResolve`
  (isolated world, on demand) matches a clicked feed post to its video id by
  caption (unique) then accurate duration.
- Feed jobs resolve in order: permalink id → embedded-JSON caption/duration →
  prime-window wire attribution (`pickByWindow`, the always-available fallback
  for paginated posts). All three yield a confident id or bail; none can cross
  to a neighbour.

## [0.53.7] — 2026-07-16

### Fixed — duration matching was built on sand; replaced with wire attribution
- Registry dump (new `FBW_DEBUG_REGISTRY`) proved **efg `duration_s` is
  unreliable**: FB stamped ~29s (a preview-cut) on the 80s video's own tracks,
  so the "unique duration match" confidently returned the wrong neighbour —
  the crossing that survived 0.53.4–0.53.6.
- Feed resolution is now **prime-window attribution**: the tracks that hit the
  wire while the content script played THIS video are its tracks
  (`pickByWindow`, unit-tested). efg duration only breaks ties among the
  fresh set; with no fresh tracks it falls back to the strict duration match
  (own ambiguity guard). The confident PRE-prime duration lookup is gone —
  feed jobs always prime first.
- `primeVideo` now **seeks into an unbuffered stretch** when the video is
  already (partly) buffered — an MSE replay emits no fetches, which starved
  the window of evidence.

## [0.53.6] — 2026-07-15

### Fixed — 0.53.5's feed-detection had a hole FB's remounts walked through
- Live repro of the crossing AGAIN: between the first message build and the
  post-prime rebuild, FB remounted the clicked video — the held node went
  detached, so `duration` read NaN (no hint) and `closest('[role="feed"]')`
  returned null (classified as NOT feed) → the candidates fallback fired and a
  neighbour's id won, overwriting the neighbour's Library card with this
  post's metadata.
- Three layers now close it: `onFeed` derives from the **button** (overlay
  rails only exist on feed) and rides through both message builds; the live
  video is re-resolved geometrically after priming; and the background strips
  `candidates` from any message flagged `feedSurface` (defense in depth).

## [0.53.5] — 2026-07-15

### Fixed — fourth and last crossing path: the not-yet-loaded video
- Clicking Transcribe on a feed video whose metadata hadn't loaded yet
  (`duration` still NaN → no hint) fell back to the candidates message — and
  feed markup embeds NEIGHBOURING videos' ids, so the job inherited the
  neighbour's transcript under this post's metadata AND overwrote the
  neighbour's Library card (same record id). Feed posts now never send
  candidates; a job with no id, no direct URL, and no duration fails fast at
  the button (✗) instead of letting the background guess by recency.

### Added
- **Library history**: `fbw_transcripts` keeps the newest **20** records
  (rolling). Fixes the "cards keep replacing each other" feel and bounds
  storage (thumbs are 10-20KB each).

## [0.53.4] — 2026-07-15

### Fixed — the audio crossing had a THIRD path, found via the wire log
- 0.53.3 closed the embedded-JSON crossing but the same symptom re-appeared:
  the record's id (`1586262063063962`) turned out to be a **29s neighbour**,
  while the clicked video's true id (`1371677391606167`, 80s) was sitting in
  the registry. Cause: with no permalink and no duration match yet, the job
  fell back to `candidates[0]` — a junk 15-19-digit markup id that happened to
  BE a real captured video's id, and `resolveTracks` step 1 trusted it exactly.
- Feed jobs are now **duration-only end to end**: no junk fallback into
  `videoId`, candidates omitted whenever a duration hint rides the message, and
  a hinted `resolveTracks` call never falls through to the candidate scan.
- Same-duration ties (29.3s vs 29.9s spam clones, live on the test feed) break
  via `primedAt`: after priming, only tracks fetched during the prime window
  count; still ambiguous → explicit error instead of a guess.

## [0.53.3] — 2026-07-15

### Fixed — one post's metadata carried ANOTHER video's transcript
- Live repro: the "middle of the night" post transcribed the neighbouring
  "222" video's audio. Two crossing paths closed:
  - **Embedded-JSON lookup now gets confident ids only** (permalink or
    duration-matched). It used to be seeded with every 15-19-digit run from the
    post markup — story/actor/comment ids that sit as JSON ancestors of a
    *different* video's media object in the hashtag page's combined scripts,
    handing back the wrong progressive/audio URL.
  - **`pickByDuration` returns null when two DIFFERENT videos fall inside the
    ±2s window** — no transcript beats a wrong transcript; the caller primes
    the video and exact-id paths get another chance.
- **Thumbnails were pixelated** in the Library grid: capture bumped from
  90px/q0.45 to 180px/q0.6 (card renders ~250px wide).

## [0.53.2] — 2026-07-15

### Fixed — rails STILL flickered; busy spinner reset mid-job
- 0.53.1's post-unit anchor wasn't enough: FB's virtualized feed remounts the
  **whole post subtree**, not just the player — any rail parented anywhere
  inside the feed dies with it (flicker), taking its busy/ok state along
  (the observed click → spin → reset). Feed rails now live in a
  **fixed-position overlay on `<html>`** — outside FB's React root entirely —
  and are positioned over their media on each sync tick + rAF-repositioned on
  scroll. Rail identity is keyed by video duration / image src (things that
  survive remounts), so the button element is never re-created and a running
  job's spinner keeps spinning until its result arrives.
- Button handlers bind a live getter (the tracked record's current media node)
  with a geometric fallback (the video under the rail), so clicks work no
  matter how many times FB has swapped the node since decoration.
- Reel/watch surfaces keep the verified in-DOM rail (their players don't
  churn); the overlay engages only on feed surfaces.

## [0.53.1] — 2026-07-15

### Fixed — first live pass on the hashtag feed
- **Rails flickered once per second and clicks opened the reel theater.** Both
  had one root cause: the rail was anchored to the video's parent, which FB
  destroys + re-creates every second while a video plays (rail died with it),
  and which sits inside the tile's click target (FB's delegated handler treated
  the button click as a tile click). Feed rails now hang on the post unit
  (`[role="feed"]` direct child) — stable across player re-renders and outside
  the click target — offset to the media's corner.
- The rail can now outlive the <video> node it was built with, so button
  handlers re-resolve the live video from the post unit when the bound node is
  detached.
- Re-injection after an extension reload strips the previous context's zombie
  rails instead of stacking a second rail next to them.

## [0.53.0] — 2026-07-15

### Added — hashtag-feed research surface
- **Download/Transcribe rails now show on hashtag feeds** (`/hashtag/<tag>/`),
  including the photo-download rail on image posts — not just reel/watch/video
  pages. Scoped live on `/hashtag/auralytrend/`.
- **Duration-keyed track matching.** Hashtag/feed posts bury the real
  `video_id` in page JSON only — the post markup never names it, so the old
  permalink/candidate resolution came up empty (or worse, guessed a junk
  15-19-digit id). The DOM video's `duration` now pairs it to a captured efg
  `duration_s` (±2s): new `pickByDuration` in `lib/fbcdn.js` (unit-tested), a
  `FBW_MATCH_TRACKS` background query so the content script gets a
  deterministic record id *before* building the job (embedded progressive/audio
  lookup then works for cached videos too), and a duration step inside
  `resolveTracks`. The hint is only sent when there's no permalink id, so
  reel/watch jobs can never cross to a same-length neighbour. Recency alone was
  provably wrong here: FB prefetches future posts' tracks while an earlier
  video plays.
- Jobs built without a trusted id (`!idConfident`) now prime the video first
  and skip the eager Library card, so a guessed id never mints an orphan record.

### Fixed — FB anti-scrape noise poisoned post scraping
- `findPostUnit` climbed onto junk on feed surfaces: FB scatters dozens of
  aria-hidden "Facebook" watermark spans inside each post, and the old scramble
  guard `/(?:Facebook ){4}/` expected spaces where innerText emits newlines.
  Feed posts now anchor to the `[role="feed"]` direct-child boundary (clean:
  author + caption + action bar, one video), and the guard matches `\s*`.
- `grabCaption` picked FB's invisible decoy blocks (scrambled strings, fake
  domains) over the real caption; `grabAuthor` could hit the same decoys. Both
  now skip `[aria-hidden="true"]` subtrees and zero-size rects — verified: all
  decoys render 0×0, real captions are visible and aria-exposed.

## [0.52.0] — 2026-07-13

### Fixed — found by reading the first real run log
- **The run log recorded no events at all** (`"events": []`). `start()` navigates
  to the target surface, which destroys the content script; the resume path
  rebuilds state from storage, and `runId` was never persisted. `emit()` bails
  when there's no `runId`, so every event after the navigation — i.e. all of them
  — was dropped. `runId` and `itemSeq` now persist and restore, and the run
  re-attaches to its event buffer (keyed by `runId`) so events from before the
  navigation stay in the same record.
- **The session mood was being erased by the same navigation.** The log said
  `mood 0.90`, the file said `sessionIntensity: 1` — `sessionIntensity` and
  `browseOnly` weren't persisted either, so every run reset to neutral intensity
  after navigating and the 0.50 realism pass was effectively dead. Both now
  survive the resume.
- **The dwell cap was a constant, and it showed.** Over half that run's dwells
  (15 of 29) were *exactly* 30s: the reels rail is mostly long-form, so the
  fraction dwell exceeds the ceiling on most items and every one clamped to the
  same number. Fifteen identical 30.000s watches is a signature no human
  produces. The cap is now rolled per item (23–34s) and recorded in the log.
- `flushOrphanRun` compares `runId` before shipping a buffer, so the run that
  just started can't be mistaken for an orphan and deleted.

## [0.51.0] — 2026-07-13

### Added — run telemetry
- **Every run is now recorded as structured events** and written to disk on
  finish: `~/Downloads/socialmate-runs/run-<timestamp>-<outcome>.json`. One file
  holds the run config (personality, mood, caps, pacing), the final counters, the
  human log, and the full event stream: `item`, `dwell` (planned vs actual ms,
  video length, watch fraction, watchedFull), `react` (**want vs got** — so a
  picker miss is visible), `no_react`, `feint`, `comment`, `comment_skip` (with
  the gate that declined), `skip`, `idle`, `break`, `pause`/`resume`, `halt`.
- The in-flight run is mirrored to `chrome.storage.local`, so a tab closed
  mid-run isn't lost — the next run flushes it as an `abandoned` file.

### Fixed
- **Comments were silently failing.** `fbCommentReel` had four distinct failure
  exits that all returned a bare `false`, so the log only ever said "did not
  post" — you couldn't tell whether the composer never opened, the send button
  wasn't found, or it actually posted and we misread it. It now reports *which*
  step failed, and the run log records it.
- Comment submit falls back to **Enter** (how a person actually sends a reel
  comment) when the send button can't be matched — its accessible name is
  localised, so a fixed aria-label list was always going to be partial. Also
  raised the composer wait 3.5s → 6s (the rail loads the drawer lazily).
- Breaks now show the **live seconds counter** like dwell and idle, instead of a
  static `☕ break ~166s`.

## [0.50.0] — 2026-07-13

### Added — human realism pass
- **Per-session mood.** Each run rolls its own engagement intensity (0.60–1.35×)
  and ~1 in 6 runs is **browse-only** (0.15–0.25×) — a session that mostly just
  scrolls. Stops every session having the same like-rate. Logged at start
  (`mood 0.87` / `👀browse-only`).
- **Engagement ramp / taper curve.** Reaction & engage probabilities follow a
  half-sine over the session — low at the start, peak mid-run, taper toward the
  end (people warm up then wind down) — instead of a flat rate.
- **Idle gaps.** ~4.5% of the time between items, a `💤 idle` pause of 18–85s
  ("got distracted / phone rang"), shown as a live countdown. Skipped if the
  session would end during it.
- **Hover-and-bail feints.** When the dice say *don't* react, ~9% of the time it
  travels to the like control, hovers a beat, then drifts away without clicking
  (`· hovered, didn't react`) — a person who looked but didn't engage.
- **Curved cursor travel.** Hovers now move the synthetic cursor along an eased
  bezier arc (jitter + occasional overshoot-correct) from its last position,
  instead of teleporting straight to the target. Movement events go to
  `document` so the in-flight path can't trip intermediate hover handlers.

> Note: our synthetic events are still `isTrusted: false`. This pass hardens
> against *behavioral* heuristics (rate/regularity/precision), not the trust
> flag — the biggest real risks remain account-level (IP, fingerprint, age, rate).

## [0.49.0] — 2026-07-13

### Fixed
- **Reactions actually go through now (was only ever Liking).** The engine
  opened the picker but then ran the *slow* `humanClick` on the reaction chip —
  a 0.5–1.1s hover before the click — which let FB's picker close/deselect, so
  the click committed a plain Like (and the degrade-to-Like fallback hid it).
  `humanHover` now also fires `pointerenter`/`mouseenter` (highlights the chip),
  and reactions use a **fast** chip click (brief hover, immediate press) that
  keeps the picker alive. [VERIFIED live: Haha → "Alterar reação Haha" applied.]

### Added
- **Live dwell counter in the log.** The watch line now counts up in place
  (`👀 dwell (full) 3s / 7s`) while the reel/post plays — the panel polls the
  log every second, so a single entry animates — and flips to `✅ dwell 7s` when
  done, so you can see how long each item takes and how long is left.

## [0.48.0] — 2026-07-12

### Changed (performance / memory)
- Added the `unlimitedStorage` permission and shrank the stored thumbnail
  (90px / q0.45) — the thumb was ~78% of each transcript record, which could hit
  the 10 MB quota and silently drop new transcripts.
- `trackRegistry` (background fbcdn track capture) is now pruned to the 300
  most-recent entries; it grew unbounded for the whole warm session.
- `fbPickPost` gates on cheap checks first and only hashes the one in-view
  candidate, instead of enumerating + hashing every accumulated feed child.

## [0.47.0] — 2026-07-12

### Added
- **Comment on fully-watched reels (first version).** A new "💬 Comment on reels"
  card (FB · Reels) lets the warmer rarely post one of your phrases — but only on
  a reel it watched to the end, and heavily capped. The composer flow is
  [VERIFIED live]: click the reel's "Comentar" button → inline Lexical editor →
  type the phrase char-by-char (`execCommand('insertText')`, emoji included, e.g.
  "So true 💫") → click "Postar comentário" → success = the editor clears →
  collapse the composer and continue the reel flow.
  - **Editable phrase pool** (mirrors the ugc-factory headlines UX): seed set of
    mystic/astro one-liners with emoji, each row editable, a trash button, and an
    "Add" input (Enter or +) that appends a new line. Persists in `swOptions`.
    The whole list is the random pool (never repeats back-to-back).
  - **How-often** slider (2–30% of full watches; default 8%) + "only fully-watched"
    is on by design for this version.
  - **Safety**: ≤10 comments/hour (hard), ≤1 per creator/session, never
    back-to-back, warm-up skip, once-per-reel dedup, and a soft-block halt if a
    post doesn't clear the editor. Counter shows 💬 in the running view.

## [0.46.0] — 2026-07-12

### Added
- **Pick any of Facebook's 7 reactions, not just Like.** The warmer can now send
  Like · Love · Care · Haha · Wow · Sad · Angry, chosen as a weighted mix (Like
  dominant, the rest sprinkled in) from the ones you enable in a new "Reactions"
  chip row (FB, when Like is on). It hovers the like control to open FB's
  reaction picker and clicks the chip — [VERIFIED live] that a content-script
  (synthetic) hover+click actually applies the reaction on a reel
  (Like→"Alterar reação Uau"/"…Força"). Wired into both the reels loop and the
  hashtag-posts loop; a per-reaction breakdown shows in the running counters.
  If the picker ever misses, it degrades to a plain Like (never a false
  soft-block). Localized picker names (pt-br verified: Curtir/Amei/Força/Haha/
  Uau/Triste/Grr).

### Fixed
- **Per-item dwell capped at 30s.** The reels rail mixes long-form video (60s+),
  and watch-full sat through the whole thing — 60–100s on one item. Watch-full
  now only applies to genuinely short reels (≤40s) and every dwell (reels and
  posts) is hard-capped at 30s, so the warmer keeps moving.

## [0.45.0] — 2026-07-12

### Changed
- **Tabs now flow the accent gradient like liquid.** Both the Warmer/Library
  segmented control and the Library sub-tabs (Transcripts/Saved) use a single
  accent-gradient indicator that is JS-positioned over the active tab and
  transitions its `left`/`width` (`cubic-bezier(0.25,0.8,0.25,1)`, 300ms), so
  switching tabs slides the brand color smoothly left/right instead of snapping.
  The gradient is themed (Smart blue in light, Brute red→yellow in dark) with
  black/white text per the contrast rule. Modeled on the unFunnelizer website's
  `.nav-highlight`. Repositions on resize; no animation flash on mount.

### Fixed
- **Toggle switches no longer show a white edge.** The `border-2 border-transparent`
  seamed against the accent gradient and the thumb was `bg-background` (a dark
  blob in dark mode). Now the gradient fills the whole pill (no border), the
  thumb is a clean white circle (design-doc §10.7), and the stray UA focus
  outline is removed (accessible `focus-visible` ring kept).

## [0.44.0] — 2026-07-12

### Added
- **Transcripts store the source reel URL.** Each capture now records a clean
  permalink (`/reel/<id>` or `/watch/?v=<id>`) for the video, and the Library
  card's thumbnail links back to it (plus a small ↗ button) so you can reopen
  the reel to re-transcribe or re-download. Old records fall back to a URL
  reconstructed from the id.

## [0.43.0] — 2026-07-12

### Changed
- **Dark theme now uses the Brute red→yellow accent** (`#ff4d4d`→`#f9cb28`),
  matching the unFunnelizer model (light = Smart blue, dark = Brute). Wordmark,
  primary button, tab underline, and transcript links all follow the accent;
  text on the Brute gradient is black per the contrast rule. Tokenized the last
  hardcoded blues (TabNav divider, transcript export links, Start button text)
  so they theme correctly.

### Added
- **Transcript card appears instantly on click.** The content script now writes
  a "running" record (thumbnail + author + caption already in hand) the moment
  you hit Transcribe, so the reel shows up in the Library → Transcripts list
  immediately instead of only after the job resolves. Transcription prefers the
  embedded audio-only stream (deterministic id, so the eager card matches the
  final one) and no longer waits on video priming.

## [0.42.0] — 2026-07-12

### Added
- **Embedded progressive_url fallback — Download/Transcribe now work on cached
  videos.** FB embeds each delivered video's direct progressive MP4 URL
  (audio+video, single file) under `videoDeliveryLegacyFields` in
  `<script type="application/json">` blocks. The content script reads it on
  demand (`fbProgressiveUrlFor`) by walking that JSON and matching the target
  video's id via its nearest ancestor id, so a Download/Transcribe no longer
  depends on having seen the video's fbcdn tracks on the wire (the old failure
  mode when a reel was served from cache). Runs only on click/capture, and only
  JSON.parses the few scripts that mention both an id and a url — no per-frame
  cost. Verified live: a reel downloads as `fb-<id>.mp4` and transcribes with no
  fresh network capture.
  - **Download** uses the progressive URL (single file, no offscreen mux).
  - **Transcribe** prefers a captured audio-only DASH track; when none exists it
    uses the **audio-only representation `base_url`** from the same embedded JSON
    (small, ~13s) — never the full progressive video, which decoded too slowly
    and timed out. Verified: a reel that was never played transcribes in ~13s.

## [0.41.0] — 2026-07-12

### Changed
- **Unified azure design + light/dark themes.** Dropped per-social-network
  retinting — one brand (Smart azure → seaFoam) across the whole panel, matching
  the unFunnelizer design system. shadcn tokens remapped, so every component
  re-skins at once; primary actions are now the Smart-blue gradient. A header
  sun/moon toggle switches light/dark (defaults to the OS preference, persisted).
- **On-page buttons only on reel + video-post pages.** Removed the per-post
  Download/Transcribe rail from the home/profile **feed** — there you open the
  reel to grab it. Reel and video-permalink pages keep the rail; the reels-tab
  thumbnail button is unaffected.
- **Library opens on Transcripts** (was Saved) and the **History tab was
  removed** — Library is now Transcripts + Saved.

### Performance (code review pass)
- **Removed the per-second canvas readback.** The transcription content script
  was scraping + JPEG-encoding the in-view `<video>` (`grabThumb` → canvas
  `toDataURL`) every second and on every scroll frame to publish `fbw_current` —
  which no longer has any consumer since the panel's Current-video card was
  removed. Deleted the interval, its scroll/resize/visibility listeners, and the
  publish path. Metadata/thumbnail is now scraped only on demand (button click /
  auto-capture). Big CPU/GC saving on every FB tab with a video.
- **Blob URLs from transcript exports (.txt/.srt) are now revoked** after the
  download hands off, instead of leaking for the panel's lifetime.
- **No theme flash** — the OS light/dark preference is applied before first
  paint (in `main.jsx`), and the reel rail-cleanup now runs after the
  MutationObserver is disconnected to avoid extra decorate passes.

## [0.40.0] — 2026-07-12

### Changed
- **Two-tab shell — Warmer · Library.** The panel is now two top-level tabs.
  **Warmer** → pick a platform → that platform's workspace; a platform's tools
  show as a segmented sub-nav inside the workspace, which is where the Instagram
  **Sort + Download** and **Stories** tools now live (alongside Warm). **Library**
  → Saved / Transcripts / History. Opens on the active tab's platform.
- **Library is a 2-column grid** of big thumbnail cards — portrait preview,
  counts strip over the image, author, caption, inline transcript toggle, and
  copy/.txt/.srt export. Replaces the old cramped horizontal rows. The panel-side
  "Current video" card was removed (on-page buttons do capture now).
- **Reel action buttons moved to the right side** of the reel (they were over
  FB's mute control at top-left); feed videos keep the top-left rail.

### Fixed
- **Author no longer "unknown" on followed reels.** The name is read off the
  follow control, which reads "Seguindo/Following <name>" once you follow the
  page (not just "Seguir/Follow <name>"); a generic "View owner's profile" link
  now falls back to its visible text ("Laura Shift") instead of being skipped.
  (Existing transcripts keep their stored author; the fix applies to new ones.)
- **Feed Download/Transcribe reliability.** Buttons now *prime* the target video
  — centre it, play it, and wait until it is actually streaming — before sending
  the job, so a feed video FB had paused/unloaded gets its fbcdn tracks fetched
  (and captured) instead of resolving nothing. Failures show ✗ with a retry hint.

## [0.39.1] — 2026-07-12

### Fixed
- **Reel buttons no longer pause the video** — the click handler used to pause
  every other `<video>` and play the rail's bound node; on a reel (several video
  elements, FB swaps them) that paused the reel you were watching. Now it never
  pauses neighbours, only plays a paused target, and swallows the whole pointer
  sequence (pointerdown/mouseup too) so FB's tap-to-pause never fires.
- **Reel jobs target the active reel** — Download/Transcribe on a reel now
  resolve the currently-visible reel at click time instead of the (possibly
  stale/preloaded) node captured when the rail was built, so the transcript/
  download matches what's on screen. Reel pages now get exactly one rail.
- Longer per-video wait (2.2s) before the job so the media has a beat to
  (re)fetch its fbcdn tracks. (Known limit: a fully-cached video exposes no new
  fbcdn request to capture — let it stream once, then retry; the button shows ✗.)

### Added
- **Reel-thumbnail download restored** — the old profile-thumbnails feature is
  back as a single floating “Download reel thumbnails” button that appears only
  on a profile’s Reels tab (auto-scrolls the lazy grid, saves to
  Downloads/socialMate-thumbs/&lt;page&gt;/). Keeps the side panel clean
  (Warm + Library) — all download/transcribe actions are now on-page and
  contextual.

## [0.39.0] — 2026-07-12

### Added
- **On-page Download / Transcribe buttons** — a small action rail is injected
  directly onto each Facebook video (feed, reel page, video-post page): Download
  + Transcribe; standalone photo posts get Download. Buttons act on the SPECIFIC
  media they belong to (play-in-place → capture tracks → job), and flip to ✓/✗
  when the background reports the result. Built the IG-overlay way for memory
  safety: one injected `<style>`, one debounced MutationObserver disconnected
  while appending (never self-triggers), dataset dedup, size + near-viewport
  gating so decoration stays bounded on long feeds. No React-internals hooking.
- **Facebook photo download** — largest fbcdn/scontent image in a post →
  `FBW_DL_MEDIA` (background fetch → data URL → downloads).

### Fixed
- **Reel-surface metadata scrape** — `grabVideoId` now reads the `/reel/<id>` ·
  `/videos/<id>` · `/watch?v=` id straight off the URL (reel pages hang no
  permalink near the player, so the id was null and jobs relied entirely on the
  fbcdn-track fallback). `grabAuthor` reads the creator off the “Seguir/Follow
  <name>” button and skips the generic “Ver perfil do dono / View owner’s
  profile” link that was mislabelling the card. Reel metadata now anchors to the
  “Change Position” slider card instead of the generic ancestor climb (which the
  multi-`<video>` guard broke early on reel pages).

### Changed
- **Facebook side panel simplified** — Facebook is now a single-tool surface
  (Warm); the panel opens straight into the Warmer, and per-video
  Download/Transcribe live as on-page buttons with results in the global Library
  (Transcripts / Saved). The old profile-thumbnail “Download” tool was removed
  from the FB hub. Single-tool platforms skip the hub grid and back-navigates
  Home.

## [0.38.0] — 2026-07-11

### Removed
- **Deep relevance (Whisper-for-relevance) removed end-to-end** — the engine
  flag/state, the quick-transcript request path (`FBW_QUICK_TRANSCRIBE`), the
  offscreen `quickTranscribe` action + cache, and the post-side helpers
  (`fbVideoIdCandidates`, `whisperLangFor`, `WHISPER_LANG`). Full transcription
  (Transcripts tab / auto-capture) is untouched.

### Fixed
- **Pagination-aware empty-scroll counter** — hashtag/feed children only ever
  grow (~8/batch) and hydrate lazily near the viewport; a growing child count
  during an empty stretch now resets the empty-scroll counter (progress, not
  selector loss), so slow pagination can't accrue misses toward a false
  "selectors not found" halt.
- **Fresh-node re-queries in the posts loop** — `fbPostStats` and the
  already-reacted check re-query the like control from the post root instead
  of trusting the enumerated node; FB's windowed hydration swaps a post's
  inner nodes when it leaves/re-enters the viewport window.

## [0.37.1] — 2026-07-11

### Fixed
- **Start silently doing nothing after an extension reload** — reloading the
  extension orphans the content script in every open FB/IG/TT tab
  ("Receiving end does not exist"), and the panel swallowed the send failure.
  Two-sided fix: the background now re-injects all manifest content scripts
  into matching open tabs on `onInstalled` (new `scripting` permission; every
  content script already carries an init guard, so double-injection is a
  no-op), and the panel shows a "tab isn't responding — Reload tab" banner
  (with button) after 3 failed status polls, disabling Start meanwhile.

## [0.37.0] — 2026-07-11

### Fixed
- **Sponsored detection localized** — `fbIsSponsored` matched only the literal
  "Sponsored", so on non-English accounts the hashtag warmer would engage with
  ads. Now a case-insensitive set (en/pt-br/es/fr/it/de: "Patrocinado" …).

### Changed
- **Hashtag UI simplified to match Reels** — the AI card (niche-relevance
  slider, spam-guard switch, deep-relevance/Whisper toggle) is gone. Spam/scam
  guard stays ON via the engine default (no UI); the relevance gate is off (a
  hashtag feed is already on-niche); deep relevance dropped. English-only now
  shows only in Hashtag mode (the filter never ran in the reels loop).
- **Hashtag postKey stays author+caption hash** — hashtag-surface posts expose
  no permalink; the 15–19-digit ids in post HTML include per-render tracking
  tokens, so promoting them to the dedup key would break cross-session dedup.

## [0.36.0] — 2026-07-11

### Added
- **⚡ Quick mode** — panel switch (persisted in `swOptions`): 3–10s dwell per
  item and 1–2.5s action gaps, overriding watch-full/fraction dwell and the
  circadian pacing multiplier. Applies to the video loop (`reelDwell`) and the
  FB posts loop (`fbWatchPost`) on every platform. For fast test iterations —
  not for real warming sessions. Run-start log line gets an `⚡quick` marker;
  the flag survives navigation resume.

## [0.35.0] — 2026-07-11

### Added
- **Facebook Reels mode (C) restored** — panel shows Reels + Hashtag tabs for FB
  (Reels is the default). Simple flow: watch the reel to the end, advance via the
  next-card button, Like randomly by personality. Like-only (Save/Follow forced
  off for FB runs even though the engine adapter supports them).
- **Watch-full dwell** — `FB_VIDEO.watchFull`: dwell = the video's remaining
  runtime (+0.4–1.2s), for items ≤ 5 min; longer long-form items mixed into the
  reels rail fall back to the personality fraction dwell.

### Fixed
- **FB reels selectors localized** — the reels adapter was hardcoded to English
  aria-labels ("Like"/"Remove Like"/"Next Card"/"Save reel"/`/^follow/`) and dead
  on non-English accounts. Now uses the same localized exact-membership sets as
  the posts adapter (en/pt-br/es/fr/it), plus `FB_NEXT_CARD` ("Próximo cartão" …)
  and `descurtir`/`unlike` in the unlike set. Verified live on a pt-br account:
  active-card anchor (`Change Position` slider — unlocalized), advance soft-nav,
  menu → "Salvar reel".
- **Stale-card video reads** — `reelDwell` now reads the active container's
  `<video>` (FB keeps previous reel cards in the DOM above the viewport, so
  document-order queries hit the old card); generic video-loop Like now uses the
  synthetic pointer trail (`humanClick`) instead of a bare `.click()`.

## [0.34.0] — 2026-07-02

### Added
- **Time-based sessions** — Duration (min) is now the primary target (default 15,
  min 3); item count demoted to an optional "Max items" ceiling in Pacing.
- **Personality-driven breaks** — the engine idles between items on a randomized
  cadence per personality (Binge 12–20m/20–60s, Casual 5–9m/1–3m, Engaged
  8–14m/45–120s); panel shows an "on break" chip.
- **Watch-commitment** — dwell is a personality-driven fraction of each video's
  length (Binge 70–100%, Casual 15–50%, Engaged 40–80%), clamped to
  [reelDwellMin, 4×reelDwellMax]; falls back to the old dwell range when no
  duration is readable.
- **Session lifecycle + summary** — new `abandoned` outcome reconciled on panel
  mount from stale `fbw_session`; every end path writes `fbw_last_summary`;
  WarmTool shows a dismissible last-session recap card; history rows show
  outcome badge + runtime.
- `src/lib/sessionMath.js` — pure, vitest-covered session helpers.

### Changed
- **Renamed** the extension `socialWarmer` → **socialMate** (display name, wordmark,
  and the `socialMate-thumbs/` download folder). Internal storage keys unchanged.
- `FBW_START` settings: `durationMinutes` + `maxItems` replace `targetN` +
  `sessionCapMinutes`.

---

## [0.9.0 – 0.33.x] — between 2026-06-07 and 2026-07-02 · GAP, NOT A RELEASE ENTRY

> **This window was never logged.** Twenty-five versions shipped between `0.8.2` and
> `0.34.0` — a three-platform warmer picked up the whole research half of the product
> (capture, downloads, local transcription, Library) and the shell that holds it — and
> no per-version history survives to reconstruct. The list below is deliberately
> **undated and unattributed**: it is only what provably
> landed somewhere in here, read off artifacts still in the tree and off later entries
> that already treat these features as present. Nothing here was inferred from
> plausibility. Do not cite this section as a release record; for the current picture
> read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Landed in this window
- **The media pipeline.** The `chrome.webRequest` registry of fbcdn DASH tracks, the
  offscreen document, local Whisper transcription and the ffmpeg audio+video mux behind
  Download. Design spec dated 2026-06-08 (the day after `0.8.2`):
  `docs/superpowers/specs/2026-06-08-fb-video-transcription-download-design.md`. Every
  later entry that touches it (`0.38.0`, `0.41.0`–`0.44.0`, `0.48.0`) only fixes or
  trims something already built.
- **Instagram passive capture and its tools.** The MAIN-world `JSON.parse` hook plus the
  isolated bridge/overlay, with **Sort + Download** and **Stories / Highlights** on top.
  Specs `2026-06-30-swiss-knife-shell-ig-sort-design.md` and
  `2026-07-01-ig-stories-highlights-download-design.md`; `0.39.0` cites the IG overlay as
  the pattern to copy, and `0.40.0` only *moves* both tools into the new workspace.
- **The swiss-knife shell.** `App.jsx` went from one ~810-line monolith with a flat
  five-tab bottom nav (Warm · History · Transcripts · Saved · Download) to
  Home → platform hub → tool with per-tool panel components. The 2026-06-30 spec records
  that before-state as **v0.33.0**, i.e. at the very end of this window.
- **The Library** (Transcripts / Saved / History) and the profile **reel-thumbnail bulk
  download**. `0.34.0` renames the latter's download folder, `0.39.1` *restores* it and
  `0.41.0` *removes* the History tab — all three presuppose it.
- **MiniLM niche-relevance gating** of warm targets, including the Whisper-for-relevance
  path. Described as current in the 2026-06-30 spec, then dismantled in `0.37.0` /
  `0.38.0`.

### Also happened in this window
- **Facebook Reels mode (C) was dropped** at some point in here — `0.35.0` is titled
  "restored". When and why is not recorded.

---

## [0.8.2] — 2026-06-07

### Fixed
- Side panel no longer leaves a **white gap on the right** when the panel is wider than
  360px. `body` was locked to `width: 360px`, so the themed background wash (`--sw-wash`)
  only painted 360px and the rest of a resized panel showed bare white. Body now fills the
  panel (`width: 100%`, `min-width: 320px` — Chrome's side-panel floor) and content reflows
  to the available width.

---

## [0.8.1] — 2026-06-04

Mature multi-platform baseline (feature set as of this version; precise per-patch
boundaries for `0.6.x`–`0.8.x` not separately logged).

### Added
- **Detach to own window** — pop the bound platform tab into its own (unfocused) window so
  it keeps `visibilityState === "visible"` and Chrome won't throttle its timers; the run
  keeps scrolling while you work in other tabs.
- **Pacing controls** (collapsible) — action delay min/max, reel dwell min/max, and an
  optional session time cap (minutes, 0 = none).
- **Personality** select (Random / Binge / Casual / Engaged) driving Like/Follow
  probability and dwell.
- **English-only posts** filter for Facebook Feed/Keyword modes.
- Live counters (done / saved / liked / followed), timestamped log, ETA, and a status
  badge (idle / running / paused / halted) with an auto-halt banner on login wall /
  checkpoint / captcha / rate-limit / selector-loss.

### Changed
- Tab stays **locked to the bound tab by id** — switching browser tabs no longer drops the
  target; only a closed tab or a platform switch re-resolves it.

---

## [0.5.6] — 2026-06-04

### Changed
- **Standardized UI** — one white/black control surface for all three platforms. Only the
  brand identity changes per platform (logo gradient, wordmark color, glow, body wash);
  the rest of the chrome is neutral black/white.

---

## [0.5.5] — 2026-06-04

### Added
- **TikTok verified (logged in).** Favorite verified — count increments on click (TikTok
  keeps the "Adicionar aos favoritos" label and only bumps the count, so a click is treated
  as success). Follow verified via a synthetic content-script click (icon morphs `+` ↔ `✓`).
  Feed hooks `like-icon` / `favorite-icon` / `feed-follow`; detail view `browse-*`. TikTok
  selectors are language-independent (`data-e2e`).

---

## [0.5.4] — 2026-06-04

### Added
- **Instagram verified (logged in, pt-br).** Save verified live (`Salvar` → `Remover`,
  persists in `/saved`); Follow selector mapped (`Seguir` `div[role=button]`); Like / advance
  / resume made locale-aware.

### Fixed
- **Locale-dependent selectors.** Added a multi-locale `L` dictionary (en + pt + es/fr/it
  seeds) plus `nameOf` / `inSet` / `findByName` helpers in `content.js`; the IG adapter now
  matches via `L`. (FB adapters remain English-only — extend with `L` for non-EN FB
  accounts.)

---

## [0.5.2] — 2026-06-03

### Added
- Native **per-platform UI** — platform-specific theming applied via the `--sw-*` CSS-var
  bundle on `<html>` (later standardized in `0.5.6`).

---

## [0.5.1] — 2026-06-03

### Added
- **Multi-platform support** — Facebook, Instagram, and TikTok behind a **platform
  switcher** (`PlatformSwitcher.jsx`): three brand-logo buttons; the active logo fills the
  platform gradient and glows; disabled while a run is active.
- **Per-platform config** (`src/lib/platforms.jsx`) — brand SVG glyphs, supported `modes`
  (+ tab labels), `defaultMode`, `keywordPlaceholder`, and a `theme` CSS-var bundle.
- **Per-platform theming** — one swap retints logo / title / Start / badge / scrollbars /
  glow / body wash + shadcn `--primary` / `--ring`.

### Changed
- **Engine refactored to adapters** (`src/content.js`) — shared core (state / pacing /
  safety / counters / persistence / resume) + per-platform adapters. `platformForHost()`
  is the selector source of truth; one generic `videoLoop(adapter)` drives FB reels /
  IG reels+explore / TikTok For-You+search; FB keeps `postsLoop` for Feed/Keyword.
- Added safety patterns: consecutive like/follow caps + cooldown, resume-if-paused,
  end-of-results reload (TikTok search). Session key `fbw_session` gains a `platform`
  field; resume guards by host ↔ platform. Panel message names kept `FBW_*`.
- Manifest `host_permissions` + `content_scripts` extended to `*.facebook.com`,
  `*.instagram.com`, `*.tiktok.com` (one content script on all three).

---

## [0.1.0] — 2026-06-03

Initial **Facebook-only** build (MV3, CRXJS + React + Tailwind + shadcn-style components).

### Added
- Side-panel cockpit; vanilla content-script engine driving facebook.com via ARIA roles +
  accessible names (obfuscated FB classes never used).
- **Modes** — Reels (C), Feed (B), Keyword/#hashtag (A).
- **Actions** — Save (reels + posts), Like, Follow; English-only post filter.
- Human-started runs with randomized pacing (4–9s action, 6–15s reel dwell), per-run
  de-dup, N as a ceiling, and auto-halt on stop conditions.
- `background.js` opens the side panel on toolbar click. No backend, no auth — local only.
