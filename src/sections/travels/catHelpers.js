import { TRAVEL_CATS } from '../../context/AppContext';

export function getCatItems(dest, catKey) {
  const cats = dest?.cats || {};
  const cat = cats[catKey] || Object.values(cats).find((c) => c.label === TRAVEL_CATS.find((t) => t.key === catKey)?.label);
  return cat?.items || {};
}

export function resolveCatPath(dest, catKey) {
  if (dest?.cats?.[catKey]) return catKey;
  const label = TRAVEL_CATS.find((c) => c.key === catKey)?.label;
  const found = Object.entries(dest?.cats || {}).find(([, c]) => c.label === label);
  return found ? found[0] : catKey;
}

export function itemDbPath(dest, travelKey, catKey, itemKey) {
  const pathKey = resolveCatPath(dest, catKey);
  return `travels/${travelKey}/cats/${pathKey}/items/${itemKey}`;
}
/** Item de Culinária que aponta para um restaurante da aba Restaurantes. */
export function isRestaurantLink(item) {
  return Boolean(item?.restaurantKey) && (item.type === 'restaurant' || !item.type);
}

/** `{ travelKey: [itemKey, ...] }` das viagens em que o restaurante está vinculado. */
export function restaurantTravelLinks(travelsData, restKey) {
  const links = {};
  Object.entries(travelsData || {}).forEach(([travelKey, dest]) => {
    const itemKeys = Object.entries(getCatItems(dest, 'culinaria'))
      .filter(([, it]) => isRestaurantLink(it) && it.restaurantKey === restKey)
      .map(([ik]) => ik);
    if (itemKeys.length) links[travelKey] = itemKeys;
  });
  return links;
}

/**
 * Caminhos de um `update()` multi-path na raiz que deixam o restaurante vinculado exatamente às
 * viagens de `selectedTravelKeys`: cria o item nas que faltam e apaga (null) os das desmarcadas.
 * `newKey()` gera a chave do item novo (push id); `now` é o addedAt.
 */
export function restaurantLinkUpdates(travelsData, restKey, selectedTravelKeys, newKey, now) {
  const updates = {};
  const current = restaurantTravelLinks(travelsData, restKey);
  const wanted = new Set(selectedTravelKeys.filter((tk) => travelsData?.[tk]));
  Object.entries(current).forEach(([travelKey, itemKeys]) => {
    if (wanted.has(travelKey)) return;
    itemKeys.forEach((ik) => { updates[itemDbPath(travelsData[travelKey], travelKey, 'culinaria', ik)] = null; });
  });
  wanted.forEach((travelKey) => {
    if (current[travelKey]) return;
    const path = itemDbPath(travelsData[travelKey], travelKey, 'culinaria', newKey());
    updates[path] = { type: 'restaurant', restaurantKey: restKey, addedAt: now };
  });
  return updates;
}
