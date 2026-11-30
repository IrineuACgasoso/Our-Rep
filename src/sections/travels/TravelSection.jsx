import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { pushView, popView } from '../../hooks/navstack';
import DestinationsList from './DestinationsList';
import TravelDetail from './TravelDetail';

export default function TravelsSection() {
  const { travelsData, shareRequest, consumeShareRequest } = useApp();
  const showToast = useToast();
  const [openKey, setOpenKey] = useState(null);

  function openDetail(key) {
    setOpenKey(key);
    pushView('travel-detail', () => setOpenKey(null));
  }

  function closeDetail() {
    setOpenKey(null);
    popView('travel-detail');
  }

  // Link compartilhado para um passeio/hospedagem: abre a viagem escolhida. O TravelDetail
  // abre a categoria e o painel preenche o formulário (e consome o pedido).
  useEffect(() => {
    if (shareRequest?.section !== 'travels') return;
    const key = shareRequest.travelKey;
    if (!travelsData[key]) {
      consumeShareRequest();
      showToast('Viagem não encontrada.');
      return;
    }
    if (openKey === key) return;
    // Já há outra viagem aberta: troca o conteúdo sem empilhar outra view no histórico.
    if (openKey) setOpenKey(key);
    else openDetail(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareRequest]);

  const dest = openKey ? travelsData[openKey] : null;

  if (openKey && dest) {
    return <TravelDetail key={openKey} travelKey={openKey} dest={dest} onBack={closeDetail} />;
  }

  return <DestinationsList onOpen={openDetail} />;
}
