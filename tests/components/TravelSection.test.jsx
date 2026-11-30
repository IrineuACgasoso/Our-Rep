import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn(), remove: vi.fn() }));
// Exportações reais (TRAVEL_CATS) + useApp mockado.
vi.mock('../../src/context/AppContext', async (importOriginal) => ({ ...(await importOriginal()), useApp: vi.fn() }));
vi.mock('../../src/hooks/navstack', () => ({ pushView: vi.fn(), popView: vi.fn() }));
// O mapa real (Leaflet) é testado à parte; aqui só importa se ele está aberto.
vi.mock('../../src/sections/travels/TravelMap', () => ({
  default: ({ visible }) => <div data-testid="travel-map">{visible ? 'mapa aberto' : 'mapa fechado'}</div>,
}));

import { push, ref } from 'firebase/database';
import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import { pushView } from '../../src/hooks/navstack';
import TravelsSection from '../../src/sections/travels/TravelSection';

const travelsData = {
  v1: {
    name: 'Lisboa',
    cats: {
      culinaria: { label: '🍜 Culinária', items: { x1: { type: 'restaurant', restaurantKey: 'r1', addedAt: 1 } } },
      passeios: { label: '🏛️ Passeios', items: { p1: { type: 'tour', name: 'Belém', addedAt: 1 } } },
    },
  },
  v2: { name: 'évora' },
  v3: { name: 'Barcelona' },
};

let app;
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'n1' });
  vi.spyOn(Date, 'now').mockReturnValue(900);
  app = {
    travelsData,
    restaurantsData: { r1: { name: 'Tasca', visited: true } },
    tagsData: {},
    shareRequest: null,
    consumeShareRequest: vi.fn(),
  };
  vi.mocked(useApp).mockImplementation(() => app);
});
afterEach(() => vi.unstubAllGlobals());

const ui = () => <ToastProvider><TravelsSection /></ToastProvider>;
const isHidden = (el) => el.closest('[hidden]') !== null;
const openTrip = (name) => fireEvent.click(screen.getByText(name).closest('.dest-tile'));

describe('Lista de viagens', () => {
  it('ordena os destinos em ordem alfabética (pt-BR, ignorando caixa e acento)', () => {
    const { container } = render(ui());
    expect([...container.querySelectorAll('.dest-tile-name')].map((n) => n.textContent)).toEqual(['Barcelona', 'évora', 'Lisboa']);
  });
});

