import { ref, push, update } from 'firebase/database';
import { db } from '../../firebase/firebase';

export const GIFT_TABS = ['mine', 'hers'];

/** Cria uma categoria de presentes para a pessoa (aba) informada. */
export function createGiftCategory(tab, name) {
  return push(ref(db, `giftCats/${tab}`), { name, createdAt: Date.now() });
}

/**
 * Calcula o que mudar no banco para a categoria `categoryId`, dado o que o usuário marcou.
 *
 * Diff contra o estado inicial do modal (`initialIds`), e não contra o estado ao vivo:
 * assim só tocamos nos presentes que o usuário realmente alterou, sem sobrescrever mudanças
 * que a outra pessoa tenha feito enquanto o modal estava aberto. Presentes que sumiram nesse
 * meio-tempo (`existingKeys`) são ignorados — escrever `gifts/tab/<key>/categoryId` num nó
 * apagado recriaria um "presente fantasma" só com esse campo.
 *
 * Como cada presente tem categoria única, atribuir `categoryId` já retira a categoria anterior.
 */
export function buildCategoryUpdates({ tab, categoryId, initialIds, selectedIds, existingKeys }) {
  const updates = {};
  for (const key of selectedIds) {
    if (!initialIds.has(key) && existingKeys.has(key)) updates[`${key}/categoryId`] = categoryId;
  }
  for (const key of initialIds) {
    if (!selectedIds.has(key) && existingKeys.has(key)) updates[`${key}/categoryId`] = null;
  }
  return { path: `gifts/${tab}`, updates };
}

/** Aplica todas as mudanças de forma atômica (tudo ou nada). Retorna quantos presentes mudaram. */
export async function applyCategoryUpdates({ path, updates }) {
  const count = Object.keys(updates).length;
  if (count === 0) return 0;
  await update(ref(db, path), updates);
  return count;
}
