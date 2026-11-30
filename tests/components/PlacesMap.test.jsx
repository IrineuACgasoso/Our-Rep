import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// Leaflet não funciona no jsdom (sem layout/canvas): stub com só o que o PlacesMap usa.
const leaflet = vi.hoisted(() => {
  const map = { setView: vi.fn(), invalidateSize: vi.fn(), fitBounds: vi.fn(), remove: vi.fn() };
  map.setView.mockReturnValue(map);
  return {
    map,
    L: {
      map: vi.fn(() => map),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      divIcon: vi.fn((opts) => opts),
      marker: vi.fn(() => {
        const m = { bindPopup: vi.fn(), remove: vi.fn() };
        m.addTo = vi.fn(() => m);
        return m;
      }),
      featureGroup: vi.fn(() => ({ getBounds: () => ({ pad: () => 'bounds' }) })),
    },
  };
});
vi.mock('leaflet', () => ({ default: leaflet.L }));

import PlacesMap from '../../src/components/PlacesMap';

let seq = 0;
// coordsCache é de módulo: chaves únicas por teste evitam vazar coordenadas entre testes.
const key = (k) => `${k}-${++seq}`;

beforeEach(() => {
  vi.clearAllMocks();
  leaflet.map.setView.mockReturnValue(leaflet.map);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe('PlacesMap: legenda e pinos', () => {
  it('conta lugares por status e os que ficaram sem localização', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => [] }));
    const entries = [
      [key('a'), { name: 'A', visited: true, link: 'https://maps.google.com/@-8.1,-34.9,15z' }],
      [key('b'), { name: 'B', visited: false, link: 'https://maps.google.com/@-8.2,-34.8,15z' }],
      [key('c'), { name: 'Hotel', link: 'https://maps.google.com/@-8.3,-34.7,15z' }],
      [key('d'), { name: 'Sumido', visited: false }],
    ];
    render(<PlacesMap visible entries={entries} />);
    await waitFor(() => expect(screen.getByText('🍽️ Já fomos (1)')).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText('🍽️ Queremos ir (1)')).toBeTruthy();
    expect(screen.getByText('📍 Lugares (1)')).toBeTruthy();
    expect(screen.getByText('1 sem localização')).toBeTruthy();
    expect(leaflet.L.marker).toHaveBeenCalledTimes(3);
    expect(leaflet.map.fitBounds).toHaveBeenCalled();
  });

  it('o HTML do pino não carrega dado do usuário', async () => {
    const entries = [[key('x'), { name: '<img src=x onerror=alert(1)>', visited: true, link: 'https://maps.google.com/@-8.1,-34.9,15z' }]];
    render(<PlacesMap visible entries={entries} />);
    await waitFor(() => expect(leaflet.L.divIcon).toHaveBeenCalled());
    expect(leaflet.L.divIcon.mock.calls[0][0].html).toBe('<div class="map-pin" style="--pin:#4caf82"><span>🍽️</span></div>');
  });

  it('hospedagem, passeio e restaurante têm pinos e legenda diferentes (emoji + cor)', async () => {
    const entries = [
      [key('h'), { name: 'Hotel', type: 'lodging', link: 'https://maps.google.com/@-8.1,-34.9,15z' }],
      [key('t'), { name: 'Museu', type: 'tour', link: 'https://maps.google.com/@-8.2,-34.9,15z' }],
      [key('r'), { name: 'Tasca', visited: false, link: 'https://maps.google.com/@-8.3,-34.9,15z' }],
    ];
    render(<PlacesMap visible entries={entries} />);
    await waitFor(() => expect(screen.getByText('🏨 Hospedagem (1)')).toBeTruthy());
    expect(screen.getByText('🏛️ Passeios (1)')).toBeTruthy();
    expect(screen.getByText('🍽️ Queremos ir (1)')).toBeTruthy();
    const htmls = leaflet.L.divIcon.mock.calls.map(([o]) => o.html);
    expect(htmls).toEqual([
      '<div class="map-pin" style="--pin:#38b2d8"><span>🏨</span></div>',
      '<div class="map-pin" style="--pin:#a77be0"><span>🏛️</span></div>',
      '<div class="map-pin" style="--pin:#f0a830"><span>🍽️</span></div>',
    ]);
  });

  it('usa as coordenadas salvas no item sem chamar a rede', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<PlacesMap visible entries={[[key('s'), { name: 'Hotel', type: 'lodging', link: 'https://share.google/abc', lat: 38.7, lng: -9.1 }]]} />);
    await waitFor(() => expect(leaflet.L.marker).toHaveBeenCalledWith([38.7, -9.1], expect.anything()));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('link curto do celular (share.google) é resolvido pela função /api/resolve-maps', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ lat: -8.06, lng: -34.87 }) });
    vi.stubGlobal('fetch', fetchMock);
    render(<PlacesMap visible entries={[[key('sh'), { name: 'Museu', type: 'tour', link: 'https://share.google/xyz' }]]} />);
    await waitFor(() => expect(leaflet.L.marker).toHaveBeenCalledWith([-8.06, -34.87], expect.anything()));
    expect(fetchMock.mock.calls[0][0]).toBe('/api/resolve-maps?url=https%3A%2F%2Fshare.google%2Fxyz');
  });

  it('se a função só devolve o nome do lugar, busca esse nome no Nominatim', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ query: 'Museu do Frevo, Recife' }) })
      .mockResolvedValueOnce({ json: async () => [{ lat: '-8.06', lon: '-34.87' }] });
    vi.stubGlobal('fetch', fetchMock);
    render(<PlacesMap visible entries={[[key('q'), { name: 'Museu', type: 'tour', link: 'https://share.google/q1' }]]} />);
    await waitFor(() => expect(leaflet.L.marker).toHaveBeenCalledWith([-8.06, -34.87], expect.anything()), { timeout: 2000 });
    expect(fetchMock.mock.calls[1][0]).toContain(encodeURIComponent('Museu do Frevo, Recife'));
  });

  it('sem nenhum lugar localizado mostra "Nenhum lugar no mapa"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => [] }));
    render(<PlacesMap visible entries={[[key('z'), { name: 'Z', visited: false }]]} />);
    await waitFor(() => expect(screen.getByText('Nenhum lugar no mapa')).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText('1 sem localização')).toBeTruthy();
  });

  it('escondido, não inicializa o mapa nem mostra legenda', () => {
    const { container } = render(<PlacesMap visible={false} entries={[]} />);
    expect(leaflet.L.map).not.toHaveBeenCalled();
    expect(container.querySelector('.rest-map-legend')).toBeNull();
    expect(container.querySelector('.rest-map').classList.contains('visible')).toBe(false);
  });
});
