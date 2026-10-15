import { useRovingArrowKeys } from '../hooks/useRovingArrowKeys';
import NewCategoryControl from './NewCategoryControl';

/**
 * Linha de categorias com scroll lateral (setas do teclado, Home/End, toque e roda do mouse).
 * "Todos" fica sempre à esquerda; as demais vêm em ordem alfabética (`categories` já ordenada).
 *
 * - onAddItems (opcional): quando presente, cada categoria ganha um "+" dentro do próprio tubo.
 * - O botão "Nova categoria" fica fora da área rolável, sempre acessível.
 */
export default function CategoryBar({
  categories,
  selectedSet,
  isAll,
  onToggle,
  onClear,
  onCreate,
  onAddItems,
  newPlaceholder,
}) {
  const onKeyDown = useRovingArrowKeys();

  return (
    <div className="cat-bar">
      <div className="cat-bar-row">
        <div className="cat-scroller" role="toolbar" aria-label="Categorias" onKeyDown={onKeyDown}>
          <button
            type="button"
            className={`rest-tag-filter rest-tag-all${isAll ? ' active' : ''}`}
            aria-pressed={isAll}
            onClick={onClear}
          >
            Todos
          </button>
          {categories.map((c) => {
            const active = selectedSet.has(c.id);
            if (!onAddItems) {
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`rest-tag-filter${active ? ' active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onToggle(c.id)}
                >
                  {c.name}
                </button>
              );
            }
            return (
              <span key={c.id} className={`cat-chip${active ? ' active' : ''}`}>
                <button type="button" className="cat-chip-main" aria-pressed={active} onClick={() => onToggle(c.id)}>
                  {c.name}
                </button>
                <button
                  type="button"
                  className="cat-chip-add"
                  aria-label={`Escolher presentes da categoria ${c.name}`}
                  title="Escolher presentes"
                  onClick={() => onAddItems(c)}
                >
                  +
                </button>
              </span>
            );
          })}
        </div>
        <NewCategoryControl existing={categories} onCreate={onCreate} placeholder={newPlaceholder} />
      </div>
    </div>
  );
}
