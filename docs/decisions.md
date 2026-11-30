# Decisões técnicas (ADR resumido)

Formato: **decisão**: contexto/motivo. Mais recentes no topo.

- **Função serverless `api/resolve-maps.js` para links curtos do Maps** (2026-11-30): o Maps do celular
  compartilha `share.google/…`/`maps.app.goo.gl/…` sem coordenadas, e só seguindo o redirect dá para
  chegar nelas. O navegador não consegue (CORS), e o proxy allorigins é instável (estava fora do ar).
  As coordenadas são gravadas no item ao salvar, então a função é chamada uma vez por item. Só confia
  em coordenadas das URLs, nunca do HTML (que traz a região do IP de quem pede).
- **Vínculo Restaurante ↔ Viagem só pela aba Restaurantes** (2026-11-30): um único lugar cria e desfaz
  o vínculo (chips no cadastro/edição), num `update()` atômico. Substituiu o fluxo "Ir para aba
  Restaurantes →" + "vincular existente" da Culinária (`pendingTravelRestaurant`/`reopenTravelKey`).

- **Formulários de cadastro recolhíveis, mas montados (`hidden`)** (2026-11-28): a tela fica limpa
  e fechar sem querer não perde o rascunho. Abrem sozinhos quando há um gatilho (colar imagem em
  Presentes, link compartilhado) e fecham após salvar com sucesso. Vale também para os 4 painéis
  de uma viagem.

- **Vitest com config separada (`vitest.config.js`)** (2026-11-26): é o padrão do ecossistema Vite,
  reaproveita o plugin React e não mistura opções de teste com o build de produção.
- **Bugs conhecidos documentados com `it.fails`** (2026-11-26): mantém a asserção correta e a suíte
  verde sem esconder o bug. O teste quebra sozinho quando o bug for corrigido.
- **Categoria única por presente + update multi-path com diff do estado inicial**: evita sobrescrever
  mudanças concorrentes da outra pessoa e evita recriar presentes apagados ("fantasmas").
- **Categorias de presente por pessoa (`giftCats/{tab}`), de restaurante globais (`restTags`)**: cada
  pessoa organiza a própria lista; restaurantes são compartilhados.
- **Login: popup por padrão, redirect em iOS/PWA/in-app**: redirect falhava em localhost por
  particionamento de storage, e popup falha em iOS/PWA. Exige o header COOP `same-origin-allow-popups`.
- **Imagens em base64 inline no RTDB (≤600 px, JPEG 0,75)**: herdado do app original, sem Firebase Storage.
  Custo: listeners baixam todas as imagens do nó (ver riscos no log).
- **Todas as seções sempre montadas**: preserva rascunhos ao trocar de aba (igual ao app original,
  que usava `display:none`).
- **`navstack` fora do React**: lida com `history`/`popstate`, que é estado do navegador.
- **Service Worker network-first com cache dinâmico**: os assets do Vite têm hash no nome, então uma
  lista fixa de precache quebraria a cada build.
- **Firebase em chunk próprio; Leaflet via `lazy()`**: cache entre deploys e bundle inicial menor.
- **Config do Firebase via `VITE_*`**: não é segredo, mas evita versionar config de um projeto
  específico e facilita trocar de ambiente.
- **Web Share Target com GET em `/`** (`share_title`/`share_text`/`share_url`): GET não precisa de
  handler no Service Worker nem de rewrite na Vercel. Só recebe texto/link (não imagens, que exigiriam
  POST + SW). O pendente fica no `sessionStorage` porque o login no PWA Android é por redirect. O iOS
  não implementa `share_target` (WebKit bug 194593); lá o caminho é o botão "📋 Colar link".
- **Migração HTML/JS puro → React 19 + Vite sem mudar regras de negócio nem CSS**: só a camada de
  renderização mudou (classes e variáveis CSS foram mantidas).
