import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { extractUrl, parseSharedPayload } from '../utils/share';

/**
 * Alternativa ao Web Share Target para o iPhone (o Safari/iOS não implementa `share_target`):
 * a pessoa copia o link no outro app, abre o nosso e toca aqui. Abre a mesma triagem do Android.
 */
export default function PasteLinkButton() {
  const { openShare } = useApp();
  const showToast = useToast();

  async function handlePaste() {
    let text = '';
    try {
      // Precisa de gesto do usuário; o iOS mostra o balão "Colar" e o Android pode pedir permissão.
      text = await navigator.clipboard.readText();
    } catch {
      showToast('Não consegui ler a área de transferência.');
      return;
    }
    const item = extractUrl(text) ? parseSharedPayload({ text }) : null;
    if (!item) {
      showToast('Nenhum link na área de transferência.');
      return;
    }
    openShare(item);
  }

  return (
    <button type="button" className="paste-link-btn" onClick={handlePaste}>
      📋 Colar link
    </button>
  );
}
