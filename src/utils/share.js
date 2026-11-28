// Recebimento de links compartilhados (Web Share Target no Android e botão "Colar link").
//
// O manifest declara `share_target` com GET em "/": o Android abre o app em
// "/?share_title=…&share_text=…&share_url=…". GET em "/" não precisa de Service Worker
// nem de rewrite na Vercel (a rota é o próprio index.html).

export const SHARE_PARAMS = { title: 'share_title', text: 'share_text', url: 'share_url' };
// sessionStorage (e não estado só em memória) porque no Android o login usa redirect: a página
// recarrega e o link compartilhado se perderia antes de a pessoa conseguir escolher o destino.
const STORAGE_KEY = 'pendingShare';
const MAX_URL = 2000;
const MAX_TITLE = 200;

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/i;

/** URL absoluta http(s) ou ''. Sem base: um "maps.app.goo.gl/x" solto não vira link do próprio app. */
function absoluteHttpUrl(raw) {
  if (!raw) return '';
  try {
    const u = new URL(String(raw).trim());
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href.slice(0, MAX_URL);
  } catch {
    /* não é URL */
  }
  return '';
}

/** Primeira URL http(s) dentro de um texto (pontuação final como ")" ou "." fica de fora). */
export function extractUrl(text) {
  const m = String(text || '').match(URL_IN_TEXT);
  if (!m) return '';
  return absoluteHttpUrl(m[0].replace(/[).,;!?\]]+$/, ''));
}

/**
 * Normaliza o que o sistema compartilhou em `{ url, title }`, ou `null` se não veio nada útil.
 * Muitos apps Android mandam o link dentro de `text` (ex.: Google Maps manda
 * "Nome do lugar\nhttps://maps.app.goo.gl/…"), então o resto do texto vira o título.
 */
export function parseSharedPayload({ title, text, url } = {}) {
  const cleanText = String(text || '');
  const link = absoluteHttpUrl(url) || extractUrl(cleanText);
  const textWithoutUrl = cleanText.replace(URL_IN_TEXT, ' ');
  const firstLine = textWithoutUrl.split('\n').map((l) => l.trim()).find(Boolean) || '';
  const name = (String(title || '').trim() || firstLine).replace(/\s+/g, ' ').slice(0, MAX_TITLE);
  if (!link && !name) return null;
  return { url: link, title: name };
}

/** Lê os parâmetros do share_target de uma query string (`location.search`). */
export function readShareParams(search) {
  const params = new URLSearchParams(search || '');
  const has = Object.values(SHARE_PARAMS).some((p) => params.has(p));
  if (!has) return null;
  return parseSharedPayload({
    title: params.get(SHARE_PARAMS.title),
    text: params.get(SHARE_PARAMS.text),
    url: params.get(SHARE_PARAMS.url),
  });
}

export function saveShare(item) {
  try {
    if (item) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(item));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage bloqueado: o link só não sobrevive a um recarregamento */
  }
}

function loadShare() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Revalida: o storage é do mesmo domínio, mas não custa não confiar no formato.
    return parsed && typeof parsed === 'object' ? parseSharedPayload({ title: parsed.title, url: parsed.url }) : null;
  } catch {
    return null;
  }
}

/**
 * Chamado uma vez ao abrir o app: se a URL trouxe um compartilhamento, guarda no sessionStorage
 * e limpa a query (recarregar não repete o compartilhamento e o navstack começa de um histórico
 * limpo). Devolve o compartilhamento pendente, vindo agora ou de antes do login. Idempotente
 * (o StrictMode chama inicializadores de estado duas vezes).
 */
export function takeLaunchShare() {
  const params = new URLSearchParams(window.location.search);
  if (Object.values(SHARE_PARAMS).some((p) => params.has(p))) {
    const fromUrl = readShareParams(window.location.search);
    if (fromUrl) saveShare(fromUrl);
    Object.values(SHARE_PARAMS).forEach((p) => params.delete(p));
    const rest = params.toString();
    history.replaceState(history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
  }
  return loadShare();
}
