import { useCallback } from 'react';

/**
 * Navegação por setas entre os botões de um container (←/→, Home, End).
 * O foco move o scroll horizontal automaticamente, então a barra inteira fica operável
 * pelo teclado mesmo quando os itens passam da largura visível.
 */
export function useRovingArrowKeys() {
  return useCallback((e) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const items = [...e.currentTarget.querySelectorAll('button:not(:disabled)')];
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    let next;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else if (current === -1) next = 0;
    else next = Math.min(items.length - 1, Math.max(0, current + (e.key === 'ArrowRight' ? 1 : -1)));
    e.preventDefault();
    items[next].focus();
  }, []);
}
