# Dashboard de widgets organizáveis — design

## Intenção e porquê

Hoje o dashboard (`web/src/app/dashboard/page.tsx`) organiza os cards em
duas colunas **fixas** (`esquerda` 360px / `direita` 1fr), dentro de um
container travado em `max-w-5xl`. O mapeamento de quais ids vivem em cada
coluna mora em `web/src/lib/configuracao-graficos.tsx`
(`COLUNAS_PADRAO`), persistido em `localStorage`, e o drag-and-drop entre
as duas colunas é uma lógica bespoke em `PainelCartoesDuasColunas.tsx`
(`aoPassarPorCima`/`colunaDoId`) usando `@dnd-kit`.

Os três gráficos (`GraficoBarras.tsx`, `GraficoPeso.tsx`) são um único
`<svg viewBox="0 0 600 ALTURA">` com `width: 100%` — o desenho E o texto
dos eixos/números escalam junto com a largura do card (são "user units"
do viewBox, não pixels fixos). Quando o usuário arrasta um card e a
coluna que recebe o gráfico fica mais estreita, o SVG inteiro encolhe
proporcionalmente e os números ficam ilegíveis. Foi o que aconteceu no
print que motivou essa conversa: mover "Refeições" para a coluna
esquerda deixou "Calorias"/"Proteínas" sozinhos numa coluna cuja largura
(definida pelo grid fixo, não pelo conteúdo) continuava pequena.

O pedido é: substituir as "2 colunas fixas" por um sistema de widgets
organizáveis em grid, que suporte vários arranjos — não só 2 colunas —,
onde nenhum widget jamais fica menor que um tamanho mínimo legível, e
onde adicionar um componente novo ao dashboard seja 1 entrada de
registro, não fiação manual espalhada em 3 arquivos como hoje
(`GRAFICOS` em `page.tsx` + os arrays `colEsquerda`/`colDireita` em
`page.tsx` + `COLUNAS_PADRAO` em `configuracao-graficos.tsx`).

## Goals

- Qualquer widget pode ser arrastado para qualquer posição do grid, sem
  perder legibilidade (número de colunas visíveis se adapta à largura da
  tela, não é um valor fixo de código).
- Adicionar um widget novo = uma entrada num registro único
  (id, título, tamanho, conteúdo) — não mexer em 3 arquivos.
- Ocultar/restaurar, colapsar e arrastar continuam funcionando, mas
  através de UM wrapper, não três padrões diferentes como hoje
  (`CardColapsavel`+`SecaoGrafico` vs `ControleOcultar` vs
  `CartaoArrastavel`).
- Layout (ordem) e estado de "ocultos" continuam persistidos em
  `localStorage`, como hoje — é um app pessoal de um usuário só.

## Non-goals

- Resize manual pelo usuário (arrastar borda pra redimensionar) — fora
  de escopo nesta rodada (decisão explícita: tamanho é uma propriedade
  do widget, não uma interação).
- Adotar uma lib de grid de terceiros (ex. `react-grid-layout`) —
  descartada junto com o resize; `@dnd-kit` (já instalado) é suficiente
  pro modelo de "tamanho fixo + reposicionar".
- Compartilhar ou sincronizar layouts entre dispositivos/usuários —
  continua só `localStorage` local ao navegador.

## Anti-goals

Isso seria falha mesmo "funcionando":

- Um gráfico ficando com números ilegíveis (cortados/minúsculos) em
  qualquer combinação de arrasto — é exatamente o bug que motivou essa
  conversa.
- Precisar tocar em 3 arquivos diferentes pra adicionar 1 widget novo.

## Restrições

- Sem dependências novas — `@dnd-kit/core` e `@dnd-kit/sortable` já são
  a escolha do projeto para drag-and-drop.
- `page.tsx` é um Server Component (busca dados do Supabase); o registro
  de widgets não pode fazer fetch próprio — quem builda o JSX de cada
  widget com os dados continua sendo `page.tsx`.
- Nomenclatura em português, consistente com o resto do domínio (D15 da
  arquitetura do monorepo).

## Approaches consideradas

1. **Grid único + lista plana reordenável (ESCOLHIDA).** Uma única
   `SortableContext` do `@dnd-kit` com estratégia `rectSortingStrategy`
   (feita pra grid 2D, ao contrário da `verticalListSortingStrategy`
   atual, feita pra lista vertical única). Um array ORDENADO de ids
   (não mais um mapa de 2 colunas). O grid em si é CSS puro:
   `grid-template-columns: repeat(auto-fit, minmax(300px, 1fr))` +
   `grid-auto-flow: dense`. Cada widget declara um `tamanho` (`sm`/`md`/
   `lg`) que vira `grid-column: span N`. O navegador decide sozinho
   quantas colunas cabem (1 no mobile, 2 a 4 no desktop largo), e o
   `minmax(300px, …)` garante que nenhuma coluna fique menor que 300px
   — resolvendo o bug de legibilidade por construção, não por ajuste
   manual de altura.
2. **N colunas nomeadas fixas** (extensão do modelo de hoje, trocando
   `esquerda`/`direita` por `col1`/`col2`/`col3`). Mais parecido com o
   código atual, mas ainda modela "zonas" artificiais que não
   correspondem ao espaço real disponível em toda resolução — não
   resolve bem "vários cenários de agrupamento" (o número de zonas fica
   preso a uma decisão de código, não ao espaço disponível), e mantém a
   lógica bespoke de mover-entre-zonas que já existe.
