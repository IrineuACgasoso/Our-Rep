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

  // BUG conhecido (ver docs/log.md, 2026-11-26): o efeito que carrega a receita em edição
  // depende de `recipesData` inteiro. Qualquer mudança em QUALQUER receita (ex.: a outra
  // pessoa cadastra uma receita) recarrega o rascunho e apaga o que estava sendo digitado.
  // Quando corrigido, trocar `it.fails` por `it`.
  it.fails('não descarta a edição em andamento quando outra receita muda no banco', () => {
    const { rerender } = mount({ editingKey: 'r1', recipesData: { r1: { name: 'Pão' } } });
    fireEvent.change(nameInput(), { target: { value: 'Pão de queijo' } });

    vi.mocked(useApp).mockReturnValue({
      recipesData: { r1: { name: 'Pão' }, r2: { name: 'Bolo' } },
      activeSection: 'recipes',
    });
    rerender(ui({ editingKey: 'r1' }));

    expect(nameInput().value).toBe('Pão de queijo');
  });
});
