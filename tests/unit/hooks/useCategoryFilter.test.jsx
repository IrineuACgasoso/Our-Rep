import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useCategoryFilter } from '../../../src/hooks/useCategoryFilter';

const render = (props) => renderHook((p) => useCategoryFilter(p), { initialProps: props });

describe('useCategoryFilter', () => {
  it('começa em "Todos" (seleção vazia)', () => {
    const { result } = render({ validIds: ['a', 'b'] });
    expect(result.current.isAll).toBe(true);
    expect(result.current.selected).toEqual([]);
  });

  describe('seleção única (restaurantes)', () => {
    it('clicar seleciona só a categoria; clicar de novo volta para "Todos"', () => {
      const { result } = render({ validIds: ['a', 'b'] });
      act(() => result.current.toggle('a'));
      expect(result.current.selected).toEqual(['a']);
      act(() => result.current.toggle('b'));
      expect(result.current.selected).toEqual(['b']);
      act(() => result.current.toggle('b'));
      expect(result.current.isAll).toBe(true);
    });
  });

  describe('seleção múltipla (presentes)', () => {
    it('acumula categorias e volta para "Todos" ao desmarcar a última', () => {
      const { result } = render({ multiple: true, validIds: ['a', 'b'] });
      act(() => result.current.toggle('a'));
      act(() => result.current.toggle('b'));
      expect(result.current.selected).toEqual(['a', 'b']);
      expect(result.current.selectedSet.has('b')).toBe(true);
      act(() => result.current.toggle('a'));
      act(() => result.current.toggle('b'));
      expect(result.current.isAll).toBe(true);
    });

    it('clear volta para "Todos"', () => {
      const { result } = render({ multiple: true, validIds: ['a', 'b'] });
      act(() => result.current.toggle('a'));
      act(() => result.current.clear());
      expect(result.current.isAll).toBe(true);
    });
  });

  it('descarta seleções de categorias que deixaram de existir', () => {
    const { result, rerender } = render({ multiple: true, validIds: ['a', 'b'] });
    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('b'));
    rerender({ multiple: true, validIds: ['b'] });
    expect(result.current.selected).toEqual(['b']);
    rerender({ multiple: true, validIds: [] });
    expect(result.current.isAll).toBe(true);
  });

  it('mantém a mesma referência quando nada precisa ser descartado', () => {
    const { result, rerender } = render({ multiple: true, validIds: ['a'] });
    act(() => result.current.toggle('a'));
    const before = result.current.selected;
    rerender({ multiple: true, validIds: ['a', 'c'] });
    expect(result.current.selected).toBe(before);
  });
});
