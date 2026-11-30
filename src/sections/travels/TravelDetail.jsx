import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ref, remove } from 'firebase/database';
import { db } from '../../firebase/firebase';
import { TRAVEL_CATS, useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import CollapsibleAdd from '../../components/CollapsibleAdd';
import { getCatItems } from './catHelpers';
import DestEditor from './DestEditor';
import TravelItemCard from './TravelItemCard';
import CulinariaPanel from './panels/CulinariaPanel';
import PasseiosPanel from './panels/PasseiosPanel';
import HospedagemPanel from './panels/HospedagemPanel';
import DicasPanel from './panels/DicasPanel';

// Leaflet é pesado — só carrega quando o mapa da viagem é aberto pela primeira vez.
const TravelMap = lazy(() => import('./TravelMap'));

const ADD_LABELS = {
  culinaria: 'Adicionar comida',
  passeios: 'Adicionar passeio',
  hospedagem: 'Adicionar hospedagem',
  dicas: 'Adicionar dica',
};

const PANELS = {
  culinaria: CulinariaPanel,
  passeios: PasseiosPanel,
  hospedagem: HospedagemPanel,
  dicas: DicasPanel,
};

export default function TravelDetail({ travelKey, dest, onBack }) {
  const { shareRequest } = useApp();
  const showToast = useToast();
  const [activeCat, setActiveCat] = useState('culinaria');
  const [editingDest, setEditingDest] = useState(false);
  const [mapVisible, setMapVisible] = useState(false);
  const [mapEverOpened, setMapEverOpened] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Link compartilhado para esta viagem: vai para a categoria certa com o formulário aberto
  // (o painel preenche os campos e consome o pedido).
  useEffect(() => {
    if (shareRequest?.section !== 'travels' || shareRequest.travelKey !== travelKey) return;
    if (PANELS[shareRequest.cat]) {
      setActiveCat(shareRequest.cat);
      setAddOpen(true);
    }
  }, [shareRequest, travelKey]);

  const items = useMemo(
    () => Object.entries(getCatItems(dest, activeCat)).sort((a, b) => (a[1].addedAt || 0) - (b[1].addedAt || 0)),
    [dest, activeCat]
  );

  function changeCat(key) {
    setActiveCat(key);
    setAddOpen(false);
  }

  async function handleDeleteDest() {
    const msg = dest?.name
      ? `Tem certeza que deseja remover a viagem "${dest.name}"?\n\nIsso removerá tudo que está dentro e não poderá ser desfeito.`
      : 'Remover este destino e tudo o que está dentro? Essa ação não poderá ser desfeita.';
    if (!confirm(msg)) return;
    try {
      await remove(ref(db, `travels/${travelKey}`));
      showToast('Destino removido.');
      onBack();
    } catch {
      showToast('Erro ao remover.');
    }
  }

  const Panel = PANELS[activeCat];

  return (
    <div className="travels-detail-wrap">
      {/* Voltar sozinho à esquerda; ações do destino à direita. */}
      <div className="travel-detail-top">
        <button type="button" className="travel-back-btn" onClick={onBack}>← Voltar</button>
        <div className="travel-detail-actions">
          <button type="button" className={`travel-edit-btn${editingDest ? ' active' : ''}`} aria-pressed={editingDest} onClick={() => setEditingDest((v) => !v)}>✏️ Editar</button>
          <button type="button" className="travel-delete-btn" onClick={handleDeleteDest}>🗑️ Remover</button>
        </div>
      </div>

      <div className="travel-detail-hero">
        {dest.image ? <img className="travel-hero-img" src={dest.image} alt="" /> : <div className="travel-hero-placeholder">✈️</div>}
        <div className="travel-hero-name">{dest.name}</div>
      </div>

      {editingDest && <DestEditor travelKey={travelKey} dest={dest} onClose={() => setEditingDest(false)} />}

      <div className="travel-cat-tabs">
        {TRAVEL_CATS.map((c) => (
          <button key={c.key} type="button" className={`travel-cat-tab${activeCat === c.key ? ' active' : ''}`} aria-pressed={activeCat === c.key} onClick={() => changeCat(c.key)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="travel-map-toggle-row">
        <button
          type="button"
          className={`map-toggle-btn${mapVisible ? ' active' : ''}`}
          aria-pressed={mapVisible}
          onClick={() => { setMapVisible((v) => !v); setMapEverOpened(true); }}
        >
          🗺️ {mapVisible ? 'Fechar mapa' : 'Mapa da viagem'}
        </button>
      </div>

      {mapEverOpened && (
        <Suspense fallback={null}>
          <TravelMap dest={dest} visible={mapVisible} />
        </Suspense>
      )}

      <div className="travel-detail-body">
        <CollapsibleAdd open={addOpen} onToggle={() => setAddOpen((v) => !v)} label={ADD_LABELS[activeCat]}>
          <div className="travel-add-panel">
            <Panel travelKey={travelKey} onAdded={() => setAddOpen(false)} />
          </div>
        </CollapsibleAdd>
        <div className="travel-items-list">
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: '2rem 0' }}>
              <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>Nada nesta categoria ainda</p>
            </div>
          ) : (
            items.map(([ik, it]) => (
              <TravelItemCard key={ik} dest={dest} travelKey={travelKey} catKey={activeCat} itemKey={ik} item={it} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
