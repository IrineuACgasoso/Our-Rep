/** Utilitários puros para categorias (restaurantes e presentes). */

export const CATEGORY_NAME_MAX = 30;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** Normaliza para comparação: sem acentos, sem caixa, sem espaços nas pontas. */
export function normalizeCategoryName(name) {
  return String(name ?? '')
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Comparador alfabético pt-BR (ignora acento e caixa). */
export const compareNames = (a, b) => collator.compare(a, b);

/**
 * Converte o objeto do Firebase `{ id: { name } }` numa lista `[{ id, name, ... }]`
 * ordenada alfabeticamente (pt-BR, ignorando acento e caixa). Entradas inválidas são descartadas.
 */
export function sortedCategories(categoriesById) {
  return Object.entries(categoriesById || {})
    .filter(([, c]) => c && typeof c.name === 'string' && c.name.trim())
    .map(([id, c]) => ({ id, ...c }))
    .sort((a, b) => compareNames(a.name, b.name));
}

/**
 * Valida o nome de uma nova categoria.
 * @returns {{ ok: true, name: string } | { ok: false, error: string }}
 */
export function validateCategoryName(rawName, existing) {
  const name = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, error: 'Informe o nome da categoria.' };
  if (name.length > CATEGORY_NAME_MAX) {
    return { ok: false, error: `O nome pode ter no máximo ${CATEGORY_NAME_MAX} caracteres.` };
  }
  const key = normalizeCategoryName(name);
  if (existing.some((c) => normalizeCategoryName(c.name) === key)) {
    return { ok: false, error: 'Já existe uma categoria com esse nome.' };
  }
  return { ok: true, name };
}
