# Realtime Database: estrutura dos dados

Sem schema no servidor: o formato é definido pelo código (verificado em `src/`). Chaves `<id>` são
push IDs do Firebase. O RTDB **não guarda objetos vazios** (`items: {}` some ao salvar).

```
gifts/{mine|hers}/<id>        mine = Caio, hers = Clarice
  url: string ('' se sem link)   title: string   image: string (data URL ou URL externa)
  addedAt: number (ms)           categoryId?: id em giftCats/{mesma aba}

giftCats/{mine|hers}/<id>     categorias de presente, por pessoa
  name: string (≤30, único ignorando acento/caixa, validado só no client)   createdAt: number

restaurants/<id>
  name   link (Maps, opcional)   visited: bool   photo: string
  starsCaio, starsClarice: 0–5 em passos de 0,5 (0 = sem nota; forçado a 0 se !visited)
  note: string ('' se !visited)  tags: [id em restTags]   addedAt
  lat?, lng?: number  (posição do link do Maps, gravada ao salvar; ausente = o mapa calcula na hora)

restTags/<id>                 categorias de restaurante (globais)
  name   createdAt

travels/<id>
  name   image   addedAt
  cats/<catKey>/
    label: '🍜 Culinária' | '🏛️ Passeios' | '🏨 Hospedagem' | '💬 Dicas'
    items/<id>: um dos tipos abaixo (+ addedAt)

recipes/<id>
  name   ingredients: [string]   instructions: string   links: [string]   image   addedAt
  link?: string  (formato legado; lido como links=[link])
```

## Itens de viagem (`travels/<id>/cats/<catKey>/items/<id>`)

| type | catKey | campos | obrigatórios na UI |
|---|---|---|---|
| `food` | culinaria | name, image, link | name, image |
| `restaurant` | culinaria | restaurantKey (→ `restaurants/<id>`) | — |
| `lodging` | hospedagem | name, image, bookingUrl, link | name, image |
| `tour` | passeios | name, note, link | name |
| *(sem type)* | dicas | text | text |
| `attraction` | atracoes | name, image | legado: sem painel e não exibido |

Sem `type`, o tipo vem da categoria (`TravelItemCard`/`effectiveType` em `TravelItemEditor`).
Itens com `link` (`food`, `lodging`, `tour`) também podem ter `lat`/`lng` (gravados ao salvar, a partir
do link; editar o link recalcula, e `null` apaga). Dados antigos sem `lat`/`lng` continuam funcionando.

O item `restaurant` só é criado/apagado pela aba Restaurantes (cadastro/edição), num `update()`
multi-path na raiz junto com `restaurants/<id>` (`restaurantLinkUpdates` em `catHelpers.js`).

## Chaves de categoria legadas

`catKey` canônico = `TRAVEL_CATS[].key`. Dados antigos podem ter outra chave com o mesmo `label`.
Para **ler/editar/remover**, use `getCatItems`/`resolveCatPath`/`itemDbPath` (`catHelpers.js`).
Os painéis de adicionar gravam na chave canônica fixa (ver risco no log). O vínculo de restaurante usa
`itemDbPath`, então respeita a chave legada.
Segundo os donos (2026-11-28), o banco real está em dia: sem destinos com chaves legadas. O fallback
de leitura fica como proteção barata.

## Integridade referencial

Excluir um restaurante pela aba Restaurantes apaga junto os itens `restaurant` dele nas viagens
(mesmo `update()`). Órfãos antigos (ou criados por outro caminho) continuam aparecendo como
"Restaurante removido", com ✕ para limpar. Ids de `tags`/`categoryId` inexistentes são ignorados.

## Escritas atômicas

- Atribuição de categoria a presentes: um único `update()` multi-path em `gifts/<tab>`
  (`giftCategoryOps.js`), com o diff contra o estado de quando o modal abriu.
- Restaurante + vínculos com viagens (criar, editar, excluir): um único `update()` na raiz.

## Regras

Ver `database.rules.json` e `docs/security.md`.
