import { describe, expect, it, vi } from 'vitest';

// catHelpers importa TRAVEL_CATS de AppContext, que importa o init do Firebase.
vi.mock('../../../src/firebase/firebase', () => ({ db: {}, auth: {}, provider: {}, ALLOWED: [] }));

import { getCatItems, itemDbPath, resolveCatPath } from '../../../src/sections/travels/catHelpers';
import { TRAVEL_CATS } from '../../../src/context/AppContext';

const items = { i1: { name: 'Pastel de Belém', addedAt: 1 } };

describe('TRAVEL_CATS', () => {
  it('define as 4 categorias canônicas de viagem, na ordem das abas', () => {
    expect(TRAVEL_CATS.map((c) => c.key)).toEqual(['culinaria', 'passeios', 'hospedagem', 'dicas']);
  });
});

describe('getCatItems', () => {
  it('lê pela chave canônica', () => {
    const dest = { cats: { culinaria: { label: '🍜 Culinária', items } } };
    expect(getCatItems(dest, 'culinaria')).toBe(items);
  });

  it('cai para a busca por label quando a chave no banco é diferente (dados legados)', () => {
    const dest = { cats: { '-Nabc123': { label: '🍜 Culinária', items } } };
    expect(getCatItems(dest, 'culinaria')).toBe(items);
  });

  it('retorna {} para categoria vazia, inexistente ou destino sem cats', () => {
    expect(getCatItems({ cats: { culinaria: { label: 'x' } } }, 'culinaria')).toEqual({});
    expect(getCatItems({ cats: {} }, 'passeios')).toEqual({});
    expect(getCatItems({}, 'dicas')).toEqual({});
    expect(getCatItems(undefined, 'dicas')).toEqual({});
  });

  it('não confunde categorias com labels diferentes', () => {
    const dest = { cats: { x: { label: '🏛️ Passeios', items } } };
    expect(getCatItems(dest, 'culinaria')).toEqual({});
  });
});

describe('resolveCatPath', () => {
  it('usa a chave canônica quando ela existe no banco', () => {
    expect(resolveCatPath({ cats: { passeios: {} } }, 'passeios')).toBe('passeios');
  });

  it('usa a chave legada encontrada pelo label', () => {
    const dest = { cats: { legacyKey: { label: '🏨 Hospedagem' } } };
    expect(resolveCatPath(dest, 'hospedagem')).toBe('legacyKey');
  });

  it('cai para a chave canônica quando nada é encontrado', () => {
    expect(resolveCatPath({ cats: {} }, 'dicas')).toBe('dicas');
    expect(resolveCatPath(undefined, 'dicas')).toBe('dicas');
  });
});

describe('itemDbPath', () => {
  it('monta o path completo do item com a chave de categoria resolvida', () => {
    const dest = { cats: { legacyKey: { label: '💬 Dicas' } } };
    expect(itemDbPath(dest, 't1', 'dicas', 'i9')).toBe('travels/t1/cats/legacyKey/items/i9');
    expect(itemDbPath({ cats: { dicas: {} } }, 't1', 'dicas', 'i9')).toBe('travels/t1/cats/dicas/items/i9');
  });
});
