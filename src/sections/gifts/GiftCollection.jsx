import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import CategoryBar from '../../components/CategoryBar';
import { useCategoryFilter } from '../../hooks/useCategoryFilter';
import { sortedCategories } from '../../utils/categories';
import { friendlyDbError } from '../../utils/utils';
import GiftCard from './GiftCard';
import GiftCategoryPicker from './GiftCategoryPicker';
import { applyCategoryUpdates, buildCategoryUpdates, createGiftCategory } from './giftCategoryOps';

/**
 * Barra de categorias + grade de presentes de UMA pessoa (`tab`). É montado com `key={tab}`
 * por quem o usa, então o filtro volta para "Todos" ao trocar de pessoa.
 */
export default function GiftCollection({ tab }) {
  const { giftsData, giftCatsData } = useApp();
  const showToast = useToast();
  const [picker, setPicker] = useState(null); // { category, initialIds }

  const gifts = giftsData[tab] || {};
  const catsById = giftCatsData[tab] || {};

  const categories = useMemo(() => sortedCategories(catsById), [catsById]);
  const validIds = useMemo(() => categories.map((c) => c.id), [categories]);
  const filter = useCategoryFilter({ multiple: true, validIds });

  const allEntries = useMemo(
    () => Object.entries(gifts).sort((a, b) => (b[1].addedAt || 0) - (a[1].addedAt || 0)),
    [gifts]
  );
  const entries = useMemo(
    () => (filter.isAll ? allEntries : allEntries.filter(([, g]) => filter.selectedSet.has(g.categoryId))),
    [allEntries, filter.isAll, filter.selectedSet]
  );

  async function handleCreate(name) {
    await createGiftCategory(tab, name);
    showToast(`Categoria "${name}" criada!`);
  }

  function openPicker(category) {
    // Foto do estado no momento da abertura: base do diff ao salvar (ver buildCategoryUpdates).
    const initialIds = new Set(allEntries.filter(([, g]) => g.categoryId === category.id).map(([key]) => key));
    setPicker({ category, initialIds });
  }

  async function handleSavePicker(selectedIds) {
    const { category, initialIds } = picker;
    try {
      const changes = buildCategoryUpdates({
        tab,
        categoryId: category.id,
        initialIds,
        selectedIds,
        existingKeys: new Set(Object.keys(gifts)),
      });
      const changed = await applyCategoryUpdates(changes);
      showToast(changed ? `Categoria "${category.name}" atualizada! ✓` : 'Nada mudou.');
      setPicker(null);
    } catch (err) {
      // Mantém o modal aberto para o usuário tentar de novo sem perder a seleção.
      showToast(friendlyDbError(err, 'Erro ao salvar a categoria.'));
    }
  }

  return (
    <>
      <div className="gift-cats">
        <CategoryBar
          categories={categories}
          selectedSet={filter.selectedSet}
          isAll={filter.isAll}
          onToggle={filter.toggle}
          onClear={filter.clear}
          onCreate={handleCreate}
          onAddItems={openPicker}
          newPlaceholder="Ex: Games"
        />
      </div>

      <div className="gifts-grid">
        {entries.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">{tab === 'mine' ? '💙' : '🩷'}</div>
            {allEntries.length === 0 ? (
              <>
                <p>Nenhum presente ainda</p>
                <span>Toque em “Adicionar presente” para começar!</span>
              </>
            ) : (
              <>
                <p>Nenhum presente nesta seleção</p>
                <span>Use o “+” da categoria para escolher presentes para ela.</span>
              </>
            )}
          </div>
        ) : (
          entries.map(([key, g]) => (
            <GiftCard key={key} giftKey={key} gift={g} activeTab={tab} categoryName={catsById[g.categoryId]?.name} />
          ))
        )}
      </div>

      {picker && (
        <GiftCategoryPicker
          category={picker.category}
          gifts={allEntries}
          categoriesById={catsById}
          onSave={handleSavePicker}
          onCancel={() => setPicker(null)}
        />
      )}
    </>
  );
}
