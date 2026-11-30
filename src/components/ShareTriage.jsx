import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { domain } from '../utils/utils';
import { sortedCategories } from '../utils/categories';

const TARGETS = [
  { section: 'gifts', target: { tab: 'mine' }, label: '🎁 Presente do Caio' },
  { section: 'gifts', target: { tab: 'hers' }, label: '🎁 Presente da Clarice' },
  { section: 'restaurants', label: '🍽️ Restaurante' },
  { section: 'recipes', label: '🍇 Receita' },
  // Viagens pedem um 2º passo: escolher em qual viagem o lugar entra.
  { section: 'travels', cat: 'passeios', label: '🏛️ Passeio de viagem' },
  { section: 'travels', cat: 'hospedagem', label: '🏨 Hospedagem de viagem' },
];

const CAT_LABEL = { passeios: 'passeio', hospedagem: 'hospedagem' };

/**
 * Modal de triagem de um link compartilhado: a pessoa escolhe para onde ele vai, e a seção
 * escolhida abre o formulário já preenchido (nada é salvo sem passar pelo formulário).
 * <dialog> nativo pelo mesmo motivo do GiftCategoryPicker: foco preso, Esc/voltar e backdrop.
 */
export default function ShareTriage() {
  const { sharedItem } = useApp();
  if (!sharedItem) return null;
  // `key`: um link novo começa sempre no 1º passo.
  return <TriageDialog key={`${sharedItem.url}|${sharedItem.title}`} item={sharedItem} />;
}

function TriageDialog({ item }) {
  const { routeShare, dismissShare, travelsData } = useApp();
  const dialogRef = useRef(null);
  const [travelCat, setTravelCat] = useState(null); // null = 1º passo; 'passeios' | 'hospedagem' = escolher viagem
  const travels = useMemo(() => sortedCategories(travelsData), [travelsData]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const host = domain(item.url);

  return (
    <dialog
      ref={dialogRef}
      className="share-triage"
      aria-labelledby="share-triage-title"
      onCancel={(e) => { e.preventDefault(); dismissShare(); }}
      onClick={(e) => { if (e.target === dialogRef.current) dismissShare(); }}
    >
      <h3 id="share-triage-title">
        {travelCat ? `Em qual viagem salvar este ${CAT_LABEL[travelCat]}?` : 'Onde salvar este link?'}
      </h3>
      <div className="share-preview">
        {item.title && <div className="share-preview-title">{item.title}</div>}
        <div className="share-preview-url">{host || item.url || 'Sem link, só texto'}</div>
      </div>

      {travelCat ? (
        travels.length === 0 ? (
          <p className="share-empty">Nenhuma viagem cadastrada ainda.</p>
        ) : (
          <div className="share-targets share-travels">
            {travels.map((t) => (
              <button key={t.id} type="button" className="share-target" onClick={() => routeShare('travels', { travelKey: t.id, cat: travelCat })}>
                ✈️ {t.name}
              </button>
            ))}
          </div>
        )
      ) : (
        <div className="share-targets">
          {TARGETS.map((t) => (
            <button
              key={t.label}
              type="button"
              className="share-target"
              onClick={() => (t.cat ? setTravelCat(t.cat) : routeShare(t.section, t.target))}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="share-footer">
        {travelCat && <button type="button" className="editor-cancel" onClick={() => setTravelCat(null)}>← Voltar</button>}
        <button type="button" className="editor-cancel" onClick={dismissShare}>Descartar</button>
      </div>
    </dialog>
  );
}
