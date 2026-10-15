import { useRef, useState } from 'react';
import { validateCategoryName, CATEGORY_NAME_MAX } from '../utils/categories';

/**
 * Botão "Nova categoria" + campo inline. A persistência é responsabilidade de quem usa
 * (`onCreate(name)` deve retornar uma Promise); aqui ficam só UI e validação.
 */
export default function NewCategoryControl({ existing, onCreate, placeholder = 'Ex: Japonês' }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const triggerRef = useRef(null);

  function close() {
    setOpen(false);
    setName('');
    setError('');
    triggerRef.current?.focus();
  }

  async function confirm() {
    if (saving) return;
    const result = validateCategoryName(name, existing);
    if (!result.ok) { setError(result.error); return; }
    setSaving(true);
    try {
      await onCreate(result.name);
      close();
    } catch {
      setError('Não foi possível criar a categoria. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') { e.preventDefault(); confirm(); }
    else if (e.key === 'Escape') close();
  }

  return (
    <div className="new-cat">
      <button ref={triggerRef} type="button" className="rest-tag-add" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        ＋ Nova categoria
      </button>
      {open && (
        <div className="new-tag-wrap">
          <input
            className="new-tag-inp"
            autoFocus
            maxLength={CATEGORY_NAME_MAX}
            placeholder={placeholder}
            aria-label="Nome da nova categoria"
            aria-invalid={Boolean(error)}
            value={name}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="new-tag-confirm" disabled={saving} onClick={confirm}>OK</button>
          <button type="button" className="new-tag-cancel" aria-label="Cancelar" onClick={close}>✕</button>
        </div>
      )}
      {open && error && <div className="new-cat-error" role="alert">{error}</div>}
    </div>
  );
}
