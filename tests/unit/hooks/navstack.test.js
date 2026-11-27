import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// navstack guarda estado no nível do módulo e registra um listener global de popstate.
// Cada teste importa uma instância nova do módulo e remove os listeners que ela criou.
let pushView;
let popView;
let listeners;

const pressAndroidBack = () => window.dispatchEvent(new PopStateEvent('popstate'));

beforeEach(async () => {
  listeners = [];
  const realAdd = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, fn, opts) => {
    if (type === 'popstate') listeners.push(fn);
    return realAdd(type, fn, opts);
  });
  vi.spyOn(history, 'pushState');
  // Em navegador real, history.back() dispara popstate (de forma assíncrona). Simulamos
  // isso de forma síncrona para manter o teste determinístico.
  vi.spyOn(history, 'back').mockImplementation(pressAndroidBack);

  vi.resetModules();
  ({ pushView, popView } = await import('../../../src/hooks/navstack'));
});

afterEach(() => {
  listeners.forEach((fn) => window.removeEventListener('popstate', fn));
  history.replaceState(null, '');
});

describe('navstack', () => {
  it('pushView empilha um estado no histórico com o id da view', () => {
    pushView('recipe-detail', () => {});
    expect(history.pushState).toHaveBeenCalledWith({ navstack: 'recipe-detail' }, '');
    expect(history.state).toEqual({ navstack: 'recipe-detail' });
  });

  it('registra o listener de popstate uma única vez', () => {
    pushView('a', () => {});
    pushView('b', () => {});
    expect(listeners).toHaveLength(1);
  });

  it('botão voltar do Android fecha a view do topo, uma por vez', () => {
    const closeA = vi.fn();
    const closeB = vi.fn();
    pushView('a', closeA);
    pushView('b', closeB);

    pressAndroidBack();
    expect(closeB).toHaveBeenCalledTimes(1);
    expect(closeA).not.toHaveBeenCalled();

    pressAndroidBack();
    expect(closeA).toHaveBeenCalledTimes(1);
  });

  it('voltar com a pilha vazia não quebra', () => {
    pushView('a', () => {});
    pressAndroidBack();
    expect(() => pressAndroidBack()).not.toThrow();
  });

  it('popView da view do topo desfaz a entrada do histórico sem chamar o próprio onClose', () => {
    const close = vi.fn();
    pushView('recipe-detail', close);
    popView('recipe-detail');
    expect(history.back).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it('popView de id desconhecido não faz nada', () => {
    pushView('a', () => {});
    popView('nao-existe');
    expect(history.back).not.toHaveBeenCalled();
  });

  it('popView de uma view que não está no topo do histórico não chama history.back', () => {
    const closeA = vi.fn();
    pushView('a', closeA);
    pushView('b', () => {});
    popView('a');
    expect(history.back).not.toHaveBeenCalled();
    expect(closeA).not.toHaveBeenCalled();
  });

  // BUG conhecido (ver docs/log.md, 2026-11-26): popView() remove a view da pilha e chama
  // history.back(); o popstate resultante faz o listener dar pop() na PRÓXIMA view da pilha
  // e chamar o onClose dela. Cenário real: abrir uma viagem, trocar para Receitas, abrir uma
  // receita e clicar "← Voltar" — o detalhe da viagem também fecha.
  // Quando o bug for corrigido, trocar `it.fails` por `it`.
  it.fails('fechar pelo botão do app não fecha outra view aberta embaixo', () => {
    const closeTravel = vi.fn();
    pushView('travel-detail', closeTravel);
    pushView('recipe-detail', () => {});
    popView('recipe-detail');
    expect(closeTravel).not.toHaveBeenCalled();
  });
});
