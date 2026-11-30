import { useEffect, useRef } from 'react';
import { useApp } from '../../../context/AppContext';
import { coordsForSave } from '../../../utils/maps';

/**
 * Preenche o painel com um link compartilhado destinado a esta viagem e categoria
 * (`apply({ url, title })`) e consome o pedido. Nada é salvo aqui: a pessoa confere e salva.
 */
export function useTravelShare(travelKey, cat, apply) {
  const { shareRequest, consumeShareRequest } = useApp();
  // Ref: `apply` é uma função nova a cada render e não deve disparar o efeito de novo.
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    if (shareRequest?.section !== 'travels' || shareRequest.travelKey !== travelKey || shareRequest.cat !== cat) return;
    applyRef.current({ url: shareRequest.url || '', title: shareRequest.title || '' });
    consumeShareRequest();
  }, [shareRequest, consumeShareRequest, travelKey, cat]);
}

/**
 * Campos de localização para um item novo: `{ lat, lng }` quando o link do Maps permite achar
 * o ponto (inclusive link curto do celular), ou `{}`.
 */
export async function locationFields(link) {
  const { lat, lng } = await coordsForSave(link);
  return lat === null ? {} : { lat, lng };
}
