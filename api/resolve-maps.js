// Função serverless da Vercel: GET /api/resolve-maps?url=<link curto do Google Maps>
//
// Por que existe: o Maps no celular compartilha links curtos (share.google/…, maps.app.goo.gl/…)
// sem coordenadas. Só seguindo o redirect dá para chegar no endereço com `@lat,lng`, e o navegador
// não consegue (CORS esconde o `Location`). Aqui o servidor segue os redirects, um a um.
//
// Só confia em coordenadas que estão nas URLs dos redirects (`@lat,lng`, `!3d…!4d…`). O HTML da
// página NÃO serve: sem o lugar na URL, o `center=` da página é a região do IP de quem pediu (na
// Vercel, os EUA), o que poria o pino no lugar errado. Sem coordenadas, devolve o nome do lugar
// (`q=` ou `/maps/place/<nome>`) para o app buscar no Nominatim.
//
// Segurança (SSRF): só busca hosts do Google, em todos os saltos, com limite de saltos e tempo, e
// não lê o corpo das respostas. Devolve só números (lat/lng) ou um texto curto de busca.

import { coordsFromLink } from '../src/utils/maps.js';

const MAX_HOPS = 6;
const MAX_INPUT = 2000;
const HOP_TIMEOUT_MS = 5000;
const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/;
const SHORT_HOSTS = new Set(['share.google', 'maps.app.goo.gl', 'goo.gl', 'g.co']);

export function isAllowedUrl(u) {
  return u.protocol === 'https:' && !u.port && (SHORT_HOSTS.has(u.hostname) || GOOGLE_HOST.test(u.hostname));
}

function parseUrl(raw, base) {
  try {
    return new URL(String(raw), base);
  } catch {
    return null;
  }
}

/** Nome/endereço do lugar a partir da URL final (`q=` ou `/maps/place/<nome>/`), para geocodificar. */
export function queryFromUrl(u) {
  const q = u.searchParams.get('q') || u.searchParams.get('query');
  const place = u.pathname.match(/\/maps\/place\/([^/]+)/)?.[1];
  const raw = q || (place ? decodeURIComponent(place.replace(/\+/g, ' ')) : '');
  const clean = raw.replace(/\s+/g, ' ').trim();
  // Coordenadas soltas já teriam sido lidas; um texto curto de busca é o que serve aqui.
  return clean && !/^https?:/i.test(clean) ? clean.slice(0, 200) : '';
}

/** Segue o link e devolve `{ lat, lng }`, `{ query }` ou `null`. `fetchImpl` é injetável nos testes. */
export async function resolveMapsUrl(raw, fetchImpl = fetch) {
  if (!raw || String(raw).length > MAX_INPUT) return null;
  let url = parseUrl(raw);
  if (!url || !isAllowedUrl(url)) return null;

  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const direct = coordsFromLink(url.href);
    if (direct) return direct;

    let resp;
    try {
      resp = await fetchImpl(url.href, {
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36', 'Accept-Language': 'pt-BR' },
        signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
      });
    } catch {
      break;
    }

    // O corpo nunca é lido (ver o topo do arquivo): libera a conexão.
    resp.body?.cancel?.().catch(() => {});
    const location = resp.status >= 300 && resp.status < 400 ? resp.headers.get('location') : null;
    if (!location) break;
    const next = parseUrl(location, url);
    if (!next || !isAllowedUrl(next)) break;
    url = next;
  }

  // O último salto permitido pode ter caído justo na URL com coordenadas.
  const last = coordsFromLink(url.href);
  if (last) return last;
  const query = queryFromUrl(url);
  return query ? { query } : null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method' });
  }
  const target = new URL(req.url, 'http://localhost').searchParams.get('url');
  const result = await resolveMapsUrl(target);
  if (!result) return res.status(404).json({ error: 'not_found' });
  // Um link curto aponta sempre para o mesmo lugar: a CDN da Vercel pode guardar a resposta.
  res.setHeader('Cache-Control', 'public, s-maxage=604800, max-age=86400');
  return res.status(200).json(result);
}
