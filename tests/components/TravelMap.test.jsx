import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn() }));
vi.mock('../../src/context/AppContext', async (importOriginal) => ({ ...(await importOriginal()), useApp: vi.fn() }));
// PlacesMap real (Leaflet) tem teste próprio: aqui só interessa o que chega nele.
const placesMap = vi.hoisted(() => vi.fn(() => null));
vi.mock('../../src/components/PlacesMap', () => ({ default: placesMap }));

import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import TravelMap from '../../src/sections/travels/TravelMap';

const dest = {
  name: 'Lisboa',
  cats: {
    hospedagem: { items: { h1: { name: 'Hotel' } } }, // item antigo, sem type
    passeios: { items: { p1: { type: 'tour', name: 'Belém' } } },
    culinaria: { items: { c1: { type: 'restaurant', restaurantKey: 'r1' } } },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useApp).mockReturnValue({ restaurantsData: { r1: { name: 'Tasca', visited: true } }, tagsData: {} });
});

const mount = (visible) => render(<ToastProvider><TravelMap dest={dest} visible={visible} /></ToastProvider>);
const lastEntries = () => placesMap.mock.calls.at(-1)[0].entries;

describe('TravelMap', () => {
  it('com o mapa fechado, os seletores não aparecem', () => {
    const view = mount(false);
    expect(screen.queryByRole('button', { name: '🏨 Hospedagem' })).toBeNull();
    view.rerender(<ToastProvider><TravelMap dest={dest} visible /></ToastProvider>);
    expect(screen.getByRole('button', { name: '🏨 Hospedagem' })).toBeTruthy();
    view.rerender(<ToastProvider><TravelMap dest={dest} visible={false} /></ToastProvider>);
    expect(screen.queryByRole('button', { name: '🏨 Hospedagem' })).toBeNull();
  });

  it('marca o tipo de cada lugar para o pino (hospedagem antiga sem type vira lodging)', () => {
    mount(true);
    fireEvent.click(screen.getByRole('button', { name: '🏛️ Passeios' }));
    fireEvent.click(screen.getByRole('button', { name: '🍽️ Restaurantes' }));
    expect(lastEntries()).toEqual([
      ['h1', { name: 'Hotel', type: 'lodging' }],
      ['p1', { type: 'tour', name: 'Belém' }],
      ['r1', { name: 'Tasca', visited: true }],
    ]);
  });

  it('não deixa desmarcar o último seletor', () => {
    mount(true);
    fireEvent.click(screen.getByRole('button', { name: '🏨 Hospedagem' }));
    expect(screen.getByRole('button', { name: '🏨 Hospedagem' }).getAttribute('aria-pressed')).toBe('true');
  });
});
