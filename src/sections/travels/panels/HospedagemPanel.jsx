import { useState } from 'react';
import { ref, push } from 'firebase/database';
import { db } from '../../../firebase/firebase';
import { useToast } from '../../../context/ToastContext';
import ImageDropzone from '../../../components/ImageDropzone';
import { friendlyDbError } from '../../../utils/utils';
import { locationFields, useTravelShare } from './useTravelShare';

export default function HospedagemPanel({ travelKey, onAdded }) {
  const showToast = useToast();
  const [name, setName] = useState('');
  const [img, setImg] = useState('');
  const [url, setUrl] = useState('');
  const [mapsLink, setMapsLink] = useState('');
  const [saving, setSaving] = useState(false);

  // Link do Maps compartilhado do celular: o link é substituído; o nome só entra se estiver vazio.
  // A imagem continua obrigatória e fica para a pessoa adicionar.
  useTravelShare(travelKey, 'hospedagem', ({ url: shared, title }) => {
    if (shared) setMapsLink(shared);
    setName((n) => n || title);
  });

  async function add() {
    if (saving) return;
    const n = name.trim();
    if (!n) { showToast('Informe o nome da hospedagem.'); return; }
    if (!img) { showToast('Adicione a imagem da hospedagem.'); return; }
    setSaving(true);
    try {
      const link = mapsLink.trim();
      await push(ref(db, `travels/${travelKey}/cats/hospedagem/items`), {
        type: 'lodging', name: n, image: img, bookingUrl: url.trim(), link, ...(await locationFields(link)), addedAt: Date.now(),
      });
      setName('');
      setImg('');
      setUrl('');
      setMapsLink('');
      showToast('Hospedagem adicionada!');
      onAdded?.();
    } catch (err) {
      showToast(friendlyDbError(err, 'Erro ao salvar.'));
    }
    setSaving(false);
  }

  return (
    <div>
      <h4>Adicionar Hospedagem</h4>
      <div className="input-row" style={{ marginBottom: 8 }}>
        <input className="field-inp" type="text" placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <ImageDropzone value={img} onChange={setImg} prompt="📷 Imagem do local" compact />
      <div className="input-row" style={{ marginTop: 10 }}>
        <input className="field-inp" type="url" placeholder="Link de reservas (opcional)" value={url} onChange={(e) => setUrl(e.target.value)} />
      </div>
      <div className="input-row" style={{ marginTop: 10 }}>
        <input className="field-inp" type="url" placeholder="Link do Google Maps (opcional)" value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} />
      </div>
      <button type="button" className="add-btn" style={{ marginTop: 12, width: '100%' }} disabled={saving} onClick={add}>
        {saving ? <div className="spinner" /> : '+ Hospedagem'}
      </button>
    </div>
  );
}
