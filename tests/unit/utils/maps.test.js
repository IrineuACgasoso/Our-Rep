import { describe, expect, it, vi } from 'vitest';
import {
  coordsForSave, coordsFromLink, isShortMapsLink, resolveShortLink, storedCoords,
} from '../../../src/utils/maps';

const okJson = (data) => vi.fn().mockResolvedValue({ ok: true, json: async () => data });

describe('coordsFromLink', () => {
  it('lê os formatos de link do Google Maps e geo:', () => {
    expect(coordsFromLink('https://www.google.com/maps/place/X/@-8.0476,-34.877,17z')).toEqual({ lat: -8.0476, lng: -34.877 });
    expect(coordsFromLink('https://www.google.com/maps?q=38.7223,-9.1393')).toEqual({ lat: 38.7223, lng: -9.1393 });
    expect(coordsFromLink('https://maps.google.com/maps?ll=1.5,2.5&z=3')).toEqual({ lat: 1.5, lng: 2.5 });
    expect(coordsFromLink('https://x/staticmap?center=-8.1%2C-34.9&zoom=1')).toEqual({ lat: -8.1, lng: -34.9 });
    expect(coordsFromLink('geo:10,20')).toEqual({ lat: 10, lng: 20 });
  });

  it('prefere o ponto do lugar (!3d!4d) ao centro da câmera (@)', () => {
    expect(coordsFromLink('https://www.google.com/maps/place/X/@1.1,2.2,17z/data=!3d1.15!4d2.25')).toEqual({ lat: 1.15, lng: 2.25 });
  });

  it('link sem coordenadas, vazio ou fora da faixa dá null', () => {
    expect(coordsFromLink('https://share.google/abc')).toBeNull();
    expect(coordsFromLink('')).toBeNull();
    expect(coordsFromLink(undefined)).toBeNull();
    expect(coordsFromLink('https://x/@95.1,10.2')).toBeNull();
    expect(coordsFromLink('https://x/?q=10,200')).toBeNull();
  });
});

describe('storedCoords', () => {
  it('aceita só números válidos', () => {
    expect(storedCoords({ lat: 1, lng: 2 })).toEqual({ lat: 1, lng: 2 });
    expect(storedCoords({ lat: null, lng: null })).toBeNull();
    expect(storedCoords({ lat: '1', lng: '2' })).toBeNull();
    expect(storedCoords(undefined)).toBeNull();
  });
});

describe('isShortMapsLink', () => {
  it('reconhece share.google, maps.app.goo.gl e goo.gl/maps', () => {
    expect(isShortMapsLink('https://share.google/aBc123')).toBe(true);
    expect(isShortMapsLink('https://maps.app.goo.gl/xyz?g_st=ic')).toBe(true);
    expect(isShortMapsLink('https://goo.gl/maps/abc')).toBe(true);
  });

  it('recusa outros links e texto solto', () => {
    expect(isShortMapsLink('https://goo.gl/outra-coisa')).toBe(false);
    expect(isShortMapsLink('https://www.google.com/maps/@1,2,3z')).toBe(false);
    expect(isShortMapsLink('share.google/abc')).toBe(false);
    expect(isShortMapsLink('javascript:alert(1)')).toBe(false);
    expect(isShortMapsLink('')).toBe(false);
  });
});

describe('resolveShortLink', () => {
  it('chama a função com o link codificado e devolve as coordenadas', async () => {
    const f = okJson({ lat: 1.5, lng: 2.5 });
    expect(await resolveShortLink('https://share.google/a b', f)).toEqual({ lat: 1.5, lng: 2.5 });
    expect(f.mock.calls[0][0]).toBe('/api/resolve-maps?url=https%3A%2F%2Fshare.google%2Fa%20b');
  });

  it('devolve { query } quando a função só sabe o nome do lugar', async () => {
    expect(await resolveShortLink('https://share.google/a', okJson({ query: '  Museu  ' }))).toEqual({ query: 'Museu' });
  });

  it('erro HTTP, rede, JSON inválido ou coordenadas inválidas dão null', async () => {
    expect(await resolveShortLink('x', vi.fn().mockResolvedValue({ ok: false }))).toBeNull();
    expect(await resolveShortLink('x', vi.fn().mockRejectedValue(new Error('offline')))).toBeNull();
    expect(await resolveShortLink('x', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new Error('html'); } }))).toBeNull();
    expect(await resolveShortLink('x', okJson({ lat: 'a', lng: 2 }))).toBeNull();
  });
});

describe('coordsForSave', () => {
  it('coordenadas no próprio link: não chama a rede', async () => {
    const f = vi.fn();
    expect(await coordsForSave(' https://maps.google.com/@1.5,2.5,3z ', f)).toEqual({ lat: 1.5, lng: 2.5 });
    expect(f).not.toHaveBeenCalled();
  });

  it('link curto: resolve pela função', async () => {
    expect(await coordsForSave('https://share.google/abc', okJson({ lat: 3, lng: 4 }))).toEqual({ lat: 3, lng: 4 });
  });

  it('sem localização (link vazio, comum ou não resolvido): lat/lng null para limpar posição antiga', async () => {
    const f = okJson({ query: 'só nome' });
    expect(await coordsForSave('', f)).toEqual({ lat: null, lng: null });
    expect(await coordsForSave('https://example.com/x', f)).toEqual({ lat: null, lng: null });
    expect(f).not.toHaveBeenCalled();
    expect(await coordsForSave('https://share.google/abc', f)).toEqual({ lat: null, lng: null });
  });
});
