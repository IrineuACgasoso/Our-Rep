# Organização do projeto

Omitidos: `node_modules/`, `dist/` (gerados). ⭐ = ponto de entrada.

```
.
├── index.html                  ⭐ shell do Vite (só <div id="root">, fontes e manifest)
├── vite.config.js              build: plugin React, header COOP, chunk separado do Firebase
├── vitest.config.js            testes: jsdom, setup, env fictícias (separado do build)
├── eslint.config.js            ESLint 9 flat config (recommended + react-hooks)
├── package.json                scripts (dev/build/preview/lint/test) e dependências
├── .env.example                template das VITE_FIREBASE_* (o .env real não é commitado)
├── vercel.json                 deploy: rewrite /__/auth/* → authDomain do Firebase + header COOP
├── database.rules.json         regras do Realtime DB (ponto de partida; o Console é a fonte real)
├── README.md                   setup e deploy para humanos
├── CLAUDE.md                   instruções de sessão para IA
├── TODO.md                     backlog: features, bugs e melhorias pendentes (concluiu? apaga e registra no log)
├── api/
│   └── resolve-maps.js         função serverless (Vercel): segue link curto do Google Maps → lat/lng (ou nome)
├── docs/                       documentação (ver CLAUDE.md para quando consultar cada uma)
├── public/                     copiado como está para dist/
│   ├── manifest.json           metadata do PWA + share_target (receber links no Android)
│   ├── sw.js                   Service Worker: network-first, cache só same-origin, teto de 80 entradas
│   └── favicon*, apple-touch-icon.png, web-app-manifest-*.png   ícones
├── src/
│   ├── main.jsx                ⭐ monta <App/>, importa CSS (ordem importa!) e registra o SW
│   ├── App.jsx                 telas Login / Verificar e-mail / shell com nav das 4 seções
│   ├── *.css                   estilos globais por seção (base, gifts, restaurants, travels, recipes, categories)
│   ├── firebase/firebase.js    init do Firebase via env; exporta db, auth, provider, ALLOWED
│   ├── context/
│   │   ├── AppContext.jsx      estado global: auth, listeners do DB, seção ativa, link compartilhado (routeShare/shareRequest); TRAVEL_CATS
│   │   └── ToastContext.jsx    useToast() → toast único com timeout de 2,5 s
│   ├── components/             UI reutilizável entre seções
│   │   ├── CategoryBar.jsx     barra de categorias com scroll e "Todos" (restaurantes e presentes)
│   │   ├── CollapsibleAdd.jsx  botão "＋ Adicionar ..." que mostra/esconde o formulário (fica montado)
│   │   ├── NewCategoryControl.jsx  botão + campo de nova categoria, com validação
│   │   ├── ShareTriage.jsx     <dialog> "Onde salvar este link?" (+ 2º passo: viagem, para passeio/hospedagem)
│   │   ├── PasteLinkButton.jsx botão "📋 Colar link" do header (alternativa do iPhone)
│   │   ├── ImageDropzone.jsx   imagem por clique/drag/paste, comprime para base64
│   │   ├── SafeImage.jsx       <img> com placeholder quando falha
│   │   ├── StarSelector.jsx    StarSelector (0–5, passo 0,5), StarsDisplay, DualStarsDisplay
│   │   ├── ChipInput.jsx       input + chips removíveis (ingredientes, links)
│   │   └── PlacesMap.jsx       mapa Leaflet genérico; posição: lat/lng salvos → link → /api/resolve-maps → Nominatim; pinos com cor+emoji por tipo; lazy()
│   ├── hooks/
│   │   ├── navstack.js         pilha de views internas ↔ botão voltar do Android (history API)
│   │   ├── useCategoryFilter.js  filtro por categorias (único/múltiplo, descarta ids inválidos)
│   │   └── useRovingArrowKeys.js  navegação ←/→/Home/End entre botões
│   ├── utils/
│   │   ├── utils.js            domain, compressImage, clipboard, formatStars, safeExternalUrl, personFromEmail, friendlyDbError
│   │   ├── categories.js       ordenação pt-BR, normalização e validação de nome de categoria
│   │   ├── share.js            lê/normaliza link compartilhado (query do share_target, texto colado, sessionStorage)
│   │   ├── maps.js             coordenadas de links do Maps, link curto, coordsForSave (puro; usado também pela api/)
│   │   └── escapeHtml.js       só para HTML cru fora do React (popups do Leaflet)
│   └── sections/               uma pasta por aba; regras de negócio ficam aqui (sem camada de serviço)
│       ├── gifts/
│       │   ├── GiftSection.jsx      abas Caio/Clarice, formulário de adicionar, paste global de imagem
│       │   ├── GiftCollection.jsx   categorias + grade de uma pessoa; abre o picker
│       │   ├── GiftCard.jsx         card com edição inline e exclusão
│       │   ├── GiftCategoryPicker.jsx  <dialog> para escolher os presentes de uma categoria
│       │   ├── giftCategoryOps.js   criar categoria; diff + update multi-path atômico
│       │   └── fetchOG.js           título/imagem OpenGraph via proxy allorigins
│       ├── restaurants/
│       │   ├── RestaurantSection.jsx  busca, filtro de categoria, mapa, lista compacta
│       │   ├── AddRestaurantForm.jsx  cadastro + viagens vinculadas (update atômico)
│       │   ├── RestaurantCard.jsx     linha compacta (cor = status); Nota (status/estrelas) e Editar (dados, categorias, viagens)
│       │   ├── TravelLinkPicker.jsx   chips das viagens para vincular o restaurante
│       │   └── TagFilters.jsx         CategoryBar de seleção única + criação em restTags
│       ├── recipes/
│       │   ├── RecipeSection.jsx   lista/busca ⇄ detalhe (navstack)
│       │   ├── RecipeForm.jsx      criar/editar (chips de ingredientes e links)
│       │   └── RecipeDetail.jsx    detalhe, editar, excluir
│       └── travels/
│           ├── TravelSection.jsx   lista ⇄ detalhe (navstack); abre a viagem de um link compartilhado
│           ├── DestinationsList.jsx  destinos + adicionar
│           ├── TravelDetail.jsx    hero, abas de categoria, painel de adicionar, itens, mapa
│           ├── DestEditor.jsx      editar nome/capa do destino
│           ├── TravelItemCard.jsx  card por tipo de item (food/lodging/tour/restaurant/genérico)
│           ├── TravelItemEditor.jsx  edição inline do item
│           ├── TravelMap.jsx       mapa da viagem (hospedagem/passeios/restaurantes vinculados)
│           ├── catHelpers.js       resolve chave de categoria no DB (canônica ou legada) + vínculos restaurante↔viagem
│           └── panels/             um painel "adicionar" por categoria (Culinaria, Passeios, Hospedagem, Dicas) + useTravelShare
└── tests/                      Vitest + jsdom + Testing Library (ver docs/testing.md)
    ├── setup.js                cleanup do Testing Library
    ├── unit/                   funções puras e hooks (utils, hooks, sections/*, api/)
    └── components/             componentes/contexto renderizados com Firebase mockado
```

