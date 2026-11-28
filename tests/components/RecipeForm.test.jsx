import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn() }));
vi.mock('../../src/context/AppContext', () => ({ useApp: vi.fn() }));

import { push, ref, update } from 'firebase/database';
import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import RecipeForm from '../../src/sections/recipes/RecipeForm';

beforeAll(() => {
  // jsdom não implementa scrollIntoView (usado ao entrar em modo de edição).
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'new' });
  vi.mocked(update).mockResolvedValue();
  vi.spyOn(Date, 'now').mockReturnValue(500);
});

function ui(props) {
  return (
    <ToastProvider>
      <RecipeForm onDoneEditing={() => {}} {...props} />
    </ToastProvider>
  );
}

function mount({ recipesData = {}, editingKey = null, onDoneEditing = vi.fn() } = {}) {
  vi.mocked(useApp).mockReturnValue({ recipesData, activeSection: 'recipes' });
  const view = render(ui({ editingKey, onDoneEditing }));
  return { ...view, onDoneEditing };
}

function setRecipes(recipesData) {
  vi.mocked(useApp).mockReturnValue({ recipesData, activeSection: 'recipes' });
}

const nameInput = () => screen.getByPlaceholderText('Nome da receita *');
const save = () => act(async () => fireEvent.click(screen.getByRole('button', { name: /Salvar/ })));

function addChip(placeholderRe, value) {
  const input = screen.getByPlaceholderText(placeholderRe);
  fireEvent.change(input, { target: { value } });
  fireEvent.submit(input.closest('form'));
}

describe('RecipeForm', () => {
  it('exige nome', async () => {
    mount();
    await save();
    expect(screen.getByText('Informe o nome da receita.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it('cria receita nova com campos aparados, chips e addedAt', async () => {
    mount();
    fireEvent.change(nameInput(), { target: { value: '  Bolo  ' } });
    addChip(/^Ingrediente/, ' ovo ');
    addChip(/^Ingrediente/, '   '); // chip vazio é ignorado
    addChip(/^Link do vídeo/, 'https://youtu.be/x');
    fireEvent.change(screen.getByPlaceholderText('Modo de preparo (opcional)'), { target: { value: ' misture ' } });
    await save();

    expect(push).toHaveBeenCalledWith(
      { path: 'recipes' },
      { name: 'Bolo', ingredients: ['ovo'], instructions: 'misture', links: ['https://youtu.be/x'], image: '', addedAt: 500 }
    );
    expect(nameInput().value).toBe('');
  });

  it('edição carrega a receita, normaliza `link` legado em `links` e preserva addedAt', async () => {
    const { onDoneEditing } = mount({
      editingKey: 'r1',
      recipesData: { r1: { name: 'Pão', link: 'https://old.com', addedAt: 7 } },
    });
    expect(nameInput().value).toBe('Pão');
    await save();
    expect(update).toHaveBeenCalledWith(
      { path: 'recipes/r1' },
      { name: 'Pão', ingredients: [], instructions: '', links: ['https://old.com'], image: '', addedAt: 7 }
    );
    expect(onDoneEditing).toHaveBeenCalled();
  });

  it('mostra erro e mantém o rascunho quando o Firebase falha', async () => {
    vi.mocked(push).mockRejectedValueOnce(new Error('net'));
    mount();
    fireEvent.change(nameInput(), { target: { value: 'Bolo' } });
    await save();
    expect(screen.getByText('Erro ao salvar.')).toBeTruthy();
    expect(nameInput().value).toBe('Bolo');
  });

  // Regressão do bug de 2026-11-26 (docs/log.md): qualquer mudança em `recipesData` recarregava
  // o rascunho e apagava o que estava sendo digitado.
  it('não descarta a edição em andamento quando outra receita muda no banco', () => {
    const { rerender } = mount({ editingKey: 'r1', recipesData: { r1: { name: 'Pão' } } });
    fireEvent.change(nameInput(), { target: { value: 'Pão de queijo' } });

    setRecipes({ r1: { name: 'Pão' }, r2: { name: 'Bolo' } });
    rerender(ui({ editingKey: 'r1' }));

    expect(nameInput().value).toBe('Pão de queijo');
  });

  it('carrega a receita quando os dados chegam depois de entrar em edição', () => {
    const { rerender } = mount({ editingKey: 'r1', recipesData: {} });
    expect(nameInput().value).toBe('');

    setRecipes({ r1: { name: 'Pão' } });
    rerender(ui({ editingKey: 'r1' }));
    expect(nameInput().value).toBe('Pão');
  });

  it('trocar de receita em edição carrega a nova', () => {
    const data = { r1: { name: 'Pão' }, r2: { name: 'Bolo' } };
    const { rerender } = mount({ editingKey: 'r1', recipesData: data });
    rerender(ui({ editingKey: 'r2' }));
    expect(nameInput().value).toBe('Bolo');
  });

  it('editar de novo a mesma receita depois de cancelar recarrega os dados do banco', () => {
    const data = { r1: { name: 'Pão' } };
    const { rerender } = mount({ editingKey: 'r1', recipesData: data });
    fireEvent.change(nameInput(), { target: { value: 'rascunho descartado' } });
    rerender(ui({ editingKey: null }));
    rerender(ui({ editingKey: 'r1' }));
    expect(nameInput().value).toBe('Pão');
  });
});

describe('RecipeForm: link compartilhado', () => {
  function mountWithShare(shareRequest, recipesData = {}) {
    const consumeShareRequest = vi.fn();
    vi.mocked(useApp).mockReturnValue({ recipesData, activeSection: 'recipes', shareRequest, consumeShareRequest });
    render(ui({ editingKey: null }));
    return consumeShareRequest;
  }

  it('preenche o nome e adiciona o link ao rascunho', async () => {
    const consume = mountWithShare({ section: 'recipes', url: 'https://tiktok.com/v/1', title: 'Bolo' });
    expect(nameInput().value).toBe('Bolo');
    expect(screen.getByText('https://tiktok.com/v/1')).toBeTruthy();
    expect(consume).toHaveBeenCalled();
    await save();
    expect(push).toHaveBeenCalledWith({ path: 'recipes' }, expect.objectContaining({ name: 'Bolo', links: ['https://tiktok.com/v/1'] }));
  });

  it('pedido sem link só preenche o nome', () => {
    mountWithShare({ section: 'recipes', url: '', title: 'Pudim' });
    expect(nameInput().value).toBe('Pudim');
  });
});
