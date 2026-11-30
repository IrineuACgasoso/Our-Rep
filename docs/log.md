# Log de sessões

Entradas curtas, mais recentes no topo. Formato: o que foi feito · arquivos · decisões · pendências.
Se passar de ~300 linhas, comprimir as entradas antigas num resumo.

## 2026-11-30 | TODO.md, links do Maps, viagens e restaurantes compactos

- Novo `TODO.md` (backlog de features/bugs/melhorias, já com os riscos abertos do log). `CLAUDE.md` aponta para ele.
- Links do Maps do celular (`share.google/…`, `maps.app.goo.gl/…`): nova função da Vercel
  `api/resolve-maps.js`, que segue os redirects só em hosts do Google e devolve `{lat,lng}` ou `{query}`.
  Novo `utils/maps.js` (lê `@lat,lng`, `!3d!4d`, `q=`, `geo:`). Os cadastros/edições gravam `lat`/`lng`.
  `PlacesMap`: salvos → link → função → Nominatim (com o nome real do lugar, se a função trouxer). O cache
  de coordenadas agora inclui o link (editar o link move o pino).
- Decisão: coordenadas só das URLs. Testado ao vivo: o HTML do Google traz a região do IP de quem pede
  (veio um ponto perto desta máquina, não o Marco Zero), então ler o HTML poria o pino errado.
- Compartilhar: "🏛️ Passeio de viagem" e "🏨 Hospedagem de viagem" na triagem, com 2º passo para escolher
  a viagem (ordem alfabética). Abre a viagem na categoria com o formulário preenchido (nome + link).
  `routeShare(section, target)` agora recebe um objeto (`{ tab }` / `{ travelKey, cat }`).
- Viagem: "← Voltar" sozinho à esquerda, "✏️ Editar" e "🗑️ Remover" à direita; "🗺️ Mapa da viagem" logo
  abaixo das abas. Os 4 painéis usam o `CollapsibleAdd` (fecha ao salvar e ao trocar de aba). Os seletores
  do mapa só aparecem com o mapa aberto. Pinos com emoji + cor: 🏨 azul, 🏛️ roxo, 🍽️ verde/laranja.
- Vínculo Restaurante ↔ Viagem só pela aba Restaurantes: chips de viagens no cadastro e no Editar, num
  `update()` multi-path na raiz. Excluir o restaurante apaga os vínculos. Removidos da Culinária "Ir para aba
  Restaurantes →", "vincular existente" e o ✕ dos vinculados. Removidos `TravelActions.jsx` (e o teste),
  `pendingTravelRestaurant`, `reopenTravelKey` e o banner.
- Viagens em ordem alfabética (`sortedCategories`, pt-BR, ignora acento e caixa).
- Restaurantes: lista de 1 coluna, uma linha por restaurante: nome na cor do status (verde/laranja, as
  mesmas do mapa, com o status em `sr-only`/title), tags e "Caio ★ 4,5 · Clarice ★ 5,0". Sem selo, emoji,
  foto nem observação na linha. "📝 Nota" = status/estrelas/observação; "✏️ Editar" = nome, link,
  categorias, viagens, foto. "Nova categoria" fica abaixo da barra em todas as barras (`categories.css`).
- Painéis de viagem, `TravelItemEditor` e `Dicas`: `friendlyDbError` e bloqueio de duplo clique ao salvar.
- Testes novos: `maps.test.js`, `api/resolveMaps.test.js`, `TravelSection.test.jsx`, `TravelMap.test.jsx`,
  casos em `catHelpers`, `PlacesMap`, `ShareTriage`, `AppContext`. `RestaurantSection.test.jsx` foi reescrito
  para o novo fluxo (os testes do vínculo pendente saíram junto com a feature).
