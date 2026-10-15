import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Estado de filtro por categorias. Lista vazia = "Todos" (estado padrão).
 *
 * - multiple=false: clicar numa categoria seleciona só ela (clicar de novo volta para "Todos").
 * - multiple=true: categorias se acumulam; ao desmarcar a última, volta para "Todos".
 *
 * `validIds` serve para descartar seleções de categorias que deixaram de existir.
 */
export function useCategoryFilter({ multiple = false, validIds = [] } = {}) {
  const [selected, setSelected] = useState([]);

  const validKey = validIds.join('|');
  useEffect(() => {
    const valid = new Set(validKey ? validKey.split('|') : []);
    setSelected((prev) => {
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [validKey]);

  const toggle = useCallback(
    (id) =>
      setSelected((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        return multiple ? [...prev, id] : [id];
      }),
    [multiple]
  );

  const clear = useCallback(() => setSelected([]), []);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  return { selected, selectedSet, toggle, clear, isAll: selected.length === 0 };
}
