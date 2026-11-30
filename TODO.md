# TODO

Backlog do projeto. Uma linha por item, o mais curta possível. Ao concluir, apague daqui e registre
em `docs/log.md` (o log é o histórico, este arquivo é só o que falta fazer).

Formato: `- [ ] descrição · onde (arquivo/aba) · contexto opcional`

## Features

- [ ] Compartilhar imagens (não só links) pelo celular · `manifest.json` + `sw.js` · exige POST + handler no SW
- [ ] Viagens como destino de restaurante na triagem de link compartilhado · `ShareTriage.jsx`
- [ ] Mostrar a foto e a observação do restaurante em algum lugar (a lista compacta não exibe mais) · `RestaurantCard.jsx`
- [ ] Salvar `lat`/`lng` nos restaurantes e itens antigos (hoje só itens salvos/editados a partir de 2026-11-30 têm) · script ou botão

## Bugs

- [ ] Links sem `https://` (ex.: `maps.app.goo.gl/x`) abrem uma URL quebrada do próprio app · `safeExternalUrl`
- [ ] Falha do `compressImage` (formato não suportado) fica sem aviso ao usuário · `ImageDropzone.jsx`
- [ ] Compartilhar com o app offline não abre o app (o SW não acha `/?share_*` no cache) · `public/sw.js`

## Melhorias (sistema e componentes)

- [ ] Validar `/api/resolve-maps` com um link `share.google` real do Android, após o deploy · ver log 2026-11-30
- [ ] Rate limit na função `/api/resolve-maps` se aparecer abuso (hoje é pública) · `api/resolve-maps.js`

- [ ] Regras do banco sem `.validate` (formato e tamanho livres) · `database.rules.json` + Console
- [ ] Imagens base64 inline: cada mudança rebaixa o nó inteiro · avaliar Firebase Storage
- [ ] Nominatim com 300 ms entre buscas (a política pede ≤ 1 req/s) · `PlacesMap.jsx`
- [ ] Trocar "Erro ao salvar." por `friendlyDbError` nos pontos que faltam · painéis de viagem, `DestEditor`
- [ ] 2 warnings `exhaustive-deps` no lint · `GiftCollection.jsx`
- [ ] `npm audit`: vulnerabilidades do Firebase 10 e do Vite 6 · `package.json`
- [ ] CI (GitHub Actions) rodando `npm test`, `npm run lint` e `npm run build`
- [ ] E-mails permitidos duplicados em 3 lugares · `ALLOWED`, regras, `personFromEmail`
- [ ] Proxy allorigins (título/imagem de presentes) instável: estava fora do ar em 2026-11-30 · `fetchOG.js`
- [ ] Testes de `ImageDropzone`, `GiftCategoryPicker` e do Service Worker