3. **`react-grid-layout` com resize.** Descartada nesta rodada — decisão
   explícita por "tamanho fixo por widget", que não precisa da
   complexidade (nem da dependência nova) de uma lib de resize.

**Escolhida: 1.** É ao mesmo tempo mais simples (elimina a lógica
`aoPassarPorCima`/`colunaDoId` de mover entre 2 zonas — uma lista
ordenada única com `rectSortingStrategy` já resolve drag-para-qualquer-
posição de graça) e mais robusta (o CSS resolve sozinho quantas colunas
cabem, sempre respeitando o mínimo).

## Decisões de design

- **Taxonomia de tamanho dos widgets** — `sm` (1 coluna; ex. Meta
  Calorias, Meta Proteína — compactos), `md` (2 colunas; ex. Refeições,
  Sugestão de refeição), `lg` (3 colunas / linha inteira; ex. os 3
  gráficos — Calorias, Proteínas, Peso). Largura mínima de coluna:
  **300px** (suficiente pra não comprimir os números dos gráficos SVG).
- **Registro único de widgets** — novo módulo
  `web/src/lib/widgets.ts` exporta a ordem/tamanho padrão:
  `WIDGETS_PADRAO: { id: string; titulo: string; tamanho: "sm"|"md"|"lg" }[]`.
  Esse módulo é só metadata (sem JSX, sem fetch) — `page.tsx` continua
  montando o conteúdo (`node`) de cada widget com os dados do Supabase,
  igual hoje, mas junta `node` à metadata num único array antes de
  passar pro grid. Isso elimina a duplicação atual entre `GRAFICOS`
  (lista de títulos pro botão de restaurar) e os arrays
  `colEsquerda`/`colDireita` — e vira a ÚNICA lista que
  `RestaurarGraficos`/ordem-padrão/grid leem.
- **Wrapper único "CartaoWidget"** — substitui `CardColapsavel` +
  `SecaoGrafico` + `ControleOcultar` + `CartaoArrastavel` por um único
  componente que já embute: arrastar (`@dnd-kit`), ocultar (botão X) e
  aplica o `grid-column: span` do `tamanho`. **Cabeçalho com
  título+chevron colapsável é opcional** (`comCabecalho?: boolean`),
  não universal — quem já tem cabeçalho hoje continua tendo (Refeições,
  Calorias, Proteínas, Peso); os compactos que hoje são só conteúdo cru
  com um X sobreposto (Meta Calorias, Meta Proteína, Sugestão) continuam
  sem cabeçalho, do jeito que são hoje. Arrastar e ocultar são
  universais pra todo widget; colapsar é opt-in. Isso evita forçar um
  título duplicado em cima de componentes que já têm o próprio rótulo
  visual (ex. `PainelMetaUnica` já mostra "Calorias"; `BolhaSugestao` já
  tem seu próprio título "💡 O que comer agora?").
- **Reconciliação do registro com a ordem salva** — ao carregar, a ordem
  efetiva é: `(ids salvos no localStorage que ainda existem no
  registro) + (ids do registro que NÃO estão salvos, na ordem do
  registro, acrescentados no fim)`. Isso é o que faz "adicionar widget
  novo = 1 entrada no registro" funcionar de verdade pra quem já tem uma
  ordem salva — sem essa regra, um widget novo nunca apareceria pra
  quem já usou o dashboard antes.
- **"Refeições" passa a ser ocultável/restaurável** — hoje é a única
  exceção (arrastável mas sem botão de ocultar). Ao entrar no registro
  único ela ganha a mesma capacidade dos demais — consistência, não uma
  lacuna de produto. Risco de "sumir sem querer" é o mesmo que já existe
  pros outros widgets hoje (o botão de restaurar só aparece em modo de
  edição, igual pra todos).
- **Estado colapsado/expandido continua por sessão** — reseta ao
  recarregar a página, igual hoje (`useState` local, não vai pro
  `localStorage`). Não é um requisito novo, então não entra no escopo.
- **Migração do `localStorage`** — a chave atual (`mystats:colunas`)
  guarda `{esquerda: [...], direita: [...]}`, incompatível com o novo
  formato (lista plana). Proposta: trocar pra uma chave nova
  (`mystats:widgets:ordem`) e não migrar o valor antigo — ele fica
  órfão no localStorage (inofensivo) e o layout volta pro padrão uma
  vez. **Isso derruba a reordenação manual feita agora há pouco** (mover
  "Refeições" pra esquerda). É uma perda de uma vez só, não recorrente.
- **`max-w-5xl` do container** — proposta: soltar esse limite (ex.
  `max-w-7xl` ou remover o teto em telas muito largas), senão o grid
  nunca ganha uma 3ª/4ª coluna de verdade mesmo em monitor grande. Não
  muda nada em notebook/mobile (onde o conteúdo já não chega perto do
  limite atual).

## O que fica a cargo de quem implementar

- Nome exato das classes Tailwind / valor exato do breakpoint do
  `minmax` caso 300px precise de ajuste fino depois de ver renderizado.
- Comportamento do `grid-auto-flow: dense` em casos reais (se deixar
  buracos/reordenação visual estranha, ajustar ordem ou trocar por
  `grid-auto-flow: row` sem `dense`).
- Testar visualmente (Playwright, como já foi feito nas correções
  anteriores) em pelo menos 3 larguras: mobile (390px), tablet (768px),
  desktop largo (1920px) — confirmando que nenhum gráfico fica abaixo
  do mínimo legível em nenhuma delas.
