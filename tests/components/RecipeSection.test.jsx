import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('../../src/context/AppContext', () => ({ useApp: vi.fn() }));

import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import RecipesSection from '../../src/sections/recipes/RecipeSection';

beforeAll(() => {
  // jsdom não implementa scrollIntoView.
  Element.prototype.scrollIntoView = () => {};
});

describe('RecipesSection: link compartilhado', () => {
  it('com uma receita aberta, fecha o detalhe para o formulário receber o link', () => {
    const state = {
      recipesData: { r1: { name: 'Lasanha', ingredients: [] } },
      activeSection: 'recipes',
      shareRequest: null,
      consumeShareRequest: vi.fn(),
    };
    vi.mocked(useApp).mockImplementation(() => state);
    const ui = () => <ToastProvider><RecipesSection /></ToastProvider>;
    const view = render(ui());
    fireEvent.click(screen.getByText('Lasanha'));
    expect(screen.queryByPlaceholderText('Nome da receita *')).toBeNull();

    state.shareRequest = { section: 'recipes', url: 'https://yt.com/v', title: 'Bolo' };
    view.rerender(ui());
    expect(screen.getByPlaceholderText('Nome da receita *').value).toBe('Bolo');
    expect(state.consumeShareRequest).toHaveBeenCalled();
  });
});
