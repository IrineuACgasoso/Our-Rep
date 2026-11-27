import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compressImage,
  domain,
  formatStars,
  friendlyDbError,
  getImageFileFromClipboard,
  getImageUrlFromClipboardText,
  personFromEmail,
  safeExternalUrl,
} from '../../../src/utils/utils';

describe('safeExternalUrl (proteção contra self-XSS em links)', () => {
  it.each([
    ['https://example.com/a?b=1', 'https://example.com/a?b=1'],
    ['http://example.com', 'http://example.com/'],
  ])('aceita http(s): %s', (input, expected) => {
    expect(safeExternalUrl(input)).toBe(expected);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    '  javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'ftp://example.com',
  ])('bloqueia esquema perigoso/não-http: %s', (input) => {
    expect(safeExternalUrl(input)).toBe('');
  });

  it.each([undefined, null, ''])('retorna vazio para entrada vazia (%s)', (input) => {
    expect(safeExternalUrl(input)).toBe('');
  });
});

describe('domain', () => {
  it('extrai o hostname sem "www."', () => {
    expect(domain('https://www.amazon.com.br/produto/123')).toBe('amazon.com.br');
  });

  it('mantém subdomínios diferentes de www', () => {
    expect(domain('https://loja.exemplo.com/x')).toBe('loja.exemplo.com');
  });

  it('retorna vazio para URL inválida', () => {
    expect(domain('não é url')).toBe('');
    expect(domain(undefined)).toBe('');
  });
});

describe('formatStars', () => {
  it('formata inteiros com ".0"', () => {
    expect(formatStars(4)).toBe('4.0');
    expect(formatStars(0)).toBe('0.0');
  });

  it('mantém meias notas', () => {
    expect(formatStars(3.5)).toBe('3.5');
  });
});

describe('personFromEmail', () => {
  it('mapeia o e-mail da Clarice para "clarice"', () => {
    expect(personFromEmail('clarifloralmeida@gmail.com')).toBe('clarice');
  });

  it('qualquer outro e-mail (ou ausente) cai em "caio"', () => {
    expect(personFromEmail('caioac2006@gmail.com')).toBe('caio');
    expect(personFromEmail('cac@cin.ufpe.br')).toBe('caio');
    expect(personFromEmail(undefined)).toBe('caio');
  });
});

describe('friendlyDbError', () => {
  it('traduz PERMISSION_DENIED para a dica de verificar e-mail', () => {
    expect(friendlyDbError({ code: 'PERMISSION_DENIED' })).toBe('Confirme seu e-mail para ter acesso.');
  });

  it('usa o fallback padrão ou informado para outros erros', () => {
    expect(friendlyDbError(new Error('x'))).toBe('Erro ao salvar.');
    expect(friendlyDbError(undefined, 'Erro.')).toBe('Erro.');
  });
});

describe('getImageFileFromClipboard', () => {
  it('retorna o primeiro item de imagem', () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const data = {
      items: [
        { type: 'text/plain', getAsFile: () => null },
        { type: 'image/png', getAsFile: () => file },
      ],
    };
    expect(getImageFileFromClipboard(data)).toBe(file);
  });

  it('retorna null sem imagem ou sem clipboardData', () => {
    expect(getImageFileFromClipboard({ items: [{ type: 'text/plain' }] })).toBeNull();
    expect(getImageFileFromClipboard(null)).toBeNull();
  });
});

describe('getImageUrlFromClipboardText', () => {
  const clip = (text) => ({ getData: () => text });

  it.each([
    'https://site.com/foto.JPG',
    'http://site.com/a/b.webp',
    '  https://site.com/x.png  ',
    'data:image/png;base64,AAAA',
  ])('aceita URL/data URI de imagem: %s', (text) => {
    expect(getImageUrlFromClipboardText(clip(text))).toBe(text.trim());
  });

  it.each(['https://site.com/pagina', 'javascript:alert(1)//.png', 'texto qualquer', ''])(
    'rejeita texto que não é imagem: "%s"',
    (text) => {
      expect(getImageUrlFromClipboardText(clip(text))).toBeNull();
    }
  );

  it('retorna null sem clipboardData', () => {
    expect(getImageUrlFromClipboardText(null)).toBeNull();
  });
});

describe('compressImage', () => {
  // jsdom não decodifica imagens nem tem canvas: simulamos Image e <canvas> para validar
  // a regra de redimensionamento e os parâmetros de saída.
  function setup({ width, height, failLoad = false }) {
    class FakeImage {
      set src(_v) {
        this.width = width;
        this.height = height;
        setTimeout(() => (failLoad ? this.onerror(new Error('decode')) : this.onload()), 0);
      }
    }
    vi.stubGlobal('Image', FakeImage);

    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toDataURL: vi.fn(() => 'data:image/jpeg;base64,OUT'),
    };
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => (tag === 'canvas' ? canvas : realCreate(tag)));
    return canvas;
  }

  afterEach(() => vi.unstubAllGlobals());

  const file = () => new File(['x'], 'a.png', { type: 'image/png' });

  it('reduz para maxW mantendo a proporção e exporta JPEG com a qualidade padrão', async () => {
    const canvas = setup({ width: 1200, height: 800 });
    await expect(compressImage(file())).resolves.toBe('data:image/jpeg;base64,OUT');
    expect(canvas.width).toBe(600);
    expect(canvas.height).toBe(400);
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/jpeg', 0.75);
  });

  it('não amplia imagens menores que maxW', async () => {
    const canvas = setup({ width: 300, height: 500 });
    await compressImage(file());
    expect(canvas.width).toBe(300);
    expect(canvas.height).toBe(500);
  });

  it('respeita maxW e quality customizados', async () => {
    const canvas = setup({ width: 1000, height: 333 });
    await compressImage(file(), 200, 0.5);
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(67);
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/jpeg', 0.5);
  });

  it('rejeita quando a imagem não decodifica', async () => {
    setup({ width: 10, height: 10, failLoad: true });
    await expect(compressImage(file())).rejects.toThrow('decode');
  });
});
