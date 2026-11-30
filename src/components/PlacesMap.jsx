import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { escapeHtml } from '../utils/escapeHtml';
import { safeExternalUrl } from '../utils/utils';
import { coordsFromLink, isShortMapsLink, resolveShortLink, storedCoords } from '../utils/maps';

const coordsCache = {};

// Tipo do marcador: cor + emoji (constantes, nunca dado do usuário, porque viram HTML do pino).
// Restaurantes usam as cores de status (as mesmas dos nomes na lista); itens de viagem usam o `type`.
const PIN_KINDS = {
  visited: { color: '#4caf82', emoji: '🍽️', label: 'Já fomos' },
  want: { color: '#f0a830', emoji: '🍽️', label: 'Queremos ir' },
  lodging: { color: '#38b2d8', emoji: '🏨', label: 'Hospedagem' },
  tour: { color: '#a77be0', emoji: '🏛️', label: 'Passeios' },
  place: { color: '#38b2d8', emoji: '📍', label: 'Lugares' },
};

// Default estável: um `{}` literal no parâmetro seria um objeto novo a cada render, e o efeito dos
// marcadores (que depende de tagsData e atualiza a legenda) rodaria em loop.
const NO_TAGS = {};

function pinKind(r) {
  if (r.visited !== undefined) return r.visited ? 'visited' : 'want';
  if (r.type === 'lodging' || r.type === 'tour') return r.type;
  return 'place';
}

