import { describe, expect, it } from 'vitest';
import {
  CATEGORY_NAME_MAX,
  compareNames,
  normalizeCategoryName,
  sortedCategories,
  validateCategoryName,
} from '../../../src/utils/categories';

describe('normalizeCategoryName', () => {
  it('remove acentos, caixa e espaços nas pontas', () => {
    expect(normalizeCategoryName('  Açaí Árabe ')).toBe('acai arabe');
  });

  it('trata null/undefined como string vazia', () => {
    expect(normalizeCategoryName(undefined)).toBe('');
    expect(normalizeCategoryName(null)).toBe('');
  });
});

describe('compareNames', () => {
  it('ordena em pt-BR ignorando acento e caixa', () => {
    expect(['zebra', 'Árabe', 'italiano', 'açaí'].sort(compareNames)).toEqual(['açaí', 'Árabe', 'italiano', 'zebra']);
  });

  it('usa ordenação numérica natural', () => {
    expect(['Item 10', 'Item 2'].sort(compareNames)).toEqual(['Item 2', 'Item 10']);
  });
});

describe('sortedCategories', () => {
  it('converte o objeto do Firebase em lista ordenada com id', () => {
    const result = sortedCategories({
      b: { name: 'Japonês', createdAt: 2 },
      a: { name: 'árabe', createdAt: 1 },
    });
    expect(result).toEqual([
      { id: 'a', name: 'árabe', createdAt: 1 },
      { id: 'b', name: 'Japonês', createdAt: 2 },
    ]);
  });

  it('descarta entradas inválidas (nulas, sem nome, nome em branco ou não-string)', () => {
    const result = sortedCategories({
      ok: { name: 'Pizza' },
      nulo: null,
      semNome: {},
      branco: { name: '   ' },
      numero: { name: 42 },
    });
    expect(result.map((c) => c.id)).toEqual(['ok']);
  });

  it('aceita null/undefined', () => {
    expect(sortedCategories(undefined)).toEqual([]);
    expect(sortedCategories(null)).toEqual([]);
  });
});

describe('validateCategoryName', () => {
  const existing = [{ id: '1', name: 'Japonês' }];

  it('aceita nome válido, aparando e colapsando espaços', () => {
    expect(validateCategoryName('  Comida   Árabe ', existing)).toEqual({ ok: true, name: 'Comida Árabe' });
  });

  it.each(['', '   ', undefined, null])('rejeita nome vazio (%s)', (raw) => {
    expect(validateCategoryName(raw, existing)).toEqual({ ok: false, error: 'Informe o nome da categoria.' });
  });

  it('aceita exatamente o limite de caracteres e rejeita acima dele', () => {
    expect(validateCategoryName('a'.repeat(CATEGORY_NAME_MAX), []).ok).toBe(true);
    const over = validateCategoryName('a'.repeat(CATEGORY_NAME_MAX + 1), []);
    expect(over.ok).toBe(false);
    expect(over.error).toMatch(String(CATEGORY_NAME_MAX));
  });

  it('o limite é medido depois de colapsar espaços', () => {
    const raw = `${'a'.repeat(15)}      ${'b'.repeat(14)}`; // 15 + 1 + 14 = 30 após normalizar
    expect(validateCategoryName(raw, []).ok).toBe(true);
  });

  it.each(['japonês', 'JAPONES', ' Japones '])('rejeita duplicata ignorando acento/caixa: %s', (raw) => {
    expect(validateCategoryName(raw, existing)).toEqual({ ok: false, error: 'Já existe uma categoria com esse nome.' });
  });
});
