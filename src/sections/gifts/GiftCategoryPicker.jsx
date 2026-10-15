import { useEffect, useMemo, useRef, useState } from 'react';
import SafeImage from '../../components/SafeImage';
import { sortedCategories } from '../../utils/categories';

/**
 * Modal (<dialog> nativo: foco preso, Esc e backdrop de graça) para escolher quais presentes
 * pertencem à categoria. `onSave(selectedIds)` recebe um Set com as chaves marcadas.
 */
export default function GiftCategoryPicker({ category, gifts, categoriesById, onSave, onCancel }) {
  const dialogRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(
    () => new Set(gifts.filter(([, g]) => g.categoryId === category.id).map(([key]) => key))
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const otherCategoryName = useMemo(() => {
    const names = Object.fromEntries(sortedCategories(categoriesById).map((c) => [c.id, c.name]));
    return (gift) => (gift.categoryId && gift.categoryId !== category.id ? names[gift.categoryId] : null);
  }, [categoriesById, category.id]);

  function toggle(key) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(selected);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="gift-picker"
      aria-labelledby="gift-picker-title"
      onCancel={(e) => { e.preventDefault(); if (!saving) onCancel(); }}
      onClick={(e) => { if (e.target === dialogRef.current && !saving) onCancel(); }}
    >
      <div className="gift-picker-head">
        <h3 id="gift-picker-title">Presentes em “{category.name}”</h3>
        <p>Cada presente tem uma única categoria: marcar um que já tem outra faz ele trocar para esta.</p>
      </div>

      <div className="gift-picker-list">
        {gifts.length === 0 ? (
          <div className="gift-picker-empty">Nenhum presente cadastrado ainda.</div>
        ) : (
          gifts.map(([key, g]) => {
            const other = otherCategoryName(g);
            const checked = selected.has(key);
            return (
              <label key={key} className={`gift-pick${checked ? ' selected' : ''}`}>
                <input type="checkbox" checked={checked} onChange={() => toggle(key)} />
                <SafeImage className="gift-pick-thumb" placeholderClassName="gift-pick-thumb gift-pick-thumb-ph" placeholder="🎁" src={g.image} />
                <div className="gift-pick-text">
                  <div className="gift-pick-title">{g.title || 'Presente'}</div>
                  {other && <div className="gift-pick-note">Atualmente em “{other}”{checked ? ' — será movido' : ''}</div>}
                </div>
              </label>
            );
          })
        )}
      </div>

      <div className="gift-picker-actions">
        <span className="gift-picker-count">{selected.size} selecionado{selected.size === 1 ? '' : 's'}</span>
        <div className="gift-picker-buttons">
          <button type="button" className="editor-cancel" disabled={saving} onClick={onCancel}>Cancelar</button>
          <button type="button" className="editor-save" disabled={saving} onClick={handleSave}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
