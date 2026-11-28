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

  // Regressão do bug de 2026-11-26 (docs/log.md): o popstate gerado pelo history.back() do
  // popView fechava a view de baixo. Cenário real: viagem aberta → Receitas → abrir receita →
  // "← Voltar" fechava o detalhe da viagem também.
  it('fechar pelo botão do app não fecha outra view aberta embaixo', () => {
    const closeTravel = vi.fn();
    pushView('travel-detail', closeTravel);
    pushView('recipe-detail', () => {});
    popView('recipe-detail');
    expect(closeTravel).not.toHaveBeenCalled();
  });

  it('depois de fechar pelo app, o voltar do Android fecha a view que sobrou', () => {
    const closeTravel = vi.fn();
    pushView('travel-detail', closeTravel);
    pushView('recipe-detail', () => {});
    popView('recipe-detail');

    pressAndroidBack();
    expect(closeTravel).toHaveBeenCalledTimes(1);
  });

  it('popstate assíncrono do history.back() também é ignorado', () => {
    history.back.mockImplementation(() => {}); // o evento chega depois, como no navegador real
    const closeTravel = vi.fn();
    pushView('travel-detail', closeTravel);
    pushView('recipe-detail', () => {});
    popView('recipe-detail');
    expect(closeTravel).not.toHaveBeenCalled();

    pressAndroidBack(); // popstate atrasado do history.back()
    expect(closeTravel).not.toHaveBeenCalled();

    pressAndroidBack(); // agora é o usuário
    expect(closeTravel).toHaveBeenCalledTimes(1);
  });
});
