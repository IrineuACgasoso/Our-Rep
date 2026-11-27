import { describe, expect, it } from 'vitest';
import { escapeHtml } from '../../../src/utils/escapeHtml';

describe('escapeHtml (popups do Leaflet montados como HTML cru)', () => {
  it('escapa &, <, > e aspas duplas', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)"> & co')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; co'
    );
  });

  it('escapa & antes dos demais (sem escape duplo)', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  it('impede sair de um atributo delimitado por aspas duplas', () => {
    const attr = `<a href="${escapeHtml('https://x.com/" onclick="alert(1)')}">`;
    expect(attr).not.toContain('" onclick="');
  });

  it.each([undefined, null, ''])('retorna vazio para %s', (v) => {
    expect(escapeHtml(v)).toBe('');
  });

  it('converte números para string', () => {
    expect(escapeHtml(42)).toBe('42');
  });
});
