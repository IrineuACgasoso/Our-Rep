import { useEffect, useState } from 'react';
import { ref, push } from 'firebase/database';
import { db } from '../../firebase/firebase';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import ImageDropzone from '../../components/ImageDropzone';
import CollapsibleAdd from '../../components/CollapsibleAdd';
import GiftCollection from './GiftCollection';
import { fetchOG } from './fetchOG';
import { compressImage, getImageFileFromClipboard } from '../../utils/utils';

const TABS = [
  { id: 'mine', label: '💙 Presentes de Caio' },
  { id: 'hers', label: '🩷 Presentes de Clarice' },
];

export default function GiftsSection() {
  const { giftsData, activeSection, shareRequest, consumeShareRequest } = useApp();
  const showToast = useToast();
  const [activeTab, setActiveTab] = useState('mine');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [pendingImage, setPendingImage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  // Permite colar (Ctrl+V) uma imagem em qualquer lugar da tela enquanto a aba Presentes
  // estiver ativa, igual ao comportamento original (listener global de paste). Com o formulário
  // fechado, a colagem também o abre: senão a imagem ficaria pendente sem a pessoa ver.
  useEffect(() => {
    if (activeSection !== 'gifts') return;
    async function onPaste(e) {
      const file = getImageFileFromClipboard(e.clipboardData);
      if (!file) return;
      setPendingImage(await compressImage(file));
      setFormOpen(true);
    }
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [activeSection]);

  // Link vindo da triagem de compartilhamento: abre o formulário da pessoa escolhida já com o link.
  // O nome só entra se o campo estiver vazio, para não apagar um rascunho.
  useEffect(() => {
    if (shareRequest?.section !== 'gifts') return;
    if (shareRequest.tab) setActiveTab(shareRequest.tab);
    if (shareRequest.url) setUrl(shareRequest.url);
    setName((n) => n || shareRequest.title || '');
    setError('');
    setFormOpen(true);
    consumeShareRequest();
  }, [shareRequest, consumeShareRequest]);

  async function handleAddGift() {
    if (loading) return;
    setError('');
    let rawUrl = url.trim();
    const customName = name.trim();
    if (!rawUrl && !customName) { setError('Informe um link ou o nome do presente.'); return; }
    if (rawUrl && !rawUrl.startsWith('http')) rawUrl = 'https://' + rawUrl;
    if (rawUrl) {
      try { new URL(rawUrl); } catch { setError('Link inválido.'); return; }
    }
    setLoading(true);
    let title = customName;
    let image = pendingImage || '';
    if (rawUrl) {
      try {
        const og = await fetchOG(rawUrl);
        if (!title) title = og.title || new URL(rawUrl).hostname;
        if (!image) image = og.image;
      } catch {
        if (!title) title = rawUrl;
      }
    }
    if (!title) title = 'Presente';
    try {
      await push(ref(db, `gifts/${activeTab}`), { url: rawUrl || '', title, image: image || '', addedAt: Date.now() });
      setUrl('');
      setName('');
      setPendingImage('');
      setFormOpen(false);
      showToast('Presente adicionado! 🎁');
    } catch {
      setError('Erro ao salvar.');
    }
    setLoading(false);
  }

  return (
    <div>
      <div className="tabs-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab-btn${activeTab === t.id ? ' active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label} <span className="tab-count">{Object.keys(giftsData[t.id] || {}).length}</span>
          </button>
        ))}
      </div>

      <CollapsibleAdd open={formOpen} onToggle={() => setFormOpen((v) => !v)} label="Adicionar presente">
        <div className="add-section">
          <h3>Adicionar presente ({activeTab === 'mine' ? 'Caio' : 'Clarice'})</h3>
          <div className="input-row">
            <input
              className="field-inp"
              type="url"
              placeholder="Cole o link do presente aqui..."
              autoComplete="off"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddGift()}
            />
            <button className="add-btn" disabled={loading} onClick={handleAddGift}>
              {loading ? <div className="spinner" /> : '+ Adicionar'}
            </button>
          </div>
          <div className="name-row">
            <input
              className="field-inp"
              type="text"
              placeholder="Nome do presente (obrigatório se não tiver link)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddGift()}
            />
          </div>
          <ImageDropzone value={pendingImage} onChange={setPendingImage} hint="Opcional — substitui a imagem do link" />
          <div className="err-msg" style={{ display: error ? 'block' : 'none' }}>{error}</div>
        </div>
      </CollapsibleAdd>

      <GiftCollection key={activeTab} tab={activeTab} />
    </div>
  );
}