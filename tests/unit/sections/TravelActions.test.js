import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn() }));

import { push, ref } from 'firebase/database';
import { linkRestaurantToActiveTravel } from '../../../src/sections/travels/TravelActions';

function callbacks() {
  return {
    setPending: vi.fn(),
    setActiveSection: vi.fn(),
    showToast: vi.fn(),
    setReopen: vi.fn(),
  };
}

const run = (pending, cb) =>
  linkRestaurantToActiveTravel('rest1', pending, cb.setPending, cb.setActiveSection, cb.showToast, cb.setReopen);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'item1' });
});

describe('linkRestaurantToActiveTravel', () => {
  it('sem viagem pendente não faz nada', async () => {
    const cb = callbacks();
    await expect(run(null, cb)).resolves.toBe(false);
    await expect(run({}, cb)).resolves.toBe(false);
    expect(push).not.toHaveBeenCalled();
    expect(cb.setActiveSection).not.toHaveBeenCalled();
  });

  it('vincula o restaurante na culinária da viagem e volta para a viagem', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(99);
    const cb = callbacks();
    await expect(run({ travelKey: 't1' }, cb)).resolves.toBe(true);

    expect(push).toHaveBeenCalledWith(
      { path: 'travels/t1/cats/culinaria/items' },
      { type: 'restaurant', restaurantKey: 'rest1', addedAt: 99 }
    );
    expect(cb.setPending).toHaveBeenCalledWith(null);
    expect(cb.setReopen).toHaveBeenCalledWith('t1');
    expect(cb.setActiveSection).toHaveBeenCalledWith('travels');
    expect(cb.showToast).toHaveBeenCalledWith('Restaurante vinculado à viagem! ✈️');
  });

  it('setReopenTravelKey é opcional', async () => {
    await expect(
      linkRestaurantToActiveTravel('r', { travelKey: 't' }, vi.fn(), vi.fn(), vi.fn())
    ).resolves.toBe(true);
  });

  it('em falha, avisa que o restaurante foi salvo mas não vinculado e mantém o vínculo pendente', async () => {
    vi.mocked(push).mockRejectedValueOnce(new Error('net'));
    const cb = callbacks();
    await expect(run({ travelKey: 't1' }, cb)).resolves.toBe(false);
    expect(cb.showToast).toHaveBeenCalledWith('Restaurante salvo, mas falhou ao vincular à viagem.');
    expect(cb.setPending).not.toHaveBeenCalled();
    expect(cb.setActiveSection).not.toHaveBeenCalled();
  });
});
