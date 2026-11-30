# Segurança

App privado para 2 pessoas, sem backend próprio: **toda a autorização real está nas Firebase
Realtime Database Rules**. O que roda no client é só UX.

## Camadas

| Camada | Onde | Garante |
|---|---|---|
| Lista `ALLOWED` | `src/firebase/firebase.js` | UX: desloga e-mails de fora. **Não é segurança** (bundle é público). |
| E-mail verificado | `AppContext` + `VerifyEmailScreen` | UX: só assina listeners se `emailVerified`. |
| Database Rules | `database.rules.json` → **Console** | Raiz negada; cada nó de 1º nível exige `auth`, `email_verified === true` e e-mail na lista. |

- `database.rules.json` é um **ponto de partida**. Segundo os donos (2026-11-28), está
  idêntico às regras publicadas no Console. Mudou um? Mude o outro.
- As regras não têm `.validate`: qualquer usuário autorizado pode gravar qualquer formato/tamanho.
- Mudar a lista de e-mails exige alterar **3 lugares**: `ALLOWED`, regras (Console) e `personFromEmail`.

## Segredos

- Config do Firebase via `VITE_FIREBASE_*` (`.env`, no `.gitignore`). Não são segredos (vão para o
  bundle); a proteção é das Rules. Mesmo assim, não commitar `.env`.
- Nunca colocar chaves privadas/Admin SDK em variáveis `VITE_*`: tudo com esse prefixo é público.

## XSS e links

- JSX escapa tudo por padrão. **Não usar `dangerouslySetInnerHTML`.**
- Único HTML cru: popups do Leaflet em `PlacesMap.jsx`. Todo dado de usuário passa por `escapeHtml`
  (que não escapa `'`, então atributos devem usar aspas duplas).
- Todo link aberto/renderizado passa por `safeExternalUrl` (só `http:`/`https:`), com
  `window.open(url, '_blank', 'noopener,noreferrer')` ou `rel="noopener noreferrer"`.
- Imagens: `data:` URIs só como `src` de `<img>` (não executa script).
- Links compartilhados (`share_target` e "Colar link") são entrada não confiável: `utils/share.js` só
  aceita URL absoluta `http(s)` (sem base, então domínio solto não vira link do app), corta título (200)
  e URL (2000) e revalida o que volta do `sessionStorage`. Nada é salvo direto: o link só preenche
  o formulário da seção escolhida.

## Serviços de terceiros (dados enviados)

| Serviço | Dado enviado | Arquivo |
|---|---|---|
| api.allorigins.win | URL do presente | `sections/gifts/fetchOG.js` |
| nominatim.openstreetmap.org | nome do lugar + cidade | `components/PlacesMap.jsx` |
| Google (via `/api/resolve-maps` na Vercel) | link curto do Maps | `api/resolve-maps.js`, `utils/maps.js` |
| tile.openstreetmap.org | região do mapa visualizada | `components/PlacesMap.jsx` |
| Google Fonts | IP/UA | `index.html` |

O conteúdo vindo do allorigins é tratado como não confiável: é parseado com `DOMParser`, sem executar,
e só `title`/`og:image` são extraídos. A `og:image` é resolvida contra a URL da página e só é aceita
se for `http(s)`.

## Função `/api/resolve-maps` (SSRF)

Endpoint público (sem auth: só devolve coordenadas de lugares públicos). Para não virar proxy aberto:
só `https`, sem porta, em hosts do Google (`share.google`, `maps.app.goo.gl`, `goo.gl`, `g.co`,
`*.google.<tld>`) **em todos os saltos**; no máximo 6 redirects, 5 s por salto, entrada ≤ 2000 chars;
o corpo das respostas nunca é lido e a saída é só `{ lat, lng }` ou `{ query }` (≤ 200 chars).
Coordenadas só vêm das URLs dos redirects: o HTML do Google traz a região do IP de quem pede.
O client valida a faixa de lat/lng antes de gravar. Sem rate limit (TODO se houver abuso).

## Service Worker

Cacheia só GETs same-origin e nunca `/__/auth/*`. Ao mudar a estratégia, não cachear respostas de
auth nem de terceiros.

## Headers

`Cross-Origin-Opener-Policy: same-origin-allow-popups` (necessário para o popup do Google Sign-In).
Não há CSP configurada.