async function searchNominatim(text) {
  await new Promise((res) => setTimeout(res, 300));
  const resp = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=1`, {
    headers: { 'User-Agent': 'NossaListinha/1.0', 'Accept-Language': 'pt-BR' },
  });
  const data = await resp.json();
  return data?.[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
}

/**
 * Ordem: coordenadas salvas no item → coordenadas no link → link curto resolvido pela função
 * `/api/resolve-maps` → busca por nome no Nominatim (com o nome real do lugar, se o link trouxe).
 */
async function geocodePlace(key, r, cityHint) {
  // O link entra na chave: editar o link (ou as coordenadas) move o pino sem recarregar o app.
  const cacheKey = `${key}|${r.link || ''}|${r.lat ?? ''},${r.lng ?? ''}`;
  if (coordsCache[cacheKey]) return coordsCache[cacheKey];
  let coords = storedCoords(r) || coordsFromLink(r.link);
  let query = '';
  if (!coords && isShortMapsLink(r.link)) {
    const resolved = await resolveShortLink(r.link);
    if (resolved?.lat !== undefined) coords = resolved;
    else if (resolved?.query) query = resolved.query;
  }
  if (!coords) {
    try {
      coords = (query && await searchNominatim(query)) || await searchNominatim(`${r.name} ${cityHint}`);
    } catch {
      console.error('Erro ao buscar coordenadas para:', r.name);
    }
  }
  if (coords) coordsCache[cacheKey] = coords;
  return coords;
}

/**
 * Mapa Leaflet genérico com marcadores. Usado tanto pela lista global de restaurantes quanto
 * pelo mapa por viagem — `entries` já vem filtrada/escopada por quem chama.
 * `cityHint` é usado como cidade de apoio na busca por nome quando o item não tem link do Maps
 * com coordenadas embutidas (`@lat,lng`); "Recife" é a cidade padrão do casal.
 */
export default function PlacesMap({ visible, entries, tagsData = NO_TAGS, cityHint = 'Recife' }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  // { loading, done, total, counts: {visited, want, place}, missing } para a legenda.
  const [status, setStatus] = useState(null);

  // Inicializa o mapa uma única vez, na primeira vez que fica visível.
  useEffect(() => {
    if (!visible || mapRef.current || !containerRef.current) return;
    mapRef.current = L.map(containerRef.current, { zoomControl: true }).setView([-8.05, -34.9], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(mapRef.current);
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 100);
    return () => clearTimeout(t);
  }, [visible]);

  // Libera o mapa (listeners, tiles, marcadores) quando o componente desmonta. Sem isso, cada
  // abertura/fechamento do mapa de uma viagem deixava uma instância do Leaflet viva na memória.
  useEffect(() => () => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    mapRef.current?.remove();
    mapRef.current = null;
  }, []);

  // Atualiza marcadores sempre que a lista filtrada mudar, com o mapa visível.
  useEffect(() => {
    if (!visible || !mapRef.current) return;
    let cancelled = false;

    (async () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      const counts = Object.fromEntries(Object.keys(PIN_KINDS).map((k) => [k, 0]));
      let missing = 0;
      let done = 0;
      setStatus({ loading: true, done, total: entries.length, counts, missing });

      for (const [key, r] of entries) {
        const coords = await geocodePlace(key, r, cityHint);
        if (cancelled) return;
        done += 1;
        if (!coords) {
          missing += 1;
          console.warn(`Item invisível no mapa (sem coordenadas): "${r.name}".`);
          setStatus({ loading: true, done, total: entries.length, counts: { ...counts }, missing });
          continue;
        }
        const kind = pinKind(r);
        counts[kind] += 1;
        setStatus({ loading: true, done, total: entries.length, counts: { ...counts }, missing });
        // `color` e `emoji` vêm de PIN_KINDS (constantes), nunca de dado do usuário.
        const { color, emoji } = PIN_KINDS[kind];
        const icon = L.divIcon({
          className: '',
          html: `<div class="map-pin" style="--pin:${color}"><span>${emoji}</span></div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 36],
          popupAnchor: [0, -34],
        });
        // r.name e r.note passam por escapeHtml; tagNames também precisa, pois vem de nomes de
        // categoria cadastrados pelo usuário e é injetado como HTML cru no popup do Leaflet.
        const tagNames = (r.tags || []).map((tk) => tagsData[tk]?.name || '').filter(Boolean).map(escapeHtml).join(' · ');
        const starParts = [];
        if (r.visited && r.starsCaio) starParts.push(`Caio ⭐${r.starsCaio % 1 === 0 ? r.starsCaio + '.0' : r.starsCaio}`);
        if (r.visited && r.starsClarice) starParts.push(`Clarice ⭐${r.starsClarice % 1 === 0 ? r.starsClarice + '.0' : r.starsClarice}`);
        const starsText = starParts.length ? ` · ${starParts.join(' · ')}` : '';
        const safeLink = safeExternalUrl(r.link);
        const statusText = `${emoji} ${PIN_KINDS[kind].label}`;
        const popup = `<div style="font-family:'Nunito',sans-serif;min-width:150px;padding:2px">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px;color:#e2dbd6">${escapeHtml(r.name)}</div>
          ${statusText ? `<div style="font-size:12px;color:${color};font-weight:600;margin-bottom:4px">${statusText}${starsText}</div>` : ''}
          ${tagNames ? `<div style="font-size:11px;color:#888;margin-bottom:4px">${tagNames}</div>` : ''}
          ${r.note ? `<div style="font-size:12px;font-style:italic;color:#aaa;margin-bottom:4px">"${escapeHtml(r.note)}"</div>` : ''}
          ${safeLink ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:${color};text-decoration:none">📍 Ver no Maps</a>` : ''}
        </div>`;
        const marker = L.marker([coords.lat, coords.lng], { icon }).addTo(mapRef.current);
        marker.bindPopup(popup, { maxWidth: 220 });
        markersRef.current.push(marker);
      }

      if (cancelled) return;
      setStatus({ loading: false, done, total: entries.length, counts, missing });
      if (markersRef.current.length) {
        // Ajusta a câmera aos marcadores reais (funciona pra qualquer cidade/país, sem depender
        // da localização física de quem está com o navegador aberto).
        const group = L.featureGroup(markersRef.current);
        mapRef.current?.fitBounds(group.getBounds().pad(0.2), { maxZoom: 15 });
      } else {
        // Sem marcador nenhum: cai pra localização do usuário, ou Recife como último recurso.
        navigator.geolocation?.getCurrentPosition(
          (pos) => mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 14),
          () => mapRef.current?.setView([-8.0476, -34.877], 13)
        );
      }
      mapRef.current?.invalidateSize();
    })();

    return () => { cancelled = true; };
  }, [visible, entries, tagsData, cityHint]);

  const legendKinds = status ? Object.keys(PIN_KINDS).filter((k) => status.counts[k] > 0) : [];

  return (
    <div className={`rest-map${visible ? ' visible' : ''}`}>
      <div ref={containerRef} className="rest-map-canvas" />
      {status && (
        <div className="rest-map-legend" aria-live="polite">
          {status.loading ? (
            <span className="rest-map-legend-item">
              <span className="spinner rest-map-spinner" /> Localizando {status.done}/{status.total}…
            </span>
          ) : (
            <>
              {legendKinds.map((k) => (
                <span key={k} className="rest-map-legend-item">
                  <span className="rest-map-dot" style={{ background: PIN_KINDS[k].color }} />
                  {PIN_KINDS[k].emoji} {PIN_KINDS[k].label} ({status.counts[k]})
                </span>
              ))}
              {legendKinds.length === 0 && <span className="rest-map-legend-item">Nenhum lugar no mapa</span>}
            </>
          )}
          {status.missing > 0 && (
            <span className="rest-map-legend-item muted" title="Sem link do Maps com coordenadas e não encontrado pelo nome">
              {status.missing} sem localização
            </span>
          )}
        </div>
      )}
    </div>
  );
}