- Validado: `npm test` 254/254, `npm run lint` 0 erros (os mesmos 2 warnings), `npm run build` ok.
- Não validado: a função na Vercel com um `share.google` real (não tenho um link real; o redirect de
  `share.google` para um ID falso foi conferido com curl, e o resolvedor ao vivo com URLs do Google Maps).
  O visual (linha do restaurante, topo da viagem, pinos com emoji) num celular de verdade.

## 2026-11-28 | Receber links pelo "Compartilhar" do celular

- `manifest.json`: `share_target` com GET em `/` (`share_title`/`share_text`/`share_url`). Novo
  `utils/share.js`: acha a URL também dentro de `text` (o Google Maps manda "Nome
link"), aceita só
  `http(s)` absoluta, guarda no `sessionStorage` (sobrevive ao login por redirect) e limpa a query.
- `AppContext`: `sharedItem`, `openShare`, `dismissShare`, `routeShare`, `shareRequest`, `consumeShareRequest`.
  `ShareTriage` (modal após o login): Presente do Caio/Clarice, Restaurante, Receita ou Descartar.
  A seção escolhida abre o formulário preenchido, sem salvar sozinha. Os links são substituídos (em
  Receitas, acrescentados sem duplicar) e os nomes só entram se o campo estiver vazio. Receitas fecha
  o detalhe aberto para o formulário receber o link.
- iPhone: o Safari/iOS não implementa `share_target` (WebKit bug 194593, aberto desde 2019). Alternativa:
  botão "📋 Colar link" no header (`PasteLinkButton`, Clipboard API), que abre a mesma triagem.
- Testes novos: `share.test.js`, `ShareTriage.test.jsx` (inclui o botão de colar), `RecipeSection.test.jsx`
  e casos em `AppContext`, `GiftSection`, `RestaurantSection`, `RecipeForm`.
- Validado: `npm test` 201/201, `npm run lint` 0 erros (os mesmos 2 warnings), `npm run build` ok.
- Não validado: o fluxo num Android real (o PWA precisa ser reinstalado, ou o Chrome atualizar o
  WebAPK, para o app aparecer na lista do Compartilhar) e o balão "Colar" do iOS. O jsdom não tem
  `<dialog>.showModal` (stub no teste).
- Limitações: só links/texto (imagens exigiriam POST + Service Worker). Compartilhar offline não abre
  o app (o SW não acha `/?share_*` no cache). Viagens não é destino da triagem.

## 2026-11-28 | Formulários recolhíveis, grades em 2 colunas e visual do mapa

- Novo `components/CollapsibleAdd.jsx`: botão "＋ Adicionar ..." que mostra/esconde o formulário. Usado em
  Presentes e Restaurantes. Colar imagem em Presentes e o vínculo pendente com viagem abrem o formulário.
  Salvar com sucesso fecha o formulário. Erro mantém aberto com o rascunho.
- Presentes: a barra de categorias ocupa a linha toda e "Nova categoria" fica embaixo (CSS só em `.gift-cats`;
  em Restaurantes não mudou).
- Restaurantes: 2 cards por linha também no celular (antes era 1 abaixo de 600 px). Ações viraram uma linha no
  rodapé do card (só ícones no celular). Editando, o card ocupa a linha inteira. O estado vazio agora ocupa
  a grade toda (antes ficava em meia coluna). Cadastro com rótulos, nome e link lado a lado, status
  "Queremos ir / Já fomos" como seletor segmentado e as notas num bloco próprio.
- Mapa (`PlacesMap`, vale também para o mapa da viagem): tiles escurecidos via CSS `filter` (mesmo OSM),
  pino em gota com a cor do status (verde = já fomos, âmbar = queremos ir, azul = lugar de viagem), legenda
  com contagem, progresso "Localizando x/y" e "N sem localização". Default `tagsData` estável
  (`NO_TAGS`): o `{}` literal com o novo estado da legenda causava loop de render.
- Receitas: 2 por linha no celular (≤ 480 px). Em telas largas a grade continua automática.
- Testes novos: `CollapsibleAdd`, `GiftSection`, `RestaurantSection`, `PlacesMap` (Leaflet com stub).
- Validado: `npm test` 162/162, `npm run lint` 0 erros (os mesmos 2 warnings), `npm run build` ok.
- Não validado: o visual num navegador/celular de verdade (o app exige login Google; o jsdom não faz layout).
  Conferir: 2 colunas em telas bem estreitas (~320 px), o filtro escuro dos tiles e a legenda sobre o mapa.
- Proposta, ainda não implementada: receber links pelo "Compartilhar" do celular (Web Share Target no
  `manifest.json` + tela de triagem). Funciona no Android com o PWA instalado; no iPhone só via app Atalhos.

## 2026-11-28 | Limpeza do roteiro pendente

- Apagados: `restaurants/RestaurantMap.jsx` e `travels/panels/AtracoesPanel.jsx` (código morto, sem
  imports) e `ourep.zip` (snapshot antigo). Nenhum CSS ou dependência ficou órfão.
- Banco: os donos confirmam (sem verificação minha, não tenho acesso ao Console) que as regras do Console
  batem com `database.rules.json` e que não há destinos com chaves de categoria legadas. O fallback de
  leitura em `catHelpers.js` foi mantido. Os TODOs em `database.md`/`security.md` foram atualizados.
- Validado: `npm test` 139/139, `npm run lint` 0 erros (os mesmos 2 warnings), `npm run build` ok.
- Roteiro de pendências encerrado. Os riscos restantes estão listados na entrada de 2026-11-26 (sem `.validate`,
  imagens inline, Nominatim, links sem `https://`, `ImageDropzone`, `npm audit`, sem CI).

## 2026-11-28 | Correção dos 3 bugs conhecidos

- `hooks/navstack.js`: contador `pendingProgrammaticBacks` faz o listener ignorar o `popstate` gerado
  pelo próprio `popView` → fechar a receita não fecha mais a viagem aberta embaixo.
- `recipes/RecipeForm.jsx`: `loadedKey` (ref) carrega o rascunho só quando a edição começa/troca de
  receita (ou quando os dados chegam atrasados). Mudanças no banco não apagam mais a edição.
- `gifts/fetchOG.js`: `og:image` resolvida com `new URL(image, url)` (cobre `//cdn`, `/img`, `img/x`),
  aceitando só http(s).
- Testes: os 3 `it.fails` → `it`, mais testes de borda (popstate assíncrono, dados atrasados, troca/
  reabertura de edição, imagem relativa e `javascript:`). Confirmado que os novos falham no código antigo.
- Validado: `npm test` 139/139, `npm run lint` 0 erros (os mesmos 2 warnings), `npm run build` ok.
- Não validado: o botão voltar num Android real (só jsdom com `history.back` simulado).
- Pendências do roteiro: decidir sobre o código morto e o `ourep.zip`; confirmar as regras do Console e
  os dados legados de viagem.

## 2026-11-26 | Documentação + infraestrutura de testes

- Escaneamento completo do projeto. Criados `docs/` e a suíte Vitest (129 testes + 3 `it.fails` de bugs
  conhecidos). `CLAUDE.md` reescrito (enxuto, com protocolo de trabalho). Nenhum código de produção alterado.
- Arquivos: `CLAUDE.md`, `README.md`, `docs/*`, `tests/**`, `vitest.config.js`, `package.json`
  (scripts `test`/`test:watch`; devDeps `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`).
- Decisões: Vitest com config separada; bugs reais documentados com `it.fails` (ver `docs/testing.md`).
- Validado: `npm test` verde, `npm run lint` com 0 erros (2 warnings pré-existentes), `npm run build` ok.

**Bugs encontrados (cobertos por `it.fails`, não corrigidos):**
1. `hooks/navstack.js`: `popView()` chama `history.back()`, e o `popstate` resultante dá `pop()` na
   *próxima* view e chama o `onClose` dela. Repro: abrir uma viagem → aba Receitas → abrir receita →
   "← Voltar" faz o detalhe da viagem fechar também. Teste: `tests/unit/hooks/navstack.test.js`.
2. `sections/recipes/RecipeForm.jsx`: o efeito de carregar a edição depende de `recipesData`. Qualquer
   mudança em qualquer receita (ex.: a outra pessoa salva algo) apaga o rascunho em edição.
   Teste: `tests/components/RecipeForm.test.jsx`.
3. `sections/gifts/fetchOG.js`: `og:image` protocol-relative (`//cdn...`) vira `https://site//cdn...`.
   Teste: `tests/unit/sections/fetchOG.test.js`.

**Riscos / dívida técnica (não corrigidos):**
- Código morto: `restaurants/RestaurantMap.jsx` (substituído por `PlacesMap`) e `travels/panels/AtracoesPanel.jsx`
  (gravaria em `cats/atracoes`, que não é exibido).
- Painéis de viagem e `linkRestaurantToActiveTravel` gravam na chave canônica (`cats/culinaria`...), mas a
  leitura resolve chaves legadas por label. Num destino com chave legada, o 1º item novo cria
  `cats/<canônica>` sem `label`, e `getCatItems` passa a ignorar os itens legados. TODO: confirmar se há dados legados.
- E-mails permitidos duplicados em 3 lugares (`ALLOWED`, regras, `personFromEmail`).
- Regras sem `.validate` (formato/tamanho livres); `database.rules.json` pode divergir do Console.
- Imagens base64 inline + listeners no nó inteiro (`restaurants`, `travels`, `recipes`): cada mudança
  rebaixa todas as imagens. O custo cresce com o volume de dados.
- `PlacesMap`: espera de 300 ms entre buscas no Nominatim (a política de uso pede ≤ 1 req/s);
  `coordsCache` nunca invalida (editar link/nome não move o marcador até recarregar).
- Links de restaurante/itens sem `https://` (ex.: `maps.app.goo.gl/x`) são resolvidos por
  `safeExternalUrl` relativos à origem do app → abrem uma URL quebrada do próprio app. Link inseguro
  vira `window.open('')` (aba em branco).
- `ImageDropzone`: falha do `compressImage` (ex.: formato que o navegador não decodifica) vira promise
  rejeitada sem tratamento e sem feedback ao usuário.
- Tratamento de erro inconsistente: vários pontos usam "Erro ao salvar." em vez de `friendlyDbError`.
- Lint: 2 warnings `exhaustive-deps` em `GiftCollection.jsx` (memos recalculados a cada render).
- `npm audit`: 13 vulnerabilidades pré-existentes (Firebase 10 → `undici`; Vite ≤ 6.4.3, afetando o dev server).
- `ourep.zip` commitado na raiz (snapshot antigo do código, sem `.env`): lixo no repo.
- Sem CI. Sem testes para mapas, `ImageDropzone`, `<dialog>`, formulários de restaurante/viagem, SW e Rules.

**Pendências / próximos passos:** corrigir os 3 bugs (trocar `it.fails` → `it`); decidir sobre o código
morto e o `ourep.zip`; confirmar as regras do Console e os dados legados de viagem.

## Antes de 2026-11-26 | Resumo do histórico (git)

- App começou como HTML/CSS/JS puro (presentes → restaurantes com mapa/tags → viagens → receitas),
  com integração do botão voltar do Android e ajustes para iPhone/PWA.
- `28c97ce`: reescrita em React 19 + Vite. `e5689c2`: corrigida race condition de COOP no login.
- `d2e62ea`/`d0774f0`: melhorias em restaurantes e viagens, mapa reutilizável (`PlacesMap`).
- `77b83e8`: categorias de presentes por pessoa (`giftCats`, `GiftCategoryPicker`, update atômico).
