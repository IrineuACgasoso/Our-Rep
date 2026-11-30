# CLAUDE.md

PWA privado de um casal (Caio e Clarice) para organizar **presentes, restaurantes, viagens e receitas**.
Login Google restrito a e-mails fixos. Interface e textos em pt-BR.

**Stack:** React 19 + Vite 6 (JS/JSX, sem TypeScript) · Firebase 10 (Auth Google + Realtime Database,
sem backend próprio) · Leaflet + OpenStreetMap · deploy estático na Vercel · Vitest + jsdom.

## Comandos

```bash
npm install            # dependências
npm run dev            # dev server em http://localhost:5173 (precisa de .env, ver .env.example)
npm test               # suíte completa (Vitest, uma vez); exige Node ≥ 22.22.2 / ≥ 24.15
npm run test:watch     # testes em watch
npm run lint           # ESLint (não há formatter nem typecheck configurados)
npm run build          # build de produção → dist/
npm run preview        # serve o build local
```

## Arquitetura em 1 minuto

- `src/context/AppContext.jsx` é o **único** lugar que lê o banco (`onValue`) e guarda auth/sessão.
  As seções leem via `useApp()` e **escrevem direto** no Firebase (`push`/`update`/`remove`).
- `src/sections/<aba>/` contém a UI e as regras de negócio de cada aba. `src/components/` tem a UI
  compartilhada, `src/utils/` as funções puras e `src/hooks/` os hooks e o `navstack`.
- As 4 seções ficam **sempre montadas**. Efeitos globais (paste, listeners) devem checar `activeSection`.
- Imagens são comprimidas (`compressImage`) e salvas inline como data URL no RTDB.

## Convenções

- Componentes em PascalCase `.jsx`; módulos de lógica em camelCase `.js`. Default export para
  componentes, named export para funções/hooks.
- Imports relativos: `src/sections/<secao>/` sobe 2 níveis (`../../firebase/firebase`);
  `src/sections/travels/panels/` sobe 3. `context/`, `components/`, `hooks/`, `utils/` ficam em `src/`.
- CSS global por seção (`src/<secao>.css`, importado em `main.jsx`). Reaproveite as classes existentes
  (`field-inp`, `add-btn`, `rest-action-btn`, `editor-*`, `empty-state`...). `leaflet.css` vem antes dos CSS do app.
- Erros: `try/catch` + `showToast(...)`; para erros do Firebase use `friendlyDbError(err, fallback)`.
- Comentários e mensagens de UI em português. Comentários explicam o **porquê**.
- Categorias: UI via `CategoryBar` + `NewCategoryControl`; nome validado em `utils/categories.js`
  (≤30, único ignorando acento/caixa, ordenação pt-BR). Restaurantes: `restTags` global, filtro único.
  Presentes: `giftCats/{mine|hers}`, uma categoria por presente, filtro múltiplo, salvamento atômico.
- Itens de viagem: leia, edite e remova pelo caminho resolvido (`getCatItems`/`itemDbPath` em `catHelpers.js`),
  nunca montando `cats/<key>` na mão.

## Regras críticas

- **Nunca** use `dangerouslySetInnerHTML`. HTML cru só nos popups do Leaflet, sempre com `escapeHtml`.
- **Todo** link externo passa por `safeExternalUrl` e abre com `noopener,noreferrer`.
- **Nunca** commite `.env`. Variáveis `VITE_*` são públicas: nada secreto nelas.
- A autorização real está nas **Database Rules** (Console). `ALLOWED` no client é só UX. Mudar e-mails
  exige alterar `ALLOWED`, as regras e `personFromEmail`.
- Mudou o formato de um nó do banco? Mantenha compatibilidade com os dados existentes (ex.: `link` → `links`
  em receitas) e atualize `docs/database.md`.
- Mudou a estratégia de cache em `public/sw.js`? Incremente `CACHE`. Nunca cacheie `/__/auth/*` nem terceiros.
- Testes nunca tocam Firebase ou rede reais (mocks, ver `docs/testing.md`).
- Não commite: deixe o commit para o usuário e sugira a mensagem.

## Princípios

Código simples, legível, seguro e escalável, no padrão que já existe no projeto. Sem dependências ou
abstrações novas sem justificativa. Valide entradas, trate erros e considere OWASP em auth, input e upload.
Nunca invente: verifique no código e, na dúvida, marque `TODO: confirmar`. Docs curtos.

## Protocolo de trabalho (toda feature/correção)

1. **Entender:** ler este arquivo, `docs/organization.md` e as últimas entradas de `docs/log.md`. Consultar
   os demais docs conforme a necessidade. Se algo for ambíguo e caro de refazer, perguntar.
2. **Planejar:** em mudanças não triviais, apresentar um plano curto antes de codar.
3. **Implementar** seguindo as convenções acima.
4. **Testar:** criar/atualizar testes em `tests/` (caminho feliz, bordas, erros). Rodar `npm test`
   (suíte completa), `npm run lint` e `npm run build`.
5. **Corrigir** a causa raiz e rodar tudo de novo. Nunca remover, pular, enfraquecer ou adaptar teste
   só para ficar verde. `it.fails` só para bug conhecido registrado no log.
6. **Só entregar com tudo verde.** Se algo não puder ser validado, dizer explicitamente o quê e por quê.
7. **Documentar:** entrada curta em `docs/log.md`; atualizar `docs/organization.md` se a estrutura mudou
   e os outros docs afetados. Item do `TODO.md` concluído sai de lá; pendência nova entra lá.
8. **Encerrar:** resumo curto + sugestão de mensagem de commit (o usuário commita). Se estiver tudo
   verde e documentado, pedir `/clear` (seguro, já que o contexto está no log). Se não, dizer
   claramente que não é seguro limpar e por quê.

## Documentação

Sempre carregados:
@docs/organization.md
@docs/log.md

Consultar quando necessário:
- `TODO.md` (raiz): backlog de features, bugs e melhorias. Consultar antes de propor trabalho novo.
- `docs/architecture.md`: fluxo de dados, auth, navegação e build (mudanças estruturais).
- `docs/database.md`: paths e formatos do Realtime DB (qualquer leitura/escrita nova).
- `docs/testing.md`: como escrever testes, mocks do Firebase e limitações do jsdom.
- `docs/security.md`: auth, Rules, XSS, terceiros (mexeu em auth, input, links, upload).
- `docs/environment.md`: setup, variáveis de ambiente e deploy na Vercel.
- `docs/decisions.md`: por que as coisas são como são (antes de propor mudar uma delas).
