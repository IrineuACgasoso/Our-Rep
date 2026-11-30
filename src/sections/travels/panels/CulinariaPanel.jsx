import { useState } from 'react';
import { ref, push } from 'firebase/database';
import { db } from '../../../firebase/firebase';
import { useToast } from '../../../context/ToastContext';
import ImageDropzone from '../../../components/ImageDropzone';
import { friendlyDbError } from '../../../utils/utils';
import { locationFields } from './useTravelShare';

/**
 * Culinária só cadastra comidas. Restaurantes são vinculados no cadastro/edição da aba
 * Restaurantes (único lugar do vínculo) e aparecem aqui na lista.
 */
export default function CulinariaPanel({ travelKey, onAdded }) {
  const showToast = useToast();
  const [foodName, setFoodName] = useState('');
  const [foodImg, setFoodImg] = useState('');
  const [foodLink, setFoodLink] = useState('');
  const [saving, setSaving] = useState(false);

  async function addFood() {
    if (saving) return;
    const name = foodName.trim();
    if (!name) { showToast('Informe o nome da comida.'); return; }
    if (!foodImg) { showToast('Adicione a foto da comida.'); return; }
    setSaving(true);
    try {
      const link = foodLink.trim();
      await push(ref(db, `travels/${travelKey}/cats/culinaria/items`), {
        type: 'food', name, image: foodImg, link, ...(await locationFields(link)), addedAt: Date.now(),
      });
      setFoodName('');
      setFoodImg('');
      setFoodLink('');
      showToast('Comida adicionada!');
      onAdded?.();
    } catch (err) {
      showToast(friendlyDbError(err, 'Erro ao salvar.'));
    }
    setSaving(false);
  }

  return (
    <div>
      <h4>Adicionar Comida</h4>
      <div className="input-row" style={{ marginBottom: 10 }}>
        <input className="field-inp" type="text" placeholder="Nome da comida *" value={foodName} onChange={(e) => setFoodName(e.target.value)} />
      </div>
      <ImageDropzone value={foodImg} onChange={setFoodImg} prompt="📷 Foto da comida" compact />
      <div className="input-row" style={{ marginTop: 10 }}>
        <input className="field-inp" type="url" placeholder="Link do Google Maps (opcional)" value={foodLink} onChange={(e) => setFoodLink(e.target.value)} />
      </div>
      <p className="form-hint" style={{ marginTop: 10 }}>
        Restaurantes entram pela aba Restaurantes: no cadastro ou no ✏️ Editar, marque esta viagem.
      </p>
      <button type="button" className="add-btn" style={{ marginTop: 12, width: '100%' }} disabled={saving} onClick={addFood}>
        {saving ? <div className="spinner" /> : '+ Comida'}
      </button>
    </div>
  );
}
