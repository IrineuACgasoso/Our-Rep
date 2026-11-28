import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../src/firebase/firebase', () => ({ db: {} }));
vi.mock('firebase/database', () => ({ ref: vi.fn(), push: vi.fn() }));
vi.mock('../../src/context/AppContext', () => ({ useApp: vi.fn() }));
vi.mock('../../src/sections/gifts/fetchOG', () => ({ fetchOG: vi.fn() }));
// A grade/categorias não fazem parte do que é testado aqui.
vi.mock('../../src/sections/gifts/GiftCollection', () => ({ default: () => null }));
vi.mock('../../src/utils/utils', async (importOriginal) => ({
  ...(await importOriginal()),
  compressImage: vi.fn(),
  getImageFileFromClipboard: vi.fn(),
}));

import { push, ref } from 'firebase/database';
import { useApp } from '../../src/context/AppContext';
import { ToastProvider } from '../../src/context/ToastContext';
import { compressImage, getImageFileFromClipboard } from '../../src/utils/utils';
import GiftsSection from '../../src/sections/gifts/GiftSection';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockImplementation((_db, path) => ({ path }));
  vi.mocked(push).mockResolvedValue({ key: 'g1' });
  vi.spyOn(Date, 'now').mockReturnValue(700);
});

function mount({ activeSection = 'gifts' } = {}) {
  vi.mocked(useApp).mockReturnValue({ giftsData: {}, activeSection });
  return render(<ToastProvider><GiftsSection /></ToastProvider>);
}

const nameInput = () => screen.getByPlaceholderText('Nome do presente (obrigatório se não tiver link)');
const isHidden = (el) => el.closest('[hidden]') !== null;
const openForm = () => fireEvent.click(screen.getByRole('button', { name: '＋ Adicionar presente' }));

describe('GiftsSection: formulário recolhível', () => {
  it('o formulário começa escondido e abre pelo botão', () => {
    mount();
    expect(isHidden(nameInput())).toBe(true);
    openForm();
    expect(isHidden(nameInput())).toBe(false);
  });

  it('salva, fecha o formulário e limpa os campos', async () => {
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Livro' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Adicionar' })));
    expect(push).toHaveBeenCalledWith({ path: 'gifts/mine' }, { url: '', title: 'Livro', image: '', addedAt: 700 });
    expect(isHidden(nameInput())).toBe(true);
    expect(nameInput().value).toBe('');
  });

  it('erro de validação mantém o formulário aberto', async () => {
    mount();
    openForm();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Adicionar' })));
    expect(screen.getByText('Informe um link ou o nome do presente.')).toBeTruthy();
    expect(isHidden(nameInput())).toBe(false);
  });

  it('erro ao salvar mantém o formulário aberto e o rascunho', async () => {
    vi.mocked(push).mockRejectedValue(new Error('PERMISSION_DENIED'));
    mount();
    openForm();
    fireEvent.change(nameInput(), { target: { value: 'Livro' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Adicionar' })));
    expect(screen.getByText('Erro ao salvar.')).toBeTruthy();
    expect(isHidden(nameInput())).toBe(false);
    expect(nameInput().value).toBe('Livro');
  });

  it('colar uma imagem com o formulário fechado abre o formulário com a imagem', async () => {
    vi.mocked(getImageFileFromClipboard).mockReturnValue(new File(['x'], 'a.png', { type: 'image/png' }));
    vi.mocked(compressImage).mockResolvedValue('data:image/jpeg;base64,AAA');
    mount();
    await act(async () => fireEvent.paste(document, { clipboardData: {} }));
    expect(isHidden(nameInput())).toBe(false);
    expect(document.querySelector('.img-preview').getAttribute('src')).toBe('data:image/jpeg;base64,AAA');
  });

  it('colar texto (sem imagem) não abre o formulário', async () => {
    vi.mocked(getImageFileFromClipboard).mockReturnValue(null);
    mount();
    await act(async () => fireEvent.paste(document, { clipboardData: {} }));
    expect(isHidden(nameInput())).toBe(true);
    expect(compressImage).not.toHaveBeenCalled();
  });

  it('com outra aba ativa, colar imagem não abre o formulário de presentes', async () => {
    vi.mocked(getImageFileFromClipboard).mockReturnValue(new File(['x'], 'a.png', { type: 'image/png' }));
    mount({ activeSection: 'recipes' });
    await act(async () => fireEvent.paste(document, { clipboardData: {} }));
    expect(isHidden(nameInput())).toBe(true);
  });
});

describe('GiftsSection: link compartilhado', () => {
  function mountWithShare(shareRequest) {
    const consumeShareRequest = vi.fn();
    vi.mocked(useApp).mockReturnValue({ giftsData: {}, activeSection: 'gifts', shareRequest, consumeShareRequest });
    render(<ToastProvider><GiftsSection /></ToastProvider>);
    return consumeShareRequest;
  }
  const urlInput = () => screen.getByPlaceholderText('Cole o link do presente aqui...');

  it('abre o formulário da pessoa escolhida com link e nome', () => {
    const consume = mountWithShare({ section: 'gifts', tab: 'hers', url: 'https://loja.com/p', title: 'Panela' });
    expect(isHidden(nameInput())).toBe(false);
    expect(urlInput().value).toBe('https://loja.com/p');
    expect(nameInput().value).toBe('Panela');
    expect(screen.getByText('Adicionar presente (Clarice)')).toBeTruthy();
    expect(consume).toHaveBeenCalled();
  });

  it('salvar depois do compartilhamento grava na pessoa escolhida', async () => {
    mountWithShare({ section: 'gifts', tab: 'hers', url: 'https://loja.com/p', title: 'Panela' });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ Adicionar' })));
    expect(push).toHaveBeenCalledWith({ path: 'gifts/hers' }, expect.objectContaining({ url: 'https://loja.com/p', title: 'Panela' }));
  });

  it('pedido de outra seção é ignorado', () => {
    const consume = mountWithShare({ section: 'recipes', url: 'https://a.com/', title: 'X' });
    expect(isHidden(nameInput())).toBe(true);
    expect(consume).not.toHaveBeenCalled();
  });
});
