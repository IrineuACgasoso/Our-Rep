import { useMemo } from 'react';
import { ref, push } from 'firebase/database';
import { db } from '../../firebase/firebase';
import { useToast } from '../../context/ToastContext';
import CategoryBar from '../../components/CategoryBar';
import { sortedCategories } from '../../utils/categories';

/**
 * Filtros de categoria de restaurantes (seleção única). `activeTagFilter` é o id ativo ou null.
 * A UI de barra/scroll/criação é compartilhada com a aba de presentes via <CategoryBar>.
 */
export default function TagFilters({ tagsData, activeTagFilter, onFilterChange }) {
  const showToast = useToast();
  const categories = useMemo(() => sortedCategories(tagsData), [tagsData]);
  const selectedSet = useMemo(() => new Set(activeTagFilter ? [activeTagFilter] : []), [activeTagFilter]);

  async function createCategory(name) {
    await push(ref(db, 'restTags'), { name, createdAt: Date.now() });
    showToast(`Categoria "${name}" criada!`);
  }

  return (
    <CategoryBar
      categories={categories}
      selectedSet={selectedSet}
      isAll={!activeTagFilter}
      onToggle={(id) => onFilterChange(activeTagFilter === id ? null : id)}
      onClear={() => onFilterChange(null)}
      onCreate={createCategory}
    />
  );
}
