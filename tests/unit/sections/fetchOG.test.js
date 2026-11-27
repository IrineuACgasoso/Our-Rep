import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOG } from '../../../src/sections/gifts/fetchOG';

function mockProxy(html) {
  const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ contents: html }) });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchOG', () => {
  it('chama o proxy allorigins com a URL codificada e timeout', async () => {
    const fetchMock = mockProxy('<html></html>');
    await fetchOG('https://loja.com/p?a=1&b=2');
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.allorigins.win/get?url=https%3A%2F%2Floja.com%2Fp%3Fa%3D1%26b%3D2');
    expect(opts.signal).toBeInstanceOf(AbortSignal);
  });

  it('extrai og:title e og:image', async () => {
    mockProxy(`<head>
      <meta property="og:title" content="Fone Bluetooth">
      <meta property="og:image" content="https://cdn.loja.com/fone.jpg">
      <title>Ignorado</title></head>`);
    await expect(fetchOG('https://loja.com/fone')).resolves.toEqual({
      title: 'Fone Bluetooth',
      image: 'https://cdn.loja.com/fone.jpg',
    });
  });

  it('usa <title> quando não há og:title, aparado e limitado a 120 caracteres', async () => {
    mockProxy(`<title>   ${'x'.repeat(200)}   </title>`);
    const { title, image } = await fetchOG('https://loja.com');
    expect(title).toBe('x'.repeat(120));
    expect(image).toBe('');
  });

  it('resolve og:image relativa à raiz contra a origem da página', async () => {
    mockProxy('<meta property="og:image" content="/img/p.png">');
    const { image } = await fetchOG('https://loja.com/produtos/1');
    expect(image).toBe('https://loja.com/img/p.png');
  });

  it('retorna campos vazios quando o proxy não traz conteúdo', async () => {
    mockProxy(undefined);
    await expect(fetchOG('https://loja.com')).resolves.toEqual({ title: '', image: '' });
  });

  it('propaga falha de rede (quem chama faz o fallback para a URL/hostname)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(fetchOG('https://loja.com')).rejects.toThrow('offline');
  });

  // BUG conhecido (ver docs/log.md, 2026-11-26): og:image protocol-relative ("//cdn...")
  // começa com "/" e vira "https://loja.com//cdn.loja.com/a.png" (imagem quebrada).
  // Quando corrigido, trocar `it.fails` por `it`.
  it.fails('resolve og:image protocol-relative (//cdn...) corretamente', async () => {
    mockProxy('<meta property="og:image" content="//cdn.loja.com/a.png">');
    const { image } = await fetchOG('https://loja.com/p');
    expect(image).toBe('https://cdn.loja.com/a.png');
  });
});
