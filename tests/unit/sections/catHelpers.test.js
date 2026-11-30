import { describe, expect, it, vi } from 'vitest';

// catHelpers importa TRAVEL_CATS de AppContext, que importa o init do Firebase.
vi.mock('../../../src/firebase/firebase', () => ({ db: {}, auth: {}, provider: {}, ALLOWED: [] }));

import {
  getCatItems, isRestaurantLink, itemDbPath, resolveCatPath, restaurantLinkUpdates, restaurantTravelLinks,
} from '../../../src/sections/travels/catHelpers';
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

describe('vínculo restaurante ↔ viagem', () => {
  const travels = {
    v1: { name: 'Lisboa', cats: { culinaria: { label: '🍜 Culinária', items: {
      a: { type: 'restaurant', restaurantKey: 'r1' },
      b: { type: 'food', name: 'Pastel' },
      c: { restaurantKey: 'r2' }, // item antigo, sem type
    } } } },
    // Chave de categoria legada: o caminho do item tem que usar a chave real do banco.
    v2: { name: 'Porto', cats: { '-Nleg': { label: '🍜 Culinária', items: { d: { type: 'restaurant', restaurantKey: 'r1' } } } } },
    v3: { name: 'Évora' },
  };

  it('isRestaurantLink reconhece o item com e sem type', () => {
    expect(isRestaurantLink({ type: 'restaurant', restaurantKey: 'x' })).toBe(true);
    expect(isRestaurantLink({ restaurantKey: 'x' })).toBe(true);
    expect(isRestaurantLink({ type: 'food', restaurantKey: 'x' })).toBe(false);
    expect(isRestaurantLink({ type: 'restaurant' })).toBe(false);
  });

  it('restaurantTravelLinks lista as viagens (e itens) de um restaurante', () => {
    expect(restaurantTravelLinks(travels, 'r1')).toEqual({ v1: ['a'], v2: ['d'] });
    expect(restaurantTravelLinks(travels, 'r2')).toEqual({ v1: ['c'] });
    expect(restaurantTravelLinks(travels, 'nada')).toEqual({});
    expect(restaurantTravelLinks(undefined, 'r1')).toEqual({});
  });

  it('restaurantLinkUpdates cria os que faltam e apaga os desmarcados (inclusive em chave legada)', () => {
    let n = 0;
    const updates = restaurantLinkUpdates(travels, 'r1', ['v1', 'v3'], () => `k${++n}`, 5);
    expect(updates).toEqual({
      'travels/v2/cats/-Nleg/items/d': null,
      'travels/v3/cats/culinaria/items/k1': { type: 'restaurant', restaurantKey: 'r1', addedAt: 5 },
    });
  });

  it('sem mudança não gera nada; viagem inexistente é ignorada', () => {
    expect(restaurantLinkUpdates(travels, 'r1', ['v1', 'v2'], () => 'x', 1)).toEqual({});
    expect(restaurantLinkUpdates(travels, 'r9', ['sumiu'], () => 'x', 1)).toEqual({});
  });

  it('lista vazia remove todos os vínculos (usado ao excluir o restaurante)', () => {
    expect(restaurantLinkUpdates(travels, 'r1', [], () => 'x', 1)).toEqual({
      'travels/v1/cats/culinaria/items/a': null,
      'travels/v2/cats/-Nleg/items/d': null,
    });
  });
});
