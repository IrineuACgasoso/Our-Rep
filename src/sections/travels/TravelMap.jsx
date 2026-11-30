import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import PlacesMap from '../../components/PlacesMap';
import TagFilters from '../restaurants/TagFilters';
import { getCatItems } from './catHelpers';

// O emoji é o mesmo do pino no mapa (PIN_KINDS em PlacesMap), para ligar botão ↔ marcador.
const SELECTORS = [
  { key: 'hospedagem', label: '🏨 Hospedagem' },
  { key: 'passeios', label: '🏛️ Passeios' },
  { key: 'restaurantes', label: '🍽️ Restaurantes' },
];

/** Itens com nome de uma categoria, com o `type` garantido (itens antigos podem não ter). */
function placesOf(dest, catKey, type) {
  return Object.entries(getCatItems(dest, catKey))
    .filter(([, it]) => it.name)
    .map(([k, it]) => [k, it.type ? it : { ...it, type }]);
}

/**
 * Mapa de uma viagem: mostra só o que está cadastrado nela, com seletores combináveis.
 * Fica montado depois da primeira abertura (preserva o mapa), mas os seletores só aparecem
 * com o mapa aberto.
 */
export default function TravelMap({ dest, visible }) {
  const { restaurantsData, tagsData } = useApp();
  const [selected, setSelected] = useState(['hospedagem']);
  const [tagFilter, setTagFilter] = useState(null);

  function toggle(key) {
    setSelected((prev) => {
      if (prev.includes(key)) return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      return [...prev, key];
    });
  }

  const entries = useMemo(() => {
    const result = [];
    if (selected.includes('hospedagem')) result.push(...placesOf(dest, 'hospedagem', 'lodging'));
    if (selected.includes('passeios')) result.push(...placesOf(dest, 'passeios', 'tour'));
    if (selected.includes('restaurantes')) {
      let list = Object.values(getCatItems(dest, 'culinaria'))
        .filter((it) => it.type === 'restaurant' && restaurantsData[it.restaurantKey])
        .map((it) => [it.restaurantKey, restaurantsData[it.restaurantKey]]);
      if (tagFilter) list = list.filter(([, r]) => r.tags?.includes(tagFilter));
      result.push(...list);
    }
    return result;
  }, [dest, selected, tagFilter, restaurantsData]);

  return (
    <div className={`travel-map-wrap${visible ? ' open' : ''}`}>
      {visible && (
        <>
          <div className="travel-cat-tabs travel-map-selectors" role="group" aria-label="O que mostrar no mapa">
            {SELECTORS.map((s) => (
              <button
                key={s.key}
                type="button"
                className={`travel-cat-tab${selected.includes(s.key) ? ' active' : ''}`}
                aria-pressed={selected.includes(s.key)}
                onClick={() => toggle(s.key)}
              >
                {s.label}
              </button>
            ))}
          </div>
          {selected.includes('restaurantes') && (
            <div className="travel-map-tags">
              <TagFilters tagsData={tagsData} activeTagFilter={tagFilter} onFilterChange={setTagFilter} />
            </div>
          )}
        </>
      )}
      <PlacesMap visible={visible} entries={entries} tagsData={tagsData} cityHint={dest?.name || 'Recife'} />
    </div>
  );
}
