import { afterEach, describe, expect, it, vi } from 'vitest';
import { extractUrl, parseSharedPayload, readShareParams, saveShare, takeLaunchShare } from '../../../src/utils/share';

afterEach(() => {
  sessionStorage.clear();
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('extractUrl', () => {
  it('acha a primeira URL http(s) no meio do texto', () => {
    expect(extractUrl('Olha isso https://a.com/x?y=1 e https://b.com')).toBe('https://a.com/x?y=1');
  });

  it('tira pontuação colada no fim', () => {
    expect(extractUrl('(veja https://a.com/receita).')).toBe('https://a.com/receita');
  });

  it('ignora texto sem URL, esquemas perigosos e domínio solto sem protocolo', () => {
    expect(extractUrl('só texto')).toBe('');
    expect(extractUrl('javascript:alert(1)')).toBe('');
    expect(extractUrl('maps.app.goo.gl/abc')).toBe('');
    expect(extractUrl(undefined)).toBe('');
  });
});

describe('parseSharedPayload', () => {
  it('usa url e title quando o app manda os dois (Chrome)', () => {
    expect(parseSharedPayload({ title: 'Bolo de cenoura', url: 'https://receitas.com/bolo' }))
      .toEqual({ url: 'https://receitas.com/bolo', title: 'Bolo de cenoura' });
  });

  it('link dentro de text (Google Maps): o resto do texto vira o título', () => {
    expect(parseSharedPayload({ text: 'Tasca do Chico\nhttps://maps.app.goo.gl/abc' }))
      .toEqual({ url: 'https://maps.app.goo.gl/abc', title: 'Tasca do Chico' });
  });

  it('title explícito tem prioridade sobre o texto', () => {
    expect(parseSharedPayload({ title: 'Página', text: 'Olha só https://a.com' }))
      .toEqual({ url: 'https://a.com/', title: 'Página' });
  });

  it('url inválida no campo url cai para a URL do texto', () => {
    expect(parseSharedPayload({ url: 'javascript:alert(1)', text: 'https://ok.com/a' }).url).toBe('https://ok.com/a');
  });

  it('só texto, sem link: guarda o texto como título e url vazia', () => {
    expect(parseSharedPayload({ text: '  Comprar   panela  ' })).toEqual({ url: '', title: 'Comprar panela' });
  });

  it('nada útil vira null', () => {
    expect(parseSharedPayload({})).toBeNull();
    expect(parseSharedPayload({ title: '  ', text: '' })).toBeNull();
    expect(parseSharedPayload()).toBeNull();
  });

  it('corta título e URL gigantes', () => {
    const r = parseSharedPayload({ title: 'a'.repeat(500), url: `https://a.com/${'b'.repeat(3000)}` });
    expect(r.title).toHaveLength(200);
    expect(r.url).toHaveLength(2000);
  });
});

describe('readShareParams', () => {
  it('lê os parâmetros do share_target', () => {
    expect(readShareParams('?share_title=Oi&share_text=&share_url=https%3A%2F%2Fa.com%2Fx'))
      .toEqual({ url: 'https://a.com/x', title: 'Oi' });
  });

  it('sem parâmetros de compartilhamento devolve null', () => {
    expect(readShareParams('?foo=1')).toBeNull();
    expect(readShareParams('')).toBeNull();
  });
});

describe('takeLaunchShare', () => {
  it('guarda o compartilhamento da URL, limpa a query e preserva outros parâmetros', () => {
    history.replaceState(null, '', '/?share_text=Tasca%0Ahttps%3A%2F%2Fmaps.app.goo.gl%2Fx&foo=1');
    const item = takeLaunchShare();
    expect(item).toEqual({ url: 'https://maps.app.goo.gl/x', title: 'Tasca' });
    expect(window.location.search).toBe('?foo=1');
    expect(JSON.parse(sessionStorage.getItem('pendingShare'))).toEqual(item);
  });

  it('é idempotente: a segunda chamada (StrictMode / volta do login) lê do sessionStorage', () => {
    history.replaceState(null, '', '/?share_url=https%3A%2F%2Fa.com');
    const first = takeLaunchShare();
    expect(window.location.search).toBe('');
    expect(takeLaunchShare()).toEqual(first);
  });

  it('sem compartilhamento nem nada guardado devolve null e não mexe no histórico', () => {
    const spy = vi.spyOn(history, 'replaceState');
    expect(takeLaunchShare()).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('parâmetros vazios só limpam a URL', () => {
    history.replaceState(null, '', '/?share_title=&share_text=&share_url=');
    expect(takeLaunchShare()).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('conteúdo adulterado no sessionStorage é revalidado', () => {
    sessionStorage.setItem('pendingShare', JSON.stringify({ url: 'javascript:alert(1)', title: 'x' }));
    expect(takeLaunchShare()).toEqual({ url: '', title: 'x' });
    sessionStorage.setItem('pendingShare', '{quebrado');
    expect(takeLaunchShare()).toBeNull();
  });

  it('saveShare(null) apaga o pendente; storage bloqueado não quebra', () => {
    saveShare({ url: 'https://a.com/', title: '' });
    saveShare(null);
    expect(sessionStorage.getItem('pendingShare')).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    expect(() => saveShare({ url: 'https://a.com/', title: '' })).not.toThrow();
  });
});
