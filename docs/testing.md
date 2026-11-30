# Testes

**Stack:** Vitest 5 + jsdom + @testing-library/react. Config em `vitest.config.js` (separada do build).
**Node:** ≥ 22.22.2 ou ≥ 24.15 (exigência do jsdom 31). Testado com Node 24.15.

```bash
npm test                         # suíte completa, uma vez (use antes de entregar)
npm run test:watch               # modo watch
npx vitest run tests/unit/utils  # filtrar por caminho
npx vitest run -t "safeExternalUrl"  # filtrar por nome
```

## Estrutura (espelha `src/`)

```
tests/
  setup.js              cleanup do Testing Library após cada teste
  unit/                 funções puras e hooks
    utils/              utils, categories, escapeHtml
    hooks/              navstack, useCategoryFilter
    sections/           giftCategoryOps, fetchOG, catHelpers
    api/                resolve-maps (função da Vercel, com fetch injetado)
  components/           componentes/contexto renderizados (AppContext, NewCategoryControl, RecipeForm,
                        CollapsibleAdd, GiftSection, RestaurantSection, PlacesMap, ShareTriage,
                        TravelSection, TravelMap)
```

Nome: `<Modulo>.test.js` (ou `.jsx` se usar JSX). Descrições em português.

## Regras

- **Nunca** acessar Firebase/rede reais. Todo teste que importa algo que toca o Firebase mocka:
  ```js
  vi.mock('../../src/firebase/firebase', () => ({ db: {} }));          // evita initializeApp
  vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn() }));
  // no beforeEach:
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));      // permite asserir o path
  ```
  O caminho do `vi.mock` é relativo ao arquivo de teste.
- `fetch` externo (allorigins, Nominatim, `/api/resolve-maps`): `vi.stubGlobal('fetch', vi.fn()...)` +
  `vi.unstubAllGlobals()`. Em `utils/maps.js` e `api/resolve-maps.js` o `fetch` também é parâmetro.
- Mockar `useApp` mantendo `TRAVEL_CATS` real: `vi.mock(path, async (importOriginal) => ({ ...(await
  importOriginal()), useApp: vi.fn() }))` (ver `RestaurantSection.test.jsx`).
- Componentes que usam `useApp()`: ou renderizar o `AppProvider` real com `firebase/auth` e
  `firebase/database` mockados (ver `AppContext.test.jsx`), ou mockar `useApp` (ver `RecipeForm.test.jsx`).
  Componentes que usam `useToast()` precisam do `<ToastProvider>` real.
- Tempo: `vi.spyOn(Date, 'now').mockReturnValue(...)` para `addedAt`/`createdAt` determinísticos.
- Limitações do jsdom: sem canvas/decodificação de imagem (simular `Image` e `<canvas>`, ver
  `compressImage`), sem `scrollIntoView`, sem `<dialog>.showModal` (stub no prototype, ver `ShareTriage.test.jsx`);
  `history.back()` é simulado. `sessionStorage` e a URL persistem entre testes do mesmo arquivo:
  limpe no `afterEach` (ver `share.test.js`).
- `navstack.js` tem estado de módulo: use `vi.resetModules()` + `import()` dinâmico por teste.

## Bugs conhecidos: `it.fails`

Um teste que prova um bug real e ainda não corrigido usa `it.fails(...)`. A asserção continua a
correta, e o Vitest exige que ela **falhe**. Quando o bug for corrigido, o teste fica vermelho,
e aí troque `it.fails` por `it`. Cada caso referencia a entrada em `docs/log.md`. Nunca use
`it.fails`/`skip` para esconder uma regressão nova.

## Fora da cobertura atual

`ImageDropzone`, `GiftCategoryPicker` (`<dialog>`), `DestEditor`/`TravelItemEditor` e o Service Worker
não têm testes automatizados. A função `/api/resolve-maps` é testada com respostas falsas; o redirect
real de um `share.google` não foi verificado (sem link real). `PlacesMap` é testado com o Leaflet substituído por um stub (`vi.mock('leaflet')`):
cobre legenda/contagem e o HTML do pino, não a renderização real do mapa. Layout/CSS (grades, colunas)
não é verificável no jsdom. As Database Rules não são testadas
(exigiria o Firebase Emulator).
