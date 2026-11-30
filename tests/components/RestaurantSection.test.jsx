import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn(), remove: vi.fn() }));
// Exportações reais (TRAVEL_CATS, usado nos caminhos de viagem) + useApp mockado.
vi.mock('../../src/context/AppContext', async (importOriginal) => ({ ...(await importOriginal()), useApp: vi.fn() }));

import { push, ref, update } from 'firebase/database';
import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import RestaurantsSection from '../../src/sections/restaurants/RestaurantSection';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  // push() sem valor só gera a chave (síncrono): 1ª chamada = restaurante, as seguintes = itens de viagem.
  let n = 0;
  vi.mocked(push).mockImplementation(() => ({ key: n++ === 0 ? 'r1' : `i${n - 1}` }));
  vi.mocked(update).mockResolvedValue();
  vi.spyOn(Date, 'now').mockReturnValue(900);
});
afterEach(() => vi.unstubAllGlobals());

function appState(overrides = {}) {
  return {
    user: { email: 'x@example.com' },
    restaurantsData: {},
    tagsData: { t1: { name: 'Japonês' } },
    travelsData: { v1: { name: 'Lisboa' }, v2: { name: 'Évora' } },
    activeSection: 'restaurants',
    ...overrides,
  };
}

const ui = () => <ToastProvider><RestaurantsSection /></ToastProvider>;

function mount(overrides) {
  vi.mocked(useApp).mockReturnValue(appState(overrides));
  return render(ui());
}

const nameInput = () => screen.getByPlaceholderText('Nome do restaurante');
const isHidden = (el) => el.closest('[hidden]') !== null;
const openForm = () => fireEvent.click(screen.getByRole('button', { name: '＋ Adicionar restaurante' }));
const submit = () => act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Adicionar restaurante' })));

describe('RestaurantsSection: formulário recolhível', () => {
  it('o formulário começa escondido e abre pelo botão', () => {
    mount();
    expect(isHidden(nameInput())).toBe(true);
    openForm();
    expect(isHidden(nameInput())).toBe(false);
  });

  it('salva com status "Já fomos", notas e categoria, e fecha o formulário', async () => {
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: '  Sushi Bar ' } });
    // "Japonês" também aparece na barra de filtros: o chip do formulário é o que está dentro dele.
    fireEvent.click(within(nameInput().closest('.rest-form')).getByRole('button', { name: 'Japonês', pressed: false }));
    const status = screen.getByRole('group', { name: 'Status' });
    expect(within(status).getByRole('button', { name: '📍 Queremos ir' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(status).getByRole('button', { name: '✅ Já fomos' }));
    fireEvent.change(screen.getByLabelText('Observações'), { target: { value: 'Ótimo temaki' } });
    await submit();
    expect(update).toHaveBeenCalledWith({ path: undefined }, {
      'restaurants/r1': {
        name: 'Sushi Bar', link: '', visited: true, starsCaio: 0, starsClarice: 0,
        note: 'Ótimo temaki', photo: '', tags: ['t1'], addedAt: 900,
      },
    });
    expect(isHidden(nameInput())).toBe(true);
    expect(nameInput().value).toBe('');
  });

  it('voltar para "Queremos ir" esconde as notas e não salva observação', async () => {
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Bistrô' } });
    fireEvent.click(screen.getByRole('button', { name: '✅ Já fomos' }));
    fireEvent.change(screen.getByLabelText('Observações'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: '📍 Queremos ir' }));
    expect(screen.queryByLabelText('Observações')).toBeNull();
    await submit();
    expect(update.mock.calls[0][1]['restaurants/r1']).toMatchObject({ visited: false, note: '', starsCaio: 0, starsClarice: 0 });
  });

  it('sem nome: mostra erro, não salva e mantém o formulário aberto', async () => {
    mount();
    openForm();
    await submit();
    expect(screen.getByText('Informe o nome do restaurante.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    expect(isHidden(nameInput())).toBe(false);
  });

  it('erro do banco mantém o formulário aberto com o rascunho', async () => {
    vi.mocked(update).mockRejectedValue(Object.assign(new Error('x'), { code: 'PERMISSION_DENIED' }));
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Bistrô' } });
    await submit();
    expect(isHidden(nameInput())).toBe(false);
    expect(nameInput().value).toBe('Bistrô');
  });

  it('vincula às viagens marcadas (chips em ordem alfabética) no mesmo update atômico', async () => {
    mount();
    openForm();
    const form = nameInput().closest('.rest-form');
    const chips = within(form).getAllByRole('button', { name: /^✈️/ });
    expect(chips.map((b) => b.textContent)).toEqual(['✈️ Évora', '✈️ Lisboa']);
    fireEvent.change(nameInput(), { target: { value: 'Tasca' } });
    fireEvent.click(within(form).getByRole('button', { name: '✈️ Lisboa' }));
    await submit();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][1]).toMatchObject({
      'restaurants/r1': { name: 'Tasca' },
      'travels/v1/cats/culinaria/items/i1': { type: 'restaurant', restaurantKey: 'r1', addedAt: 900 },
    });
    expect(Object.keys(update.mock.calls[0][1])).toHaveLength(2);
  });

  it('link curto do Maps (share.google): salva as coordenadas resolvidas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ lat: -8.05, lng: -34.9 }) }));
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Tasca' } });
    fireEvent.change(screen.getByPlaceholderText('https://maps.app.goo.gl/… (opcional)'), { target: { value: 'https://share.google/abc' } });
    await submit();
    expect(update.mock.calls[0][1]['restaurants/r1']).toMatchObject({ link: 'https://share.google/abc', lat: -8.05, lng: -34.9 });
  });

  it('se não der para localizar o link, salva sem coordenadas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Tasca' } });
    fireEvent.change(screen.getByPlaceholderText('https://maps.app.goo.gl/… (opcional)'), { target: { value: 'https://share.google/abc' } });
    await submit();
    expect(update.mock.calls[0][1]['restaurants/r1']).not.toHaveProperty('lat');
  });
});

