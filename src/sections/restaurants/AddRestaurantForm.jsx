import { useEffect, useId, useMemo, useState } from 'react';
import { ref, push, update } from 'firebase/database';
import { db } from '../../firebase/firebase';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { StarSelector } from '../../components/StarSelector';
import ImageDropzone from '../../components/ImageDropzone';
import { PERSON_LABELS, personFromEmail, friendlyDbError } from '../../utils/utils';
import { sortedCategories } from '../../utils/categories';
import { coordsForSave } from '../../utils/maps';
import { restaurantLinkUpdates } from '../travels/catHelpers';
import TravelLinkPicker from './TravelLinkPicker';

export default function AddRestaurantForm({ tagsData, travels, onAdded, onShareReceived }) {
  const { user, travelsData, shareRequest, consumeShareRequest } = useApp();
  const showToast = useToast();
  const person = personFromEmail(user?.email);

  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [visited, setVisited] = useState(false);
  const [starsCaio, setStarsCaio] = useState(0);
  const [starsClarice, setStarsClarice] = useState(0);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedTravels, setSelectedTravels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const categories = useMemo(() => sortedCategories(tagsData), [tagsData]);
  const statusLabelId = useId();

  // Link vindo da triagem de compartilhamento (ex.: Google Maps manda "Nome do lugar + link").
  // O nome só entra se o campo estiver vazio, para não apagar um rascunho.
  useEffect(() => {
    if (shareRequest?.section !== 'restaurants') return;
    if (shareRequest.url) setLink(shareRequest.url);
    setName((n) => n || shareRequest.title || '');
    setError('');
    onShareReceived?.();
    consumeShareRequest();
  }, [shareRequest, consumeShareRequest, onShareReceived]);

  function toggleTag(k) {
    setSelectedTags((prev) => (prev.includes(k) ? prev.filter((t) => t !== k) : [...prev, k]));
  }

  function toggleTravel(k) {
    setSelectedTravels((prev) => (prev.includes(k) ? prev.filter((t) => t !== k) : [...prev, k]));
  }

  async function handleAdd() {
    if (loading) return;
    setError('');
    const n = name.trim();
    if (!n) { setError('Informe o nome do restaurante.'); return; }
    setLoading(true);
    try {
      const cleanLink = link.trim();
      // Link curto do celular (share.google...) é resolvido agora e as coordenadas vão junto:
      // o mapa não precisa adivinhar o lugar pelo nome depois.
      const { lat, lng } = await coordsForSave(cleanLink);
      const restKey = push(ref(db, 'restaurants')).key;
      const data = {
        name: n,
        link: cleanLink,
        visited,
        starsCaio: visited ? starsCaio : 0,
        starsClarice: visited ? starsClarice : 0,
        note: visited ? note.trim() : '',
        photo: photo || '',
        tags: selectedTags,
        addedAt: Date.now(),
      };
      if (lat !== null) Object.assign(data, { lat, lng });
      // Restaurante + vínculos com viagens num único update atômico: ou salva tudo, ou nada.
      await update(ref(db), {
        [`restaurants/${restKey}`]: data,
        ...restaurantLinkUpdates(travelsData, restKey, selectedTravels, () => push(ref(db, 'travels')).key, Date.now()),
      });
      setName('');
      setLink('');
      setVisited(false);
      setStarsCaio(0);
      setStarsClarice(0);
      setNote('');
      setPhoto('');
      setSelectedTags([]);
      setSelectedTravels([]);
      onAdded?.();
      showToast(selectedTravels.length ? 'Restaurante adicionado e vinculado! ✈️' : 'Restaurante adicionado! 🍽️');
    } catch (err) {
      setError(friendlyDbError(err, 'Erro ao salvar.'));
    }
    setLoading(false);
  }

  return (
    <div className="add-section rest-form">
      <h3>🍽️ Novo restaurante</h3>
      <div className="rest-form-grid">
        <label className="form-field">
          <span className="form-label">Nome *</span>
          <input className="field-inp" type="text" placeholder="Nome do restaurante" value={name}
            onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAdd()} />
        </label>
        <label className="form-field">
          <span className="form-label">Link do Google Maps</span>
          <input className="field-inp" type="url" placeholder="https://maps.app.goo.gl/… (opcional)" value={link}
            onChange={(e) => setLink(e.target.value)} />
        </label>
      </div>

      <div className="form-field">
        <span className="form-label">Categorias</span>
        <div className="editor-tags-wrap">
          {categories.length === 0 ? (
            <span className="form-hint">Sem categorias ainda. Crie uma em “Nova categoria”, abaixo.</span>
          ) : (
            categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`editor-tag-chip${selectedTags.includes(c.id) ? ' selected' : ''}`}
                aria-pressed={selectedTags.includes(c.id)}
                onClick={() => toggleTag(c.id)}
              >
                {c.name}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="form-field">
        <span className="form-label">Viagens</span>
        <TravelLinkPicker travels={travels} selected={selectedTravels} onToggle={toggleTravel} />
      </div>

      <div className="form-field">
        <span className="form-label" id={statusLabelId}>Status</span>
        <div className="seg-toggle" role="group" aria-labelledby={statusLabelId}>
          <button type="button" aria-pressed={!visited} onClick={() => setVisited(false)}>📍 Queremos ir</button>
          <button type="button" aria-pressed={visited} onClick={() => setVisited(true)}>✅ Já fomos</button>
        </div>
      </div>

      {visited && (
        <div className="rest-form-rating">
          <StarSelector
            value={starsCaio}
            onChange={setStarsCaio}
            label={`Nota do ${PERSON_LABELS.caio}${person === 'caio' ? ' (você)' : ''}:`}
          />
          <StarSelector
            value={starsClarice}
            onChange={setStarsClarice}
            label={`Nota da ${PERSON_LABELS.clarice}${person === 'clarice' ? ' (você)' : ''}:`}
          />
          <textarea className="field-inp" rows={2} placeholder="Observações (prato favorito, ambiente, etc.)"
            aria-label="Observações" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      )}

      <div className="form-field">
        <span className="form-label">Foto (opcional)</span>
        <ImageDropzone
          value={photo}
          onChange={setPhoto}
          prompt="📎 Arraste, cole (Ctrl+V) ou clique para adicionar uma foto"
          compact
        />
      </div>

      <div className="err-msg" style={{ display: error ? 'block' : 'none' }}>{error}</div>
      <div className="rest-form-footer">
        <button className="add-btn" disabled={loading} onClick={handleAdd}>
          {loading ? <div className="spinner" /> : '+ Adicionar restaurante'}
        </button>
      </div>
    </div>
  );
}
