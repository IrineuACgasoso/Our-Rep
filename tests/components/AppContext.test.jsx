import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({
  db: {},
  auth: { currentUser: null },
  provider: {},
  ALLOWED: ['caio@test.com', 'clarice@test.com'],
}));
vi.mock('firebase/auth', () => ({
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  getRedirectResult: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn(),
  sendEmailVerification: vi.fn(),
}));
vi.mock('firebase/database', () => ({ ref: vi.fn(), onValue: vi.fn() }));

import * as fbAuth from 'firebase/auth';
import { onValue, ref } from 'firebase/database';
import { AppProvider, useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';

const DATA_PATHS = ['gifts/mine', 'giftCats/mine', 'gifts/hers', 'giftCats/hers', 'restaurants', 'restTags', 'travels', 'recipes'];

let authCallback;
let dbListeners;
let ctx;

function Probe() {
  ctx = useApp();
  return null;
}

function mount() {
  render(
    <ToastProvider>
      <AppProvider>
        <Probe />
      </AppProvider>
    </ToastProvider>
  );
}

const emitAuth = (user) => act(() => authCallback(user));
const user = (email, emailVerified = true) => ({ email, emailVerified });

beforeEach(() => {
  vi.clearAllMocks();
  ctx = undefined;
  dbListeners = {};
  vi.mocked(fbAuth.getRedirectResult).mockResolvedValue(null);
  vi.mocked(fbAuth.onAuthStateChanged).mockImplementation((_auth, cb) => {
    authCallback = cb;
    return vi.fn();
  });
  vi.mocked(fbAuth.signOut).mockResolvedValue();
  vi.mocked(fbAuth.sendEmailVerification).mockResolvedValue();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(onValue).mockImplementation((r, onData, onError) => {
    const unsub = vi.fn();
    dbListeners[r.path] = { onData, onError, unsub };
    return unsub;
  });
});

describe('AppContext — portão de autenticação', () => {
  it('fica em authLoading até o Firebase responder', () => {
    mount();
    expect(ctx.authLoading).toBe(true);
    expect(ctx.user).toBeNull();
  });

  it('e-mail fora da lista ALLOWED é deslogado e marcado como acesso negado', () => {
    mount();
    emitAuth(user('intruso@test.com'));
    expect(fbAuth.signOut).toHaveBeenCalledTimes(1);
    expect(ctx.user).toBeNull();
    expect(ctx.accessDenied).toBe(true);
    expect(onValue).not.toHaveBeenCalled();
  });

  it('usuário permitido mas não verificado: envia verificação e NÃO assina dados', async () => {
    mount();
    await act(async () => authCallback(user('caio@test.com', false)));
    expect(ctx.user?.email).toBe('caio@test.com');
    expect(ctx.emailVerified).toBe(false);
    expect(fbAuth.sendEmailVerification).toHaveBeenCalledTimes(1);
    expect(ctx.verificationSent).toBe(true);
    expect(onValue).not.toHaveBeenCalled();
  });

  it('usuário permitido e verificado assina todos os nós do banco', () => {
    mount();
    emitAuth(user('clarice@test.com'));
    expect(ctx.accessDenied).toBe(false);
    expect(Object.keys(dbListeners).sort()).toEqual([...DATA_PATHS].sort());
    expect(fbAuth.sendEmailVerification).not.toHaveBeenCalled();
  });

  it('logout cancela todas as assinaturas', () => {
    mount();
    emitAuth(user('caio@test.com'));
    emitAuth(null);
    expect(ctx.user).toBeNull();
    for (const p of DATA_PATHS) expect(dbListeners[p].unsub).toHaveBeenCalled();
  });
});

describe('AppContext — dados em tempo real', () => {
  beforeEach(() => {
    mount();
    emitAuth(user('caio@test.com'));
  });

  const snap = (val) => ({ val: () => val });

  it('status começa em "connecting" e vira "connected" ao receber presentes', () => {
    expect(ctx.status).toBe('connecting');
    act(() => dbListeners['gifts/mine'].onData(snap({ g1: { title: 'Livro' } })));
    expect(ctx.status).toBe('connected');
    expect(ctx.giftsData).toEqual({ mine: { g1: { title: 'Livro' } }, hers: {} });
  });

  it('snapshot nulo (nó vazio) vira objeto vazio', () => {
    act(() => dbListeners.restaurants.onData(snap({ r1: { name: 'X' } })));
    act(() => dbListeners.restaurants.onData(snap(null)));
    expect(ctx.restaurantsData).toEqual({});
  });

  it('cada nó alimenta o estado correspondente', () => {
    act(() => {
      dbListeners['giftCats/hers'].onData(snap({ c1: { name: 'Livros' } }));
      dbListeners.restTags.onData(snap({ t1: { name: 'Japonês' } }));
      dbListeners.travels.onData(snap({ v1: { name: 'Lisboa' } }));
      dbListeners.recipes.onData(snap({ p1: { name: 'Bolo' } }));
    });
    expect(ctx.giftCatsData).toEqual({ mine: {}, hers: { c1: { name: 'Livros' } } });
    expect(ctx.tagsData).toEqual({ t1: { name: 'Japonês' } });
    expect(ctx.travelsData).toEqual({ v1: { name: 'Lisboa' } });
    expect(ctx.recipesData).toEqual({ p1: { name: 'Bolo' } });
  });

  it('PERMISSION_DENIED vira status "permission-denied"; outros erros, "error"', () => {
    act(() => dbListeners.recipes.onError({ code: 'PERMISSION_DENIED' }));
    expect(ctx.status).toBe('permission-denied');
    act(() => dbListeners.recipes.onError(new Error('net')));
    expect(ctx.status).toBe('error');
  });
});

describe('AppContext — signIn', () => {
  afterEach(() => vi.restoreAllMocks());

  it('no desktop usa popup', async () => {
    vi.mocked(fbAuth.signInWithPopup).mockResolvedValue({});
    mount();
    await act(() => ctx.signIn());
    expect(fbAuth.signInWithPopup).toHaveBeenCalledTimes(1);
    expect(fbAuth.signInWithRedirect).not.toHaveBeenCalled();
    expect(ctx.signingIn).toBe(false);
  });

  it('em iOS usa redirect direto', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    vi.mocked(fbAuth.signInWithRedirect).mockResolvedValue();
    mount();
    await act(() => ctx.signIn());
    expect(fbAuth.signInWithRedirect).toHaveBeenCalledTimes(1);
    expect(fbAuth.signInWithPopup).not.toHaveBeenCalled();
  });

  it('popup bloqueado cai para redirect', async () => {
    vi.mocked(fbAuth.signInWithPopup).mockRejectedValue({ code: 'auth/popup-blocked' });
    vi.mocked(fbAuth.signInWithRedirect).mockResolvedValue();
    mount();
    await act(() => ctx.signIn());
    expect(fbAuth.signInWithRedirect).toHaveBeenCalledTimes(1);
    expect(ctx.loginError).toBe('');
  });

  it('fechar o popup não mostra erro', async () => {
    vi.mocked(fbAuth.signInWithPopup).mockRejectedValue({ code: 'auth/popup-closed-by-user' });
    mount();
    await act(() => ctx.signIn());
    expect(ctx.loginError).toBe('');
    expect(ctx.signingIn).toBe(false);
  });

  it('outros erros mostram mensagem genérica', async () => {
    vi.mocked(fbAuth.signInWithPopup).mockRejectedValue({ code: 'auth/network-request-failed' });
    mount();
    await act(() => ctx.signIn());
    expect(ctx.loginError).toBe('Erro ao entrar. Tente novamente.');
    expect(ctx.signingIn).toBe(false);
  });
});

