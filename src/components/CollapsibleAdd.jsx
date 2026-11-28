import { useId } from 'react';

/**
 * Botão "＋ Adicionar ..." que mostra/esconde o formulário de cadastro de uma seção.
 *
 * - `open` é controlado por quem usa, porque cada seção tem gatilhos próprios para abrir
 *   (colar imagem em Presentes, vínculo com viagem em Restaurantes).
 * - O formulário continua montado quando fechado (só `hidden`): fechar sem querer não apaga o
 *   rascunho, pelo mesmo motivo de as seções ficarem sempre montadas.
 */
export default function CollapsibleAdd({ open, onToggle, label, children }) {
  const panelId = useId();
  return (
    <>
      <div className="add-toggle-row">
        <button
          type="button"
          className={`add-toggle${open ? ' open' : ''}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {open ? '✕ Fechar' : `＋ ${label}`}
        </button>
      </div>
      <div id={panelId} hidden={!open}>
        {children}
      </div>
    </>
  );
}
