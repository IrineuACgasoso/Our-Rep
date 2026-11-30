/**
 * Chips das viagens (ordem alfabética) para vincular um restaurante: é o único lugar do app que cria
 * ou desfaz esse vínculo (a Culinária da viagem só exibe os vinculados).
 */
export default function TravelLinkPicker({ travels, selected, onToggle }) {
  if (travels.length === 0) {
    return <span className="form-hint">Nenhuma viagem cadastrada.</span>;
  }
  return (
    <div className="editor-tags-wrap">
      {travels.map((t) => {
        const on = selected.includes(t.id);
        return (
          <button
            key={t.id}
            type="button"
            className={`editor-tag-chip${on ? ' selected' : ''}`}
            aria-pressed={on}
            onClick={() => onToggle(t.id)}
          >
            ✈️ {t.name}
          </button>
        );
      })}
    </div>
  );
}
