import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/context/AppContext', () => ({ useApp: vi.fn() }));

import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import ShareTriage from '../../src/components/ShareTriage';
import PasteLinkButton from '../../src/components/PasteLinkButton';

beforeAll(() => {
  // jsdom não implementa <dialog>.showModal.
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
});

let app;
beforeEach(() => {
  vi.clearAllMocks();
  app = { sharedItem: null, routeShare: vi.fn(), dismissShare: vi.fn(), openShare: vi.fn() };
  vi.mocked(useApp).mockImplementation(() => app);
});

afterEach(() => vi.unstubAllGlobals());

describe('ShareTriage', () => {
  it('sem link pendente não renderiza nada', () => {
    const { container } = render(<ShareTriage />);
    expect(container.innerHTML).toBe('');
  });

  it('mostra o título e o domínio e abre como modal', () => {
    app.sharedItem = { url: 'https://www.amazon.com.br/dp/123', title: 'Panela <b>' };
    render(<ShareTriage />);
    const dialog = screen.getByRole('dialog', { name: 'Onde salvar este link?' });
    expect(dialog.hasAttribute('open')).toBe(true);
    // Texto renderizado pelo React, sem virar HTML.
    expect(screen.getByText('Panela <b>')).toBeTruthy();
    expect(screen.getByText('amazon.com.br')).toBeTruthy();
  });

  it('cada botão encaminha para a seção certa', () => {
    app.sharedItem = { url: 'https://a.com/', title: '' };
    render(<ShareTriage />);
    fireEvent.click(screen.getByRole('button', { name: '🎁 Presente do Caio' }));
    fireEvent.click(screen.getByRole('button', { name: '🎁 Presente da Clarice' }));
    fireEvent.click(screen.getByRole('button', { name: '🍽️ Restaurante' }));
    fireEvent.click(screen.getByRole('button', { name: '🍇 Receita' }));
    expect(app.routeShare.mock.calls).toEqual([
      ['gifts', { tab: 'mine' }], ['gifts', { tab: 'hers' }], ['restaurants', undefined], ['recipes', undefined],
    ]);
  });

  it('passeio/hospedagem pedem a viagem (em ordem alfabética) e encaminham com viagem e categoria', () => {
    app.sharedItem = { url: 'https://share.google/abc', title: 'Hotel Avenida' };
    app.travelsData = { v2: { name: 'Lisboa' }, v1: { name: 'Évora' }, v3: { name: 'barcelona' } };
    render(<ShareTriage />);
    fireEvent.click(screen.getByRole('button', { name: '🏨 Hospedagem de viagem' }));
    expect(screen.getByRole('dialog', { name: 'Em qual viagem salvar este hospedagem?' })).toBeTruthy();
    expect(screen.getAllByRole('button').map((b) => b.textContent).slice(0, 3))
      .toEqual(['✈️ barcelona', '✈️ Évora', '✈️ Lisboa']);
    fireEvent.click(screen.getByRole('button', { name: '✈️ Lisboa' }));
    expect(app.routeShare).toHaveBeenCalledWith('travels', { travelKey: 'v2', cat: 'hospedagem' });
  });

  it('no passo da viagem, "← Voltar" retorna às opções; sem viagens avisa', () => {
    app.sharedItem = { url: 'https://share.google/abc', title: 'Museu' };
    app.travelsData = {};
    render(<ShareTriage />);
    fireEvent.click(screen.getByRole('button', { name: '🏛️ Passeio de viagem' }));
    expect(screen.getByText('Nenhuma viagem cadastrada ainda.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Voltar' }));
    expect(screen.getByRole('dialog', { name: 'Onde salvar este link?' })).toBeTruthy();
    expect(app.routeShare).not.toHaveBeenCalled();
  });

  it('Descartar, Esc (cancel) e clique no fundo descartam', () => {
    app.sharedItem = { url: '', title: 'Só texto' };
    render(<ShareTriage />);
    expect(screen.getByText('Sem link, só texto')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    const dialog = screen.getByRole('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    fireEvent.click(dialog);
    expect(app.dismissShare).toHaveBeenCalledTimes(3);
  });
});

describe('PasteLinkButton', () => {
  const mountButton = () => render(<ToastProvider><PasteLinkButton /></ToastProvider>);
  const stubClipboard = (readText) => vi.stubGlobal('navigator', { ...navigator, clipboard: { readText } });
  const click = () => act(async () => fireEvent.click(screen.getByRole('button', { name: '📋 Colar link' })));

  it('link na área de transferência abre a triagem', async () => {
    stubClipboard(vi.fn().mockResolvedValue('Olha essa receita https://tiktok.com/v/1'));
    mountButton();
    await click();
    expect(app.openShare).toHaveBeenCalledWith({ url: 'https://tiktok.com/v/1', title: 'Olha essa receita' });
  });

  it('texto sem link avisa e não abre a triagem', async () => {
    stubClipboard(vi.fn().mockResolvedValue('bom dia'));
    mountButton();
    await click();
    expect(app.openShare).not.toHaveBeenCalled();
    expect(screen.getByText('Nenhum link na área de transferência.')).toBeTruthy();
  });

  it('permissão negada avisa sem quebrar', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('NotAllowedError')));
    mountButton();
    await click();
    expect(app.openShare).not.toHaveBeenCalled();
    expect(screen.getByText('Não consegui ler a área de transferência.')).toBeTruthy();
  });

  it('navegador sem Clipboard API avisa sem quebrar', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    mountButton();
    await click();
    expect(screen.getByText('Não consegui ler a área de transferência.')).toBeTruthy();
  });
});
