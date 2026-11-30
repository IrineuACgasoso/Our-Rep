import { useMemo, useState } from 'react';
import { ref, push, update } from 'firebase/database';
import { db } from '../../firebase/firebase';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { StarSelector } from '../../components/StarSelector';
import ImageDropzone from '../../components/ImageDropzone';
import { PERSON_LABELS, personFromEmail, friendlyDbError, safeExternalUrl, formatStars } from '../../utils/utils';
import { sortedCategories, compareNames } from '../../utils/categories';
import { coordsForSave, storedCoords } from '../../utils/maps';
import { restaurantLinkUpdates, restaurantTravelLinks } from '../travels/catHelpers';
import TravelLinkPicker from './TravelLinkPicker';

/**
 * Linha compacta de restaurante: nome na cor do status (verde = já fomos, laranja = queremos ir,
 * as mesmas cores dos pinos do mapa), categorias e as notas de cada um.
 * "Nota" edita status, estrelas e observação; "Editar" edita nome, link, foto, categorias e viagens.
 */
export default function RestaurantCard({ restKey, rest, tagsData, travels }) {
  const { user, travelsData } = useApp();
  const showToast = useToast();
  const person = personFromEmail(user?.email);
  const [editorMode, setEditorMode] = useState(null); // null | 'note' | 'edit'
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [visited, setVisited] = useState(false);
  const [starsCaio, setStarsCaio] = useState(0);
  const [starsClarice, setStarsClarice] = useState(0);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedTravels, setSelectedTravels] = useState([]);
  const categories = useMemo(() => sortedCategories(tagsData), [tagsData]);

  function openEditor(mode) {
    if (editorMode === mode) { setEditorMode(null); return; }
    setName(rest.name || '');
    setLink(rest.link || '');
    setVisited(rest.visited || false);
    setStarsCaio(rest.starsCaio || 0);
    setStarsClarice(rest.starsClarice || 0);
    setNote(rest.note || '');
    setPhoto(rest.photo || '');
    setSelectedTags(rest.tags || []);
    setSelectedTravels(Object.keys(restaurantTravelLinks(travelsData, restKey)));
    setEditorMode(mode);
  }

  const toggleIn = (setter) => (k) => setter((prev) => (prev.includes(k) ? prev.filter((t) => t !== k) : [...prev, k]));

  async function saveNote() {
    await update(ref(db, `restaurants/${restKey}`), {
      visited,
      starsCaio: visited ? starsCaio : 0,
      starsClarice: visited ? starsClarice : 0,
      note: visited ? note.trim() : '',
    });
  }

  async function saveEdit() {
    const cleanLink = link.trim();
    const base = `restaurants/${restKey}`;
    const updates = {
      [`${base}/name`]: name.trim(),
      [`${base}/link`]: cleanLink,
      [`${base}/photo`]: photo || '',
      [`${base}/tags`]: selectedTags,
      ...restaurantLinkUpdates(travelsData, restKey, selectedTravels, () => push(ref(db, 'travels')).key, Date.now()),
    };
    // Só recalcula a posição se o link mudou (ou se ainda não tem): evita chamada à toa a cada edição.
    if (cleanLink !== (rest.link || '') || (cleanLink && !storedCoords(rest))) {
      const { lat, lng } = await coordsForSave(cleanLink);
      updates[`${base}/lat`] = lat;
      updates[`${base}/lng`] = lng;
    }
    // Restaurante e vínculos com viagens no mesmo update atômico.
    await update(ref(db), updates);
  }

  async function save() {
    if (saving) return;
    if (editorMode === 'edit' && !name.trim()) { showToast('O nome não pode estar vazio.'); return; }
    setSaving(true);
    try {
      if (editorMode === 'edit') await saveEdit();
      else await saveNote();
      showToast('Salvo! ✓');
      setEditorMode(null);
    } catch (err) {
      showToast(friendlyDbError(err));
    }
    setSaving(false);
  }

  async function handleDelete() {
    const suffix = rest.name ? ` (${rest.name})` : '';
    if (!confirm(`Tem certeza que deseja remover este restaurante${suffix}? Esta ação não pode ser desfeita.`)) return;
    try {
      // Remove junto os vínculos nas viagens, para não sobrar "Restaurante removido" na Culinária.
      await update(ref(db), {
        [`restaurants/${restKey}`]: null,
        ...restaurantLinkUpdates(travelsData, restKey, [], () => '', 0),
      });
      showToast('Removido.');
    } catch (err) {
      showToast(friendlyDbError(err, 'Erro.'));
    }
  }

  const tagNames = (rest.tags || []).map((tk) => tagsData[tk]?.name).filter(Boolean).sort(compareNames);
  const scores = rest.visited
    ? [['caio', rest.starsCaio], ['clarice', rest.starsClarice]].filter(([, v]) => v > 0)
    : [];
  const statusText = rest.visited ? 'Já fomos' : 'Queremos ir';
  const safeLink = safeExternalUrl(rest.link);

  return (
    <div className={`rest-card ${rest.visited ? 'is-visited' : 'is-want'}${editorMode ? ' editing' : ''}`}>
      <div className="rest-row">
        <div className="rest-row-main">
          {/* O status vai no title e num texto escondido: a cor sozinha não chega a leitor de tela. */}
          {safeLink ? (
            <button type="button" className="rest-name-btn" title={`${statusText} · abrir no Maps`}
              onClick={() => window.open(safeLink, '_blank', 'noopener,noreferrer')}>
              {rest.name}<span className="sr-only"> ({statusText})</span>
            </button>
          ) : (
            <span className="rest-name-btn no-link" title={statusText}>
              {rest.name}<span className="sr-only"> ({statusText})</span>
            </span>
          )}
          {(tagNames.length > 0 || scores.length > 0) && (
            <div className="rest-row-meta">
              {tagNames.map((t) => <span key={t} className="rest-card-tag">{t}</span>)}
              {scores.map(([p, v]) => (
                <span key={p} className="rest-score" title={`Nota ${p === 'caio' ? 'do' : 'da'} ${PERSON_LABELS[p]}`}>
                  {PERSON_LABELS[p]} <b>★ {formatStars(v).replace('.', ',')}</b>
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="rest-actions">
          <button type="button" className="rest-icon-btn" aria-label="Nota" title="Nota e avaliação" aria-pressed={editorMode === 'note'} onClick={() => openEditor('note')}>📝</button>
          <button type="button" className="rest-icon-btn" aria-label="Editar" title="Editar" aria-pressed={editorMode === 'edit'} onClick={() => openEditor('edit')}>✏️</button>
          <button type="button" className="rest-icon-btn danger" aria-label="Remover" title="Remover" onClick={handleDelete}>🗑️</button>
        </div>
      </div>

      {editorMode === 'edit' && (
        <div className="rest-editor">
          <div className="rest-editor-title">✏️ Editar restaurante</div>
          <div className="editor-row">
            <input className="field-inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome *" aria-label="Nome" />
          </div>
          <div className="editor-row">
            <input className="field-inp" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link do Google Maps" aria-label="Link do Google Maps" />
          </div>
          <div className="rest-editor-label">Categorias</div>
          <div className="editor-tags-wrap">
            {categories.length === 0 ? (
              <span className="form-hint">Sem categorias criadas</span>
            ) : (
              categories.map((c) => (
                <button key={c.id} type="button" className={`editor-tag-chip${selectedTags.includes(c.id) ? ' selected' : ''}`}
                  aria-pressed={selectedTags.includes(c.id)} onClick={() => toggleIn(setSelectedTags)(c.id)}>
                  {c.name}
                </button>
              ))
            )}
          </div>
          <div className="rest-editor-label">Viagens</div>
          <TravelLinkPicker travels={travels} selected={selectedTravels} onToggle={toggleIn(setSelectedTravels)} />
          <div className="rest-editor-label">Foto (opcional)</div>
          <ImageDropzone value={photo} onChange={setPhoto} prompt="📎 Arraste, cole (Ctrl+V) ou clique para adicionar uma foto" compact />
          <div className="editor-actions">
            <button type="button" className="editor-cancel" onClick={() => setEditorMode(null)}>Cancelar</button>
            <button type="button" className="editor-save" disabled={saving} onClick={save}>Salvar</button>
          </div>
        </div>
      )}

      {editorMode === 'note' && (
        <div className="rest-editor">
          <div className="rest-editor-title">📝 Nota & avaliação</div>
          <div className="toggle-row">
            <span className={`toggle-label-left${!visited ? ' active' : ''}`}>Ainda não</span>
            <label className="toggle-switch">
              <input type="checkbox" aria-label="Já fomos" checked={visited} onChange={(e) => setVisited(e.target.checked)} />
              <span className="toggle-track" />
            </label>
            <span className={`toggle-label-right${visited ? ' active' : ''}`}>Já fomos!</span>
          </div>
          {visited && (
            <div className="rest-editor-rating">
              <StarSelector value={starsCaio} onChange={setStarsCaio}
                label={`Nota do ${PERSON_LABELS.caio}${person === 'caio' ? ' (você)' : ''}:`} />
              <StarSelector value={starsClarice} onChange={setStarsClarice}
                label={`Nota da ${PERSON_LABELS.clarice}${person === 'clarice' ? ' (você)' : ''}:`} />
              <textarea className="field-inp" rows={2} placeholder="Observações (prato favorito, ambiente...)"
                aria-label="Observações" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
          <div className="editor-actions">
            <button type="button" className="editor-cancel" onClick={() => setEditorMode(null)}>Cancelar</button>
            <button type="button" className="editor-save" disabled={saving} onClick={save}>Salvar</button>
          </div>
        </div>
      )}
    </div>
  );
}