describe('Detalhe da viagem', () => {
  it('Voltar fica sozinho à esquerda; Editar e Remover à direita, na mesma linha', () => {
    render(ui());
    openTrip('Lisboa');
    const top = document.querySelector('.travel-detail-top');
    expect(top.firstElementChild.textContent).toBe('← Voltar');
    const actions = within(top.querySelector('.travel-detail-actions')).getAllByRole('button').map((b) => b.textContent);
    expect(actions).toEqual(['✏️ Editar', '🗑️ Remover']);
    expect(within(top).queryByText(/Mapa/)).toBeNull();
  });

  it('o botão do mapa vem logo depois das abas de categoria e abre/fecha o mapa', async () => {
    render(ui());
    openTrip('Lisboa');
    const tabs = document.querySelector('.travel-cat-tabs');
    expect(tabs.nextElementSibling.classList.contains('travel-map-toggle-row')).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '🗺️ Mapa da viagem' })));
    expect(await screen.findByText('mapa aberto')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '🗺️ Fechar mapa' }));
    expect(screen.getByText('mapa fechado')).toBeTruthy();
  });

  it('cada categoria tem o formulário recolhido atrás do botão "Adicionar"', () => {
    render(ui());
    openTrip('Lisboa');
    const cases = [
      ['🍜 Culinária', '＋ Adicionar comida', 'Nome da comida *'],
      ['🏛️ Passeios', '＋ Adicionar passeio', 'Nome do passeio *'],
      ['🏨 Hospedagem', '＋ Adicionar hospedagem', 'Nome *'],
      ['💬 Dicas', '＋ Adicionar dica', 'Escreva um comentário ou dica...'],
    ];
    for (const [tab, button, placeholder] of cases) {
      fireEvent.click(screen.getByRole('button', { name: tab }));
      expect(isHidden(screen.getByPlaceholderText(placeholder))).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: button }));
      expect(isHidden(screen.getByPlaceholderText(placeholder))).toBe(false);
    }
  });

  it('salvar um passeio fecha o formulário', async () => {
    render(ui());
    openTrip('Lisboa');
    fireEvent.click(screen.getByRole('button', { name: '🏛️ Passeios' }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Adicionar passeio' }));
    fireEvent.change(screen.getByPlaceholderText('Nome do passeio *'), { target: { value: 'Torre' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Passeio' })));
    expect(push).toHaveBeenCalledWith({ path: 'travels/v1/cats/passeios/items' }, { type: 'tour', name: 'Torre', note: '', link: '', addedAt: 900 });
    expect(isHidden(screen.getByPlaceholderText('Nome do passeio *'))).toBe(true);
  });

  it('Culinária não vincula restaurante: só exibe os vinculados, sem botão de remover', () => {
    render(ui());
    openTrip('Lisboa');
    expect(screen.queryByText('Ir para aba Restaurantes →')).toBeNull();
    expect(screen.queryByText('Vincular selecionado')).toBeNull();
    const linked = screen.getByText('Tasca').closest('.travel-item-card');
    expect(within(linked).queryByRole('button', { name: '✕' })).toBeNull();
    expect(within(linked).getByText('Edite ou desvincule na aba Restaurantes')).toBeTruthy();
  });
});

describe('Link compartilhado para passeio/hospedagem', () => {
  it('abre a viagem na categoria certa com o formulário preenchido (nome e link do Maps)', () => {
    const view = render(ui());
    app = { ...app, shareRequest: { section: 'travels', travelKey: 'v1', cat: 'hospedagem', url: 'https://share.google/abc', title: 'Hotel Avenida' } };
    view.rerender(ui());
    expect(pushView).toHaveBeenCalledWith('travel-detail', expect.any(Function));
    expect(screen.getByRole('button', { name: '🏨 Hospedagem' }).getAttribute('aria-pressed')).toBe('true');
    expect(isHidden(screen.getByPlaceholderText('Nome *'))).toBe(false);
    expect(screen.getByPlaceholderText('Nome *').value).toBe('Hotel Avenida');
    expect(screen.getByPlaceholderText('Link do Google Maps (opcional)').value).toBe('https://share.google/abc');
    expect(app.consumeShareRequest).toHaveBeenCalled();
  });

  it('com a viagem já aberta, não apaga o nome já digitado no passeio', () => {
    const view = render(ui());
    openTrip('Lisboa');
    fireEvent.click(screen.getByRole('button', { name: '🏛️ Passeios' }));
    fireEvent.change(screen.getByPlaceholderText('Nome do passeio *'), { target: { value: 'Rascunho' } });
    app = { ...app, shareRequest: { section: 'travels', travelKey: 'v1', cat: 'passeios', url: 'https://maps.app.goo.gl/x', title: 'Outro' } };
    view.rerender(ui());
    expect(screen.getByPlaceholderText('Nome do passeio *').value).toBe('Rascunho');
    expect(screen.getByPlaceholderText('Link do Google Maps (opcional)').value).toBe('https://maps.app.goo.gl/x');
    expect(pushView).toHaveBeenCalledTimes(1);
  });

  it('salvar o passeio compartilhado grava as coordenadas resolvidas do link curto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ lat: 38.69, lng: -9.21 }) }));
    const view = render(ui());
    app = { ...app, shareRequest: { section: 'travels', travelKey: 'v1', cat: 'passeios', url: 'https://share.google/t', title: 'Torre de Belém' } };
    view.rerender(ui());
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Passeio' })));
    expect(push).toHaveBeenCalledWith({ path: 'travels/v1/cats/passeios/items' }, {
      type: 'tour', name: 'Torre de Belém', note: '', link: 'https://share.google/t', lat: 38.69, lng: -9.21, addedAt: 900,
    });
  });

  it('viagem que não existe mais: avisa e descarta o pedido', () => {
    const view = render(ui());
    app = { ...app, shareRequest: { section: 'travels', travelKey: 'sumiu', cat: 'passeios', url: 'https://a.com', title: '' } };
    view.rerender(ui());
    expect(screen.getByText('Viagem não encontrada.')).toBeTruthy();
    expect(app.consumeShareRequest).toHaveBeenCalled();
    expect(pushView).not.toHaveBeenCalled();
  });
});
