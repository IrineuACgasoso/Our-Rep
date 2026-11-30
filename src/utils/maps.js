// Coordenadas a partir de links do Google Maps. Funções puras: usadas no app (mapa e cadastros)
// e na função serverless `api/resolve-maps.js`, por isso nada de `window` aqui.

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
// Ordem importa: `!3d…!4d…` é o ponto do lugar; `@lat,lng` é o centro da câmera (quase sempre igual).
const PATTERNS = [
  new RegExp(`!3d${NUM}!4d${NUM}`),
  new RegExp(`@${NUM},${NUM}`),
  new RegExp(`[?&](?:q|query|ll|center|destination|daddr)=${NUM}(?:,|%2C)\\s*${NUM}`, 'i'),
  new RegExp(`^geo:${NUM},${NUM}`, 'i'),
];

/** Hosts de link curto do Google: não trazem coordenadas, só redirecionam. */
const SHORT_HOSTS = new Set(['share.google', 'maps.app.goo.gl', 'goo.gl', 'g.co']);

function validCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat, lng }
    : null;
}

/** `{ lat, lng }` embutido no link (vários formatos do Google Maps e `geo:`), ou `null`. */
export function coordsFromLink(link) {
  const text = String(link || '');
  for (const re of PATTERNS) {
    const m = text.match(re);
    if (m) {
      const coords = validCoords(parseFloat(m[1]), parseFloat(m[2]));
      if (coords) return coords;
    }
  }
  return null;
}

/** `{ lat, lng }` gravado no próprio item (salvo no cadastro), ou `null`. */
export function storedCoords(item) {
  return item ? validCoords(item.lat, item.lng) : null;
}

/** Link curto do Google (share.google, maps.app.goo.gl...), que só o servidor consegue seguir. */
export function isShortMapsLink(link) {
  try {
    const u = new URL(String(link || '').trim());
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    if (u.hostname === 'goo.gl') return u.pathname.startsWith('/maps');
    return SHORT_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Pergunta à função `/api/resolve-maps` (Vercel) para onde o link curto leva.
 * Devolve `{ lat, lng }`, `{ query }` (só o nome/endereço do lugar) ou `null`.
 * No `npm run dev` a função não existe e o resultado é `null` (o mapa cai na busca por nome).
 */
export async function resolveShortLink(link, fetchImpl = fetch) {
  try {
    const resp = await fetchImpl(`/api/resolve-maps?url=${encodeURIComponent(link)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const coords = validCoords(data?.lat, data?.lng);
    if (coords) return coords;
    if (typeof data?.query === 'string' && data.query.trim()) return { query: data.query.trim().slice(0, 200) };
  } catch {
    /* rede, timeout ou resposta que não é JSON */
  }
  return null;
}

/**
 * Coordenadas para gravar junto com o item ao salvar: `{ lat, lng }` ou `{ lat: null, lng: null }`.
 * O `null` apaga coordenadas antigas num `update()` (link trocado ou removido); num `push()` o RTDB
 * simplesmente ignora o campo.
 */
export async function coordsForSave(link, fetchImpl = fetch) {
  const clean = String(link || '').trim();
  const direct = coordsFromLink(clean);
  if (direct) return direct;
  if (isShortMapsLink(clean)) {
    const resolved = await resolveShortLink(clean, fetchImpl);
    if (resolved?.lat !== undefined) return { lat: resolved.lat, lng: resolved.lng };
  }
  return { lat: null, lng: null };
}
