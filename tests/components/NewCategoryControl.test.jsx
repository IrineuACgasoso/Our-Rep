import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import NewCategoryControl from '../../src/components/NewCategoryControl';

const existing = [{ id: '1', name: 'Japonês' }];

function setup(onCreate = vi.fn().mockResolvedValue()) {
  render(<NewCategoryControl existing={existing} onCreate={onCreate} />);
  fireEvent.click(screen.getByRole('button', { name: /Nova categoria/ }));
  const input = screen.getByLabelText('Nome da nova categoria');
  return { onCreate, input };
}

describe('NewCategoryControl', () => {
  it('abre o campo ao clicar em "Nova categoria"', () => {
    const { input } = setup();
    expect(input).toBeTruthy();
    expect(input.maxLength).toBe(30);
  });

  it('cria com nome normalizado e fecha o campo', async () => {
    const { onCreate, input } = setup();
    fireEvent.change(input, { target: { value: '  Comida   Árabe ' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'OK' })));
    expect(onCreate).toHaveBeenCalledWith('Comida Árabe');
    expect(screen.queryByLabelText('Nome da nova categoria')).toBeNull();
  });

  it('Enter confirma', async () => {
    const { onCreate, input } = setup();
    fireEvent.change(input, { target: { value: 'Pizza' } });
    await act(async () => fireEvent.keyDown(input, { key: 'Enter' }));
    expect(onCreate).toHaveBeenCalledWith('Pizza');
  });

  it('mostra erro de validação e não chama onCreate para duplicata', async () => {
    const { onCreate, input } = setup();
    fireEvent.change(input, { target: { value: 'japones' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'OK' })));
    expect(screen.getByRole('alert').textContent).toBe('Já existe uma categoria com esse nome.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('limpa o erro ao digitar de novo', async () => {
    const { input } = setup();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'OK' })));
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'a' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mantém o campo aberto com mensagem quando a persistência falha', async () => {
    const { input } = setup(vi.fn().mockRejectedValue(new Error('PERMISSION_DENIED')));
    fireEvent.change(input, { target: { value: 'Pizza' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'OK' })));
    expect(screen.getByRole('alert').textContent).toBe('Não foi possível criar a categoria. Tente novamente.');
    expect(screen.getByLabelText('Nome da nova categoria')).toBeTruthy();
  });

  it('Esc cancela sem criar', () => {
    const { onCreate, input } = setup();
    fireEvent.change(input, { target: { value: 'Pizza' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('Nome da nova categoria')).toBeNull();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
