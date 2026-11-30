# Arquitetura

SPA React 19. O client fala direto com o Firebase (Auth + Realtime DB); a segurança real fica nas
Database Rules. Hospedagem estática na Vercel, com uma única função serverless (`api/resolve-maps.js`)
que segue links curtos do Google Maps (o navegador não consegue, por CORS).

```mermaid
flowchart LR
  subgraph Browser
    main[main.jsx] --> App[App.jsx]
    App --> Toast[ToastProvider] --> AppCtx[AppProvider]
    AppCtx --> Shell[AppShell: Login / Verificar e-mail / 4 seções]
    Shell --> Sections[sections/*]
    Sections -- "leitura: useApp()" --> AppCtx
    Sections -- "escrita: push/update/remove" --> RTDB
    SW[public/sw.js] -. cache same-origin .- Browser
  end
  AppCtx -- onAuthStateChanged --> Auth[Firebase Auth / Google]
  AppCtx -- "onValue (8 listeners)" --> RTDB[(Realtime DB)]
  Sections -- fetchOG --> AllOrigins[api.allorigins.win]
  Sections -- geocoding --> Nominatim[nominatim.openstreetmap.org]
  Sections -- "link curto do Maps" --> Fn[/api/resolve-maps (Vercel)/] -- redirects --> Google[share.google / maps.app.goo.gl]
  Sections -- tiles --> OSM[tile.openstreetmap.org]
```

## Fluxo de dados

- **Leitura:** só em `AppContext`. Um `onValue` por nó (`gifts/{mine,hers}`, `giftCats/{mine,hers}`,
  `restaurants`, `restTags`, `travels`, `recipes`) atualiza o estado global; as seções leem via `useApp()`.
  Listeners só são assinados com usuário permitido **e** e-mail verificado.
- **Escrita:** direto nos componentes/módulos da seção (`push`/`update`/`remove`). Não há camada
  de serviço; o listener devolve a mudança e a UI re-renderiza. Não há estado otimista.
- **Erros:** `try/catch` + `showToast(...)`; `friendlyDbError` traduz `PERMISSION_DENIED`.
  Erro de listener vira `status` (`error` | `permission-denied`) na barra de status.

## Autenticação

1. `onAuthStateChanged` → e-mail fora de `ALLOWED` ⇒ `signOut` + `accessDenied`.
2. E-mail permitido mas não verificado ⇒ envia verificação (1x/sessão) e mostra `VerifyEmailScreen`.
3. `signIn`: popup no desktop; redirect em iOS / PWA standalone / navegadores embutidos; popup
   bloqueado ⇒ cai para redirect. O header `COOP: same-origin-allow-popups` (vite.config + vercel.json)
   é necessário para o popup.

## Navegação

- Seções: `activeSection` no `AppContext`. **As 4 seções ficam sempre montadas** (só a ativa recebe
  `.active`), para preservar rascunhos ao trocar de aba. Efeitos globais (ex.: listener de `paste`)
  devem checar `activeSection`.
- Telas internas (detalhe de receita/viagem): estado local + `navstack.js` (history API) para o
  botão voltar do Android. Fechar pelo botão do app chama `popView`, que faz `history.back()` e
  ignora o `popstate` resultante (senão a view de baixo também fecharia).
- Links compartilhados: o Android abre `/?share_*=…` (`share_target` no manifest) e o botão
  "📋 Colar link" (header) lê a área de transferência. `takeLaunchShare` guarda o link no
  `sessionStorage` e limpa a query. Depois do login, `ShareTriage` pergunta o destino; `routeShare`
  troca de aba e cria `shareRequest`, que a seção alvo usa para preencher o formulário e consome.
  Os campos de link são substituídos; nomes só são preenchidos se estiverem vazios.
  Passeio/Hospedagem têm um 2º passo (escolher a viagem): `routeShare('travels', { travelKey, cat })`;
  `TravelSection` abre a viagem, `TravelDetail` troca a categoria e abre o formulário, e o painel
  (`useTravelShare`) preenche e consome.
- Restaurantes ↔ Viagens: o vínculo é um item `type: 'restaurant'` na Culinária da viagem, criado e
  apagado **só** no cadastro/edição do restaurante (chips de viagens), num `update()` multi-path na raiz
  junto com o restaurante (`restaurantLinkUpdates` em `catHelpers.js`). Excluir o restaurante apaga os
  vínculos. A Culinária da viagem só exibe os vinculados.

## Localização no mapa

Ao salvar um item com link do Maps, `coordsForSave` (`utils/maps.js`) grava `lat`/`lng`: lidos do
próprio link (`@lat,lng`, `!3d…!4d…`, `q=`…) ou, se for link curto (share.google, maps.app.goo.gl),
via `/api/resolve-maps`. No mapa (`PlacesMap`), a ordem é: `lat`/`lng` salvos → coordenadas no link →
função (itens antigos) → Nominatim com o nome do lugar. No `npm run dev` a função não existe (cai no
Nominatim); para testá-la localmente use `vercel dev`.

## Imagens

Comprimidas no client (`compressImage`: JPEG, largura ≤ 600 px, qualidade 0,75) e salvas **inline
como data URL** no próprio nó do RTDB. Alternativa: URL externa (og:image ou URL colada).

## Build e performance

- `manualChunks`: Firebase em chunk próprio (cache entre deploys).
- Leaflet (~150 KB) carregado via `lazy()` só quando o mapa é aberto.
- `leaflet.css` é importado em `main.jsx` **antes** dos CSS do app (senão o popup fica ilegível).
