import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import CollapsibleAdd from '../../src/components/CollapsibleAdd';

function Harness({ initial = false }) {
  const [open, setOpen] = useState(initial);
  return (
    <CollapsibleAdd open={open} onToggle={() => setOpen((v) => !v)} label="Adicionar coisa">
      <input placeholder="rascunho" />
    </CollapsibleAdd>
  );
}

const toggle = () => document.querySelector('.add-toggle');

describe('CollapsibleAdd', () => {
  it('começa fechado, com o painel escondido e aria-expanded=false', () => {
    render(<Harness />);
    const btn = screen.getByRole('button', { name: '＋ Adicionar coisa' });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    expect(panel.hidden).toBe(true);
    expect(panel.contains(screen.getByPlaceholderText('rascunho'))).toBe(true);
  });

  it('abre e fecha pelo botão, trocando o rótulo', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '＋ Adicionar coisa' }));
    const btn = screen.getByRole('button', { name: '✕ Fechar' });
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(btn.getAttribute('aria-controls')).hidden).toBe(false);
    fireEvent.click(btn);
    expect(screen.getByRole('button', { name: '＋ Adicionar coisa' })).toBeTruthy();
  });

  it('mantém o rascunho ao fechar e reabrir (o conteúdo continua montado)', () => {
    render(<Harness initial />);
    fireEvent.change(screen.getByPlaceholderText('rascunho'), { target: { value: 'meio digitado' } });
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(screen.getByPlaceholderText('rascunho').value).toBe('meio digitado');
  });
});