describe('RestaurantsSection: lista compacta', () => {
  const restaurantsData = {
    a: { name: 'Bistrô', visited: false, tags: ['t1'], link: 'https://maps.google.com/@1.5,2.5,15z', note: 'obs', starsCaio: 0 },
    b: { name: 'Cantina', visited: true, starsCaio: 4.5, starsClarice: 5, tags: [] },
  };
  // Lisboa (v1) já tem o Bistrô vinculado.
  const travelsData = {
    v1: { name: 'Lisboa', cats: { culinaria: { items: { x1: { type: 'restaurant', restaurantKey: 'a' } } } } },
    v2: { name: 'Évora' },
  };
  const card = (name) => screen.getByText(name).closest('.rest-card');

  it('cor do status na linha, sem selo "Já fomos/Queremos ir" visível, tags e notas de cada um', () => {
    mount({ restaurantsData });
    expect(card('Bistrô').classList.contains('is-want')).toBe(true);
    expect(card('Cantina').classList.contains('is-visited')).toBe(true);
    // O status existe só para leitor de tela (sr-only) e no title.
    expect(within(card('Bistrô')).getByText('(Queremos ir)', { exact: false }).className).toBe('sr-only');
    expect(within(card('Bistrô')).getByText('Japonês')).toBeTruthy();
    expect(within(card('Cantina')).getByTitle('Nota do Caio').textContent).toBe('Caio ★ 4,5');
    expect(within(card('Cantina')).getByTitle('Nota da Clarice').textContent).toBe('Clarice ★ 5,0');
    expect(within(card('Bistrô')).queryByText(/obs/)).toBeNull();
  });

  it('Nota abre só status, estrelas e observação (sem categorias)', () => {
    mount({ restaurantsData, travelsData });
    fireEvent.click(within(card('Bistrô')).getByRole('button', { name: 'Nota' }));
    expect(within(card('Bistrô')).getByText('📝 Nota & avaliação')).toBeTruthy();
    expect(within(card('Bistrô')).queryByText('Categorias')).toBeNull();
    expect(within(card('Bistrô')).queryByText('Viagens')).toBeNull();
  });

  it('salvar a nota atualiza só status, estrelas e observação', async () => {
    mount({ restaurantsData, travelsData });
    fireEvent.click(within(card('Bistrô')).getByRole('button', { name: 'Nota' }));
    fireEvent.click(within(card('Bistrô')).getByLabelText('Já fomos'));
    fireEvent.change(within(card('Bistrô')).getByLabelText('Observações'), { target: { value: ' bom ' } });
    await act(async () => fireEvent.click(within(card('Bistrô')).getByRole('button', { name: 'Salvar' })));
    expect(update).toHaveBeenCalledWith({ path: 'restaurants/a' }, { visited: true, starsCaio: 0, starsClarice: 0, note: 'bom' });
  });

  it('Editar mostra categorias e viagens, com as já vinculadas marcadas, e ocupa a linha (editing)', () => {
    mount({ restaurantsData, travelsData });
    const c = card('Bistrô');
    fireEvent.click(within(c).getByRole('button', { name: 'Editar' }));
    expect(c.classList.contains('editing')).toBe(true);
    expect(within(c).getByRole('button', { name: 'Japonês' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(c).getByRole('button', { name: '✈️ Lisboa' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(c).getByRole('button', { name: '✈️ Évora' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(within(c).getByRole('button', { name: 'Cancelar' }));
    expect(c.classList.contains('editing')).toBe(false);
  });

  it('salvar a edição troca os vínculos (desmarca Lisboa, marca Évora) num update atômico', async () => {
    mount({ restaurantsData, travelsData });
    const c = card('Bistrô');
    fireEvent.click(within(c).getByRole('button', { name: 'Editar' }));
    fireEvent.click(within(c).getByRole('button', { name: '✈️ Lisboa' }));
    fireEvent.click(within(c).getByRole('button', { name: '✈️ Évora' }));
    await act(async () => fireEvent.click(within(c).getByRole('button', { name: 'Salvar' })));
    expect(update).toHaveBeenCalledTimes(1);
    const [target, updates] = update.mock.calls[0];
    expect(target).toEqual({ path: undefined });
    expect(updates).toEqual({
      'restaurants/a/name': 'Bistrô',
      'restaurants/a/link': 'https://maps.google.com/@1.5,2.5,15z',
      'restaurants/a/photo': '',
      'restaurants/a/tags': ['t1'],
      // Link sem mudança, mas o item ainda não tinha coordenadas salvas: grava as do link.
      'restaurants/a/lat': 1.5,
      'restaurants/a/lng': 2.5,
      'travels/v1/cats/culinaria/items/x1': null,
      'travels/v2/cats/culinaria/items/r1': { type: 'restaurant', restaurantKey: 'a', addedAt: 900 },
    });
  });

  it('editar com nome vazio avisa e não salva', async () => {
    mount({ restaurantsData, travelsData });
    const c = card('Bistrô');
    fireEvent.click(within(c).getByRole('button', { name: 'Editar' }));
    fireEvent.change(within(c).getByLabelText('Nome'), { target: { value: '  ' } });
    await act(async () => fireEvent.click(within(c).getByRole('button', { name: 'Salvar' })));
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByText('O nome não pode estar vazio.')).toBeTruthy();
  });

  it('remover apaga o restaurante e os vínculos nas viagens', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    mount({ restaurantsData, travelsData });
    await act(async () => fireEvent.click(within(card('Bistrô')).getByRole('button', { name: 'Remover' })));
    expect(update).toHaveBeenCalledWith({ path: undefined }, {
      'restaurants/a': null,
      'travels/v1/cats/culinaria/items/x1': null,
    });
  });

  it('lista vazia: mostra o estado vazio', () => {
    mount();
    expect(screen.getByText('Nenhum restaurante ainda')).toBeTruthy();
  });
});

describe('RestaurantsSection: link compartilhado', () => {
  const linkInput = () => screen.getByPlaceholderText('https://maps.app.goo.gl/… (opcional)');

  it('abre o formulário com nome e link do Google Maps', () => {
    const consumeShareRequest = vi.fn();
    mount({ shareRequest: { section: 'restaurants', url: 'https://maps.app.goo.gl/x', title: 'Tasca' }, consumeShareRequest });
    expect(isHidden(nameInput())).toBe(false);
    expect(nameInput().value).toBe('Tasca');
    expect(linkInput().value).toBe('https://maps.app.goo.gl/x');
    expect(consumeShareRequest).toHaveBeenCalled();
  });

  it('não apaga um nome já digitado; o link é substituído', () => {
    const view = mount({ consumeShareRequest: vi.fn() });
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Meu rascunho' } });
    vi.mocked(useApp).mockReturnValue(appState({
      shareRequest: { section: 'restaurants', url: 'https://maps.app.goo.gl/y', title: 'Outro' },
      consumeShareRequest: vi.fn(),
    }));
    view.rerender(ui());
    expect(nameInput().value).toBe('Meu rascunho');
    expect(linkInput().value).toBe('https://maps.app.goo.gl/y');
  });
});
