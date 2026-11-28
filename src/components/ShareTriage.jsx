import { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { domain } from '../utils/utils';

const TARGETS = [
  { section: 'gifts', tab: 'mine', label: '🎁 Presente do Caio' },
  { section: 'gifts', tab: 'hers', label: '🎁 Presente da Clarice' },
  { section: 'restaurants', label: '🍽️ Restaurante' },
  { section: 'recipes', label: '🍇 Receita' },
];

/**
 * Modal de triagem de um link compartilhado: a pessoa escolhe para onde ele vai, e a seção
 * escolhida abre o formulário já preenchido (nada é salvo sem passar pelo formulário).
 * <dialog> nativo pelo mesmo motivo do GiftCategoryPicker: foco preso, Esc/voltar e backdrop.
 */
export default function ShareTriage() {
  const { sharedItem, routeShare, dismissShare } = useApp();
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (sharedItem && dialog && !dialog.open) dialog.showModal();
  }, [sharedItem]);

  if (!sharedItem) return null;

  const host = domain(sharedItem.url);

  return (
    <dialog
      ref={dialogRef}
      className="share-triage"
      aria-labelledby="share-triage-title"
      onCancel={(e) => { e.preventDefault(); dismissShare(); }}
      onClick={(e) => { if (e.target === dialogRef.current) dismissShare(); }}
    >
      <h3 id="share-triage-title">Onde salvar este link?</h3>
      <div className="share-preview">
        {sharedItem.title && <div className="share-preview-title">{sharedItem.title}</div>}
        <div className="share-preview-url">{host || sharedItem.url || 'Sem link, só texto'}</div>
      </div>
      <div className="share-targets">
        {TARGETS.map((t) => (
          <button key={t.label} type="button" className="share-target" onClick={() => routeShare(t.section, t.tab)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="share-footer">
        <button type="button" className="editor-cancel" onClick={dismissShare}>Descartar</button>
      </div>
    </dialog>
  );
}
