import { describe, expect, it, vi } from 'vitest';
import handler, { isAllowedUrl, queryFromUrl, resolveMapsUrl } from '../../../api/resolve-maps.js';

// Respostas falsas no formato do fetch do Node (redirect: 'manual' devolve o 30x de verdade).
const redirect = (location) => ({ status: 302, ok: false, headers: new Headers({ location }), text: async () => '' });
const page = (html, status = 200) => ({ status, ok: status < 400, headers: new Headers(), text: async () => html });

describe('isAllowedUrl', () => {
  it('aceita só https em hosts do Google, sem porta', () => {
    expect(isAllowedUrl(new URL('https://share.google/x'))).toBe(true);
    expect(isAllowedUrl(new URL('https://maps.app.goo.gl/x'))).toBe(true);
    expect(isAllowedUrl(new URL('https://www.google.com/maps'))).toBe(true);
    expect(isAllowedUrl(new URL('https://www.google.com.br/maps'))).toBe(true);
    expect(isAllowedUrl(new URL('https://consent.google.com/x'))).toBe(true);
  });

  it('recusa outros hosts, http, porta e imitações', () => {
    expect(isAllowedUrl(new URL('http://share.google/x'))).toBe(false);
    expect(isAllowedUrl(new URL('https://www.google.com:8443/x'))).toBe(false);
    expect(isAllowedUrl(new URL('https://google.com.evil.io/x'))).toBe(false);
    expect(isAllowedUrl(new URL('https://evilgoogle.com/x'))).toBe(false);
    expect(isAllowedUrl(new URL('https://169.254.169.254/latest'))).toBe(false);
    expect(isAllowedUrl(new URL('https://localhost/x'))).toBe(false);
  });
});

describe('resolveMapsUrl', () => {
  it('segue os redirects até a URL com coordenadas', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(redirect('https://www.google.com/share.google?q=abc'))
      .mockResolvedValueOnce(redirect('https://www.google.com/maps/place/Marco+Zero/@-8.0631,-34.8711,17z'));
    expect(await resolveMapsUrl('https://share.google/abc', f)).toEqual({ lat: -8.0631, lng: -34.8711 });
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
  });

  it('para no redirect para fora do Google (não busca o host externo)', async () => {
    const f = vi.fn().mockResolvedValueOnce(redirect('https://evil.example/@1.5,2.5'));
    expect(await resolveMapsUrl('https://maps.app.goo.gl/x', f)).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('não usa coordenadas do HTML (lá o centro é a região do IP de quem pede): devolve o nome', async () => {
    const html = '<meta content="https://maps.google.com/maps/api/staticmap?center=38.7223%2C-9.1393&amp;zoom=15" property="og:image">';
    const f = vi.fn()
      .mockResolvedValueOnce(redirect('https://www.google.com/maps/place/Marco+Zero,+Recife'))
      .mockResolvedValueOnce(page(html));
    expect(await resolveMapsUrl('https://maps.app.goo.gl/x', f)).toEqual({ query: 'Marco Zero, Recife' });
  });

  it('sem coordenadas em lugar nenhum, devolve o nome do lugar para geocodificar', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(redirect('https://www.google.com/search?kgmid=/g/1&q=Museu+do+Frevo'))
      .mockResolvedValueOnce(page('<html>nada</html>'));
    expect(await resolveMapsUrl('https://share.google/x', f)).toEqual({ query: 'Museu do Frevo' });
  });

  it('entrada inválida, não-Google ou longa demais: null sem rede', async () => {
    const f = vi.fn();
    expect(await resolveMapsUrl('', f)).toBeNull();
    expect(await resolveMapsUrl('não é url', f)).toBeNull();
    expect(await resolveMapsUrl('https://example.com/@1.5,2.5', f)).toBeNull();
    expect(await resolveMapsUrl(`https://share.google/${'a'.repeat(2100)}`, f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it('limita o número de saltos (loop de redirect)', async () => {
    const f = vi.fn().mockResolvedValue(redirect('https://share.google/loop'));
    expect(await resolveMapsUrl('https://share.google/loop', f)).toBeNull();
    expect(f).toHaveBeenCalledTimes(7);
  });

  it('lê as coordenadas do último salto permitido', async () => {
    const f = vi.fn().mockResolvedValue(redirect('https://share.google/loop'));
    f.mockResolvedValueOnce(redirect('https://share.google/1')).mockResolvedValueOnce(redirect('https://share.google/2'))
      .mockResolvedValueOnce(redirect('https://share.google/3')).mockResolvedValueOnce(redirect('https://share.google/4'))
      .mockResolvedValueOnce(redirect('https://share.google/5')).mockResolvedValueOnce(redirect('https://share.google/6'))
      .mockResolvedValueOnce(redirect('https://www.google.com/maps/@1.5,2.5,3z'));
    expect(await resolveMapsUrl('https://share.google/0', f)).toEqual({ lat: 1.5, lng: 2.5 });
    expect(f).toHaveBeenCalledTimes(7);
  });

  it('erro de rede vira null (ou o nome, se já houver)', async () => {
    expect(await resolveMapsUrl('https://share.google/x', vi.fn().mockRejectedValue(new Error('timeout')))).toBeNull();
  });
});

describe('queryFromUrl', () => {
  it('nome vindo de /maps/place/<nome>/', () => {
    expect(queryFromUrl(new URL('https://www.google.com/maps/place/Pra%C3%A7a+do+Arsenal/data=x'))).toBe('Praça do Arsenal');
    expect(queryFromUrl(new URL('https://www.google.com/maps'))).toBe('');
  });
});

describe('handler', () => {
  function call(method, url) {
    const res = { headers: {}, statusCode: 0, body: null };
    res.setHeader = (k, v) => { res.headers[k] = v; };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; return res; };
    return handler({ method, url }, res).then(() => res);
  }

  it('só aceita GET', async () => {
    const res = await call('POST', '/api/resolve-maps?url=x');
    expect(res.statusCode).toBe(405);
  });

  it('404 quando não resolve; 200 com cache quando resolve', async () => {
    expect((await call('GET', '/api/resolve-maps?url=https%3A%2F%2Fexample.com')).statusCode).toBe(404);
    const res = await call('GET', `/api/resolve-maps?url=${encodeURIComponent('https://www.google.com/maps/@1.5,2.5,3z')}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ lat: 1.5, lng: 2.5 });
    expect(res.headers['Cache-Control']).toContain('s-maxage');
  });
});