## Onde mexer para...

| Tarefa | Onde |
|---|---|
| Nova aba/seção | `src/sections/<nova>/`, registrar em `SECTIONS` + painel em `src/App.jsx`, listener em `AppContext.jsx`, CSS em `src/<nova>.css` importado em `main.jsx` |
| Novo nó/listener do banco | `AppContext.jsx` (estado + `onValue`), documentar em `docs/database.md`, revisar `database.rules.json` |
| Nova categoria de viagem | `TRAVEL_CATS` em `AppContext.jsx` + painel em `sections/travels/panels/` + `PANELS`/`ADD_LABELS` em `TravelDetail.jsx` |
| Novo tipo de item de viagem | painel (escrita), `TravelItemCard.jsx` (exibição), `TravelItemEditor.jsx` (`effectiveType`/edição) |
| Regras de categoria (nome, ordenação) | `src/utils/categories.js` |
| Mudar e-mails permitidos | `ALLOWED` em `firebase/firebase.js` **e** `database.rules.json`/Console **e** `personFromEmail` em `utils.js` |
| Upload/compressão de imagem | `components/ImageDropzone.jsx`, `compressImage` em `utils/utils.js` |
| Links externos / XSS | `safeExternalUrl` (links), `escapeHtml` (HTML do Leaflet) |
| Mapa / geocoding | `components/PlacesMap.jsx`, `utils/maps.js`, `api/resolve-maps.js` |
| Vínculo restaurante ↔ viagem | `restaurants/TravelLinkPicker.jsx`, `restaurantLinkUpdates` em `travels/catHelpers.js` |
| Backlog / ideias | `TODO.md` |
| Receber links compartilhados | `public/manifest.json` (`share_target`), `utils/share.js`, `ShareTriage.jsx`, efeito com `shareRequest` na seção (viagens: `useTravelShare`) |
| Botão voltar do Android | `hooks/navstack.js` (`pushView`/`popView`) |
| Cache offline / PWA | `public/sw.js` (incrementar `CACHE`), `public/manifest.json` |
| Headers / deploy | `vercel.json` (prod), `vite.config.js` (dev/preview) |
| Variáveis de ambiente | `.env.example` + `firebase/firebase.js` + Vercel |
| Testes | `tests/unit/` (puro/hooks) ou `tests/components/` (React), espelhando `src/` |
