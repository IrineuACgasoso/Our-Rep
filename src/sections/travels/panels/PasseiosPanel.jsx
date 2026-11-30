import { useState } from 'react';
import { ref, push } from 'firebase/database';
import { db } from '../../../firebase/firebase';
import { useToast } from '../../../context/ToastContext';
import { friendlyDbError } from '../../../utils/utils';
import { locationFields, useTravelShare } from './useTravelShare';

export default function PasseiosPanel({ travelKey, onAdded }) {
  const showToast = useToast();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [mapsLink, setMapsLink] = useState('');
  const [saving, setSaving] = useState(false);

  // Link do Maps compartilhado do celular: o link é substituído; o nome só entra se estiver vazio.
  useTravelShare(travelKey, 'passeios', ({ url, title }) => {
    if (url) setMapsLink(url);
    setName((n) => n || title);
  });

  async function add() {
    if (saving) return;
    const n = name.trim();
    if (!n) { showToast('Informe o nome do passeio.'); return; }
    setSaving(true);
    try {
      const link = mapsLink.trim();
      await push(ref(db, `travels/${travelKey}/cats/passeios/items`), {
        type: 'tour', name: n, note: note.trim(), link, ...(await locationFields(link)), addedAt: Date.now(),
      });
      setName('');
      setNote('');
      setMapsLink('');
      showToast('Passeio adicionado!');
      onAdded?.();
    } catch (err) {
      showToast(friendlyDbError(err, 'Erro ao salvar.'));
    }
    setSaving(false);
  }

  return (
    <div>
      <h4>Adicionar Passeio</h4>
      <div className="input-row" style={{ marginBottom: 8 }}>
        <input className="field-inp" type="text" placeholder="Nome do passeio *" value={name}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      </div>
      <textarea className="field-inp" rows={2} placeholder="Observações (opcional)" style={{ width: '100%' }}
        value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="input-row" style={{ marginTop: 10 }}>
        <input className="field-inp" type="url" placeholder="Link do Google Maps (opcional)" value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} />
      </div>
      <button type="button" className="add-btn" style={{ marginTop: 12, width: '100%' }} disabled={saving} onClick={add}>
        {saving ? <div className="spinner" /> : '+ Passeio'}
      </button>
    </div>
  );
}
