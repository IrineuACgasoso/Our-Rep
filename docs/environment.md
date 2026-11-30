# Ambiente

## Requisitos

- Node: build/dev funcionam com 18+ (Vite 6). **Testes exigem Node ≥ 22.22.2 ou ≥ 24.15** (jsdom 31).
  Validado localmente com Node 24.15 / npm 11.12.
- Um projeto Firebase com Auth (provedor Google) e Realtime Database.

## Setup local

```bash
npm install
cp .env.example .env     # preencher com Firebase Console → Configurações do projeto → Seus apps
npm run dev              # http://localhost:5173
```

## Variáveis de ambiente (`.env`, todas públicas no bundle)

| Variável | Uso |
|---|---|
| `VITE_FIREBASE_API_KEY` | config do Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | domínio do Auth (deve bater com o rewrite do `vercel.json`) |
| `VITE_FIREBASE_DATABASE_URL` | URL do Realtime Database |
| `VITE_FIREBASE_PROJECT_ID` | config do Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | config do Firebase (Storage não é usado pelo código) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | config do Firebase |
| `VITE_FIREBASE_APP_ID` | config do Firebase |

Nos testes, valores fictícios vêm do `vitest.config.js`, e o módulo do Firebase é sempre mockado.

## Deploy (Vercel)

- Build: `npm run build`, saída em `dist/` (detectado automaticamente).
- Configurar as mesmas `VITE_FIREBASE_*` em Settings → Environment Variables.
- `vercel.json`: rewrite `/__/auth/*` → `https://present-list-98062.firebaseapp.com` (login por
  redirect no mesmo domínio) e header COOP. Se trocar de projeto Firebase, atualizar o rewrite.
- `api/resolve-maps.js` vira função serverless automaticamente (pasta `api/` na raiz, Node, sem
  variáveis de ambiente). Só existe no deploy: no `npm run dev` a chamada falha e o mapa cai na busca
  por nome. Para testar local: `npx vercel dev`.
- Depois de mudar a estratégia de cache do SW, incrementar `CACHE` em `public/sw.js`.
- Não há CI configurado: rode `npm test && npm run lint && npm run build` localmente antes de publicar.

## Firebase Console (manual)

- Publicar as regras (base: `database.rules.json`).
- Authentication → domínios autorizados: incluir o domínio da Vercel e `localhost`.
