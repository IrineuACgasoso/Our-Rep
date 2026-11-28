import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('../../src/context/AppContext', () => ({ useApp: vi.fn() }));
vi.mock('../../src/sections/travels/TravelActions', () => ({ linkRestaurantToActiveTravel: vi.fn() }));

import { push, ref } from 'firebase/database';
import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import { linkRestaurantToActiveTravel } from '../../src/sections/travels/TravelActions';
import RestaurantsSection from '../../src/sections/restaurants/RestaurantSection';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'r1' });
  vi.spyOn(Date, 'now').mockReturnValue(900);
});

function appState(overrides = {}) {
  return {
    user: { email: 'x@example.com' },
    restaurantsData: {},
    tagsData: { t1: { name: 'Japonês' } },
    pendingTravelRestaurant: null,
    setPendingTravelRestaurant: vi.fn(),
    travelsData: { v1: { name: 'Lisboa' } },
    setActiveSection: vi.fn(),
    setReopenTravelKey: vi.fn(),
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

  it('abre sozinho quando chega um vínculo pendente com viagem', () => {
    const view = mount();
    expect(isHidden(nameInput())).toBe(true);
    vi.mocked(useApp).mockReturnValue(appState({ pendingTravelRestaurant: { travelKey: 'v1' } }));
    view.rerender(ui());
    expect(isHidden(nameInput())).toBe(false);
    expect(screen.getByText('Lisboa')).toBeTruthy();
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
    expect(push).toHaveBeenCalledWith({ path: 'restaurants' }, {
      name: 'Sushi Bar', link: '', visited: true, starsCaio: 0, starsClarice: 0,
      note: 'Ótimo temaki', photo: '', tags: ['t1'], addedAt: 900,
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
    expect(push.mock.calls[0][1]).toMatchObject({ visited: false, note: '', starsCaio: 0, starsClarice: 0 });
  });

  it('sem nome: mostra erro, não salva e mantém o formulário aberto', async () => {
    mount();
    openForm();
    await submit();
    expect(screen.getByText('Informe o nome do restaurante.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(isHidden(nameInput())).toBe(false);
  });

  it('erro do banco mantém o formulário aberto com o rascunho', async () => {
    vi.mocked(push).mockRejectedValue(Object.assign(new Error('x'), { code: 'PERMISSION_DENIED' }));
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Bistrô' } });
    await submit();
    expect(isHidden(nameInput())).toBe(false);
    expect(nameInput().value).toBe('Bistrô');
  });

  it('com vínculo pendente, salvar vincula o restaurante à viagem', async () => {
    const pending = { travelKey: 'v1' };
    mount({ pendingTravelRestaurant: pending });
    fireEvent.change(nameInput(), { target: { value: 'Tasca' } });
    await submit();
    expect(linkRestaurantToActiveTravel).toHaveBeenCalledWith('r1', pending, expect.any(Function), expect.any(Function), expect.any(Function), expect.any(Function));
  });
});

describe('RestaurantsSection: cards', () => {
  const restaurantsData = { a: { name: 'Bistrô', visited: false, tags: [] } };

  it('editar faz o card ocupar a linha inteira (classe editing)', () => {
    mount({ restaurantsData });
    const card = screen.getByText('Bistrô').closest('.rest-card');
    expect(card.classList.contains('editing')).toBe(false);
    fireEvent.click(within(card).getByRole('button', { name: 'Editar' }));
    expect(card.classList.contains('editing')).toBe(true);
    fireEvent.click(within(card).getByRole('button', { name: 'Cancelar' }));
    expect(card.classList.contains('editing')).toBe(false);
  });

  it('lista vazia: o estado vazio ocupa a grade inteira', () => {
    mount();
    expect(screen.getByText('Nenhum restaurante ainda').closest('.empty-state').style.gridColumn).toBe('1 / -1');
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
