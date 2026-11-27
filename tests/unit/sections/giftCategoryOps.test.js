import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/firebase/firebase', () => ({ db: { __db: true } }));
vi.mock('firebase/database', () => ({
  ref: vi.fn(),
  push: vi.fn(),
  update: vi.fn(),
}));

import { push, ref, update } from 'firebase/database';
import {
  GIFT_TABS,
  applyCategoryUpdates,
  buildCategoryUpdates,
  createGiftCategory,
} from '../../../src/sections/gifts/giftCategoryOps';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'newCat' });
  vi.mocked(update).mockResolvedValue(undefined);
});

describe('GIFT_TABS', () => {
  it('são as duas abas de pessoa usadas nos paths do banco', () => {
    expect(GIFT_TABS).toEqual(['mine', 'hers']);
  });
});

describe('buildCategoryUpdates', () => {
  const build = (overrides) =>
    buildCategoryUpdates({
      tab: 'mine',
      categoryId: 'cat1',
      initialIds: new Set(),
      selectedIds: new Set(),
      existingKeys: new Set(['g1', 'g2', 'g3']),
      ...overrides,
    });

  it('aponta para gifts/<tab>', () => {
    expect(build({ tab: 'hers' }).path).toBe('gifts/hers');
  });

  it('atribui a categoria aos presentes recém-marcados', () => {
    const { updates } = build({ selectedIds: new Set(['g1', 'g2']) });
    expect(updates).toEqual({ 'g1/categoryId': 'cat1', 'g2/categoryId': 'cat1' });
  });

  it('remove (null) a categoria dos presentes desmarcados', () => {
    const { updates } = build({ initialIds: new Set(['g1', 'g2']), selectedIds: new Set(['g2']) });
    expect(updates).toEqual({ 'g1/categoryId': null });
  });

  it('não toca em presentes que não mudaram (diff contra o estado inicial do modal)', () => {
    const { updates } = build({ initialIds: new Set(['g1']), selectedIds: new Set(['g1']) });
    expect(updates).toEqual({});
  });

  it('ignora presentes apagados enquanto o modal estava aberto (evita "presente fantasma")', () => {
    const { updates } = build({
      initialIds: new Set(['gone1']),
      selectedIds: new Set(['gone2', 'g1']),
      existingKeys: new Set(['g1']),
    });
    expect(updates).toEqual({ 'g1/categoryId': 'cat1' });
  });

  it('combina adições e remoções numa única operação', () => {
    const { updates } = build({ initialIds: new Set(['g1', 'g2']), selectedIds: new Set(['g2', 'g3']) });
    expect(updates).toEqual({ 'g3/categoryId': 'cat1', 'g1/categoryId': null });
  });
});

describe('applyCategoryUpdates', () => {
  it('não escreve nada quando não há mudanças', async () => {
    await expect(applyCategoryUpdates({ path: 'gifts/mine', updates: {} })).resolves.toBe(0);
    expect(update).not.toHaveBeenCalled();
  });

  it('faz um único update multi-path (atômico) e retorna quantos mudaram', async () => {
    const updates = { 'g1/categoryId': 'c', 'g2/categoryId': null };
    await expect(applyCategoryUpdates({ path: 'gifts/mine', updates })).resolves.toBe(2);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ path: 'gifts/mine' }, updates);
  });

  it('propaga erro do Firebase (o modal fica aberto para tentar de novo)', async () => {
    vi.mocked(update).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'PERMISSION_DENIED' }));
    await expect(applyCategoryUpdates({ path: 'gifts/mine', updates: { 'g1/categoryId': 'c' } })).rejects.toThrow('denied');
  });
});

describe('createGiftCategory', () => {
  it('cria a categoria em giftCats/<tab> com nome e createdAt', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1234);
    await createGiftCategory('hers', 'Games');
    expect(ref).toHaveBeenCalledWith({ __db: true }, 'giftCats/hers');
    expect(push).toHaveBeenCalledWith({ path: 'giftCats/hers' }, { name: 'Games', createdAt: 1234 });
  });
});