describe('useApp', () => {
  it('lança erro fora do <AppProvider>', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useApp())).toThrow('useApp precisa estar dentro de <AppProvider>');
  });
});

describe('AppContext — links compartilhados', () => {
  afterEach(() => {
    sessionStorage.clear();
    history.replaceState(null, '', '/');
  });

  it('o app aberto pelo share_target guarda o link e limpa a URL', () => {
    history.replaceState(null, '', '/?share_title=Bolo&share_url=https%3A%2F%2Freceitas.com%2Fbolo');
    mount();
    expect(ctx.sharedItem).toEqual({ url: 'https://receitas.com/bolo', title: 'Bolo' });
    expect(window.location.search).toBe('');
  });

  it('o link sobrevive ao recarregamento do login por redirect (sessionStorage)', () => {
    sessionStorage.setItem('pendingShare', JSON.stringify({ url: 'https://a.com/', title: 'A' }));
    mount();
    expect(ctx.sharedItem).toEqual({ url: 'https://a.com/', title: 'A' });
  });

  it('routeShare troca de seção, cria o pedido e limpa o pendente', () => {
    mount();
    act(() => ctx.openShare({ url: 'https://a.com/', title: 'A' }));
    expect(JSON.parse(sessionStorage.getItem('pendingShare'))).toEqual({ url: 'https://a.com/', title: 'A' });
    act(() => ctx.routeShare('restaurants'));
    expect(ctx.activeSection).toBe('restaurants');
    expect(ctx.shareRequest).toEqual({ url: 'https://a.com/', title: 'A', section: 'restaurants' });
    expect(ctx.sharedItem).toBeNull();
    expect(sessionStorage.getItem('pendingShare')).toBeNull();
    act(() => ctx.consumeShareRequest());
    expect(ctx.shareRequest).toBeNull();
  });

  it('routeShare leva o destino junto (aba do presente, viagem e categoria)', () => {
    mount();
    act(() => ctx.openShare({ url: 'https://share.google/x', title: 'Hotel' }));
    act(() => ctx.routeShare('travels', { travelKey: 'v1', cat: 'hospedagem' }));
    expect(ctx.activeSection).toBe('travels');
    expect(ctx.shareRequest).toEqual({
      url: 'https://share.google/x', title: 'Hotel', section: 'travels', travelKey: 'v1', cat: 'hospedagem',
    });
    act(() => ctx.openShare({ url: 'https://a.com/', title: '' }));
    act(() => ctx.routeShare('gifts', { tab: 'hers' }));
    expect(ctx.shareRequest).toMatchObject({ section: 'gifts', tab: 'hers' });
  });

  it('routeShare sem link pendente não faz nada', () => {
    mount();
    act(() => ctx.routeShare('recipes'));
    expect(ctx.shareRequest).toBeNull();
    expect(ctx.activeSection).toBe('gifts');
  });

  it('dismissShare descarta o link', () => {
    mount();
    act(() => ctx.openShare({ url: 'https://a.com/', title: '' }));
    act(() => ctx.dismissShare());
    expect(ctx.sharedItem).toBeNull();
    expect(sessionStorage.getItem('pendingShare')).toBeNull();
  });
});
