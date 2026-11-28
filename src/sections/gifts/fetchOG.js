/** Busca título e imagem OpenGraph de uma URL, via proxy CORS público (allorigins). */
export async function fetchOG(url) {
  const r = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json();
  const doc = new DOMParser().parseFromString(j.contents || '', 'text/html');
  const title = doc.querySelector('meta[property="og:title"]')?.content || doc.querySelector('title')?.textContent || '';
  const image = resolveImageUrl(doc.querySelector('meta[property="og:image"]')?.content?.trim(), url);
  return { title: title.trim().slice(0, 120), image };
}

/**
 * Resolve a og:image contra a URL da página, como o navegador faria: cobre absoluta,
 * protocol-relative ("//cdn..."), relativa à raiz ("/img") e relativa ("img/a.png").
 * Só aceita http(s); qualquer outra coisa (inválida, javascript:, data:) vira ''.
 */
function resolveImageUrl(image, pageUrl) {
  if (!image) return '';
  try {
    const u = new URL(image, pageUrl);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}