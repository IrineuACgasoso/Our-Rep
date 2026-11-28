import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { pushView, popView } from '../../hooks/navstack';
import RecipeForm from './RecipeForm';
import RecipeDetail from './RecipeDetail';
import SafeImage from '../../components/SafeImage';

export default function RecipesSection() {
  const { recipesData, shareRequest } = useApp();
  const [search, setSearch] = useState('');
  const [editingKey, setEditingKey] = useState(null);
  const [openKey, setOpenKey] = useState(null);

  const entries = useMemo(() => {
    let list = Object.entries(recipesData);
    const q = search.toLowerCase().trim();
    if (q) list = list.filter(([, r]) => r.name?.toLowerCase().includes(q));
    list.sort((a, b) => (a[1].name || '').localeCompare(b[1].name || '', 'pt-BR'));
    return list;
  }, [recipesData, search]);

  function openDetail(key) {
    setOpenKey(key);
    pushView('recipe-detail', () => setOpenKey(null));
  }

  function closeDetail() {
    setOpenKey(null);
    popView('recipe-detail');
  }

  function editFromDetail(key) {
    setEditingKey(key);
    closeDetail();
  }

  // O formulário (que consome o link compartilhado) não existe enquanto um detalhe está aberto:
  // fecha o detalhe para ele montar e receber o link.
  const shareForRecipes = shareRequest?.section === 'recipes';
  useEffect(() => {
    if (shareForRecipes && openKey) closeDetail();
  }, [shareForRecipes, openKey]);

  const detailRecipe = openKey ? recipesData[openKey] : null;

  if (openKey && detailRecipe) {
    return <RecipeDetail recipeKey={openKey} recipe={detailRecipe} onBack={closeDetail} onEdit={editFromDetail} />;
  }

  return (
    <div>
      <RecipeForm editingKey={editingKey} onDoneEditing={() => setEditingKey(null)} />

      <div className="rest-toolbar" style={{ paddingTop: '.5rem' }}>
        <div className="rest-toolbar-top">
          <div className="rest-search-wrap">
            <span className="rest-search-icon">🔍</span>
            <input className="rest-search" type="text" placeholder="Pesquisar receita..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="recipes-grid">
        {entries.length === 0 ? (
          <div className="empty-state" style={{ gridColumn: '1/-1' }}>
            <div className="empty-icon">🍇</div>
            <p>{search ? 'Nenhum resultado' : 'Nenhuma receita ainda'}</p>
            <span>{search ? 'Tente outra busca' : 'Cadastre a primeira acima!'}</span>
          </div>
        ) : (
          entries.map(([key, r]) => (
            <div key={key} className="recipe-card" onClick={() => openDetail(key)}>
              <SafeImage className="recipe-img" placeholderClassName="recipe-img-placeholder" placeholder="🍇" src={r.image} />
              <div className="recipe-info">
                <div className="recipe-title">{r.name}</div>
                <div className="recipe-ing-count">
                  {(r.ingredients || []).length > 0
                    ? `${r.ingredients.length} ingrediente${r.ingredients.length === 1 ? '' : 's'}`
                    : (() => { const n = (r.links || (r.link ? [r.link] : [])).length; return n ? `${n} link${n === 1 ? '' : 's'}` : 'Sem ingredientes'; })()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}