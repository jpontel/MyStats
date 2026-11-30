# Grid de quadrantes do dashboard — Design

**Status:** Aprovado pelo usuário em conversa (brainstorming), 2026-11-30.

## Intenção

Trocar o grid de widgets do dashboard (`web/src/components/GradeWidgets.tsx`) de um CSS Grid de **altura automática** (cresce com o conteúdo) por um grid de **quadrantes fixos** (bento grid): cada quadrante mede 120px de altura × 1 das 3 colunas responsivas atuais. Widgets maiores ocupam múltiplos quadrantes em largura e/ou altura.

Referência visual: print do usuário mostrando "O que comer agora?" (faixa larga) e "Calorias" (resumo pequeno) lado a lado numa fileira; "Proteína" (resumo pequeno) embaixo do "Calorias"; o gráfico "Calorias" ocupando uma área maior ao lado; "Refeições" (lista) ocupando uma área ainda maior embaixo.

## Goals

- Cada quadrante = 120px de altura (medido do card "Calorias" resumo atual, arredondado) × 1 coluna.
- Categorias de tamanho nomeadas (substituem `"sm"|"md"` por categorias que descrevem largura **e** altura):
  - `sm` → 1×1 (meta-calorias, meta-proteina)
  - `faixa` → 2×1 (sugestao)
  - `grafico` → 2×2 (calorias, proteina, peso)
  - `lista` → 2×3 com scroll interno (refeicoes)
- `grid-auto-flow: dense` pra fechar buracos entre widgets de tamanhos diferentes.
- "Refeições" ganha altura fixa (3 quadrantes) com **scroll interno** quando o conteúdo passar disso — decisão explícita do usuário (opção "a": lista ganha altura fixa, ao invés de ser a exceção livre do grid).

## Non-goals

- Não é objetivo permitir que o usuário redimensione widgets manualmente (resize handle) — os tamanhos são fixos por tipo de widget, como já é hoje.
- Não é objetivo eliminar 100% dos buracos visuais do `dense` — o usuário já aceitou que pode sobrar um buraco pontual numa fileira dependendo da ordem dos widgets; isso não é bug a corrigir.

## Constraints

- Não pode reabrir o bug de "esticar" do drag'n'drop já corrigido nesta sessão (a prévia de reordenação do `@dnd-kit/sortable` foi desativada — `strategy={() => null}` em `GradeWidgets.tsx` — porque ela calculava escala errada pra itens de tamanhos diferentes). O redesign não mexe nesse mecanismo, só em como os itens são posicionados/dimensionados via CSS.
- Mantém o comportamento responsivo de colunas (1 no celular, 2 no tablet, 3 no desktop) — só a altura da linha fica fixa; a contagem de colunas continua variável.
- Qualquer CSS novo em `globals.css` ou como valor arbitrário do Tailwind deve ser conferido no CSS compilado depois (nesta sessão já tivemos o Lightning CSS/Turbopack descartando `backdrop-filter` padrão ao fazer autoprefixing) — não é um requisito funcional do grid em si, é só uma lembrete de verificação.

## Approaches consideradas

1. **CSS Grid com `grid-auto-rows` fixo + `row-span`/`col-span` por widget, `grid-auto-flow: dense`** — escolhida. Não introduz dependência nova, reaproveita o `@dnd-kit` já calibrado (o grid só decide onde desenhar os itens; a ordem lógica continua sendo um array 1D).
2. Biblioteca de grid (`react-grid-layout`, `gridstack`, etc.) — descartada: essas libs trazem o próprio sistema de drag, que entraria em conflito direto com o `@dnd-kit` já funcionando.
3. Cálculo de posição em JS (algoritmo de empacotamento manual) — descartada: o CSS Grid já resolve isso sozinho com `dense`, sem necessidade de reimplementar.

## Consequências técnicas necessárias (não estavam na conversa original, mas são exigidas pra o design funcionar)

Identificadas ao mapear o código real antes de escrever o plano — incluídas aqui porque sem elas a grade de quadrantes **transborda visualmente** (o oposto do que foi pedido):

1. **Altura dos gráficos** (`GraficoBarras`/`GraficoPeso`, usados pelos widgets `grafico`): hoje recebem uma prop `altura` fixa em px (260/220) que não cabe no orçamento de 2 quadrantes (≈184px úteis depois de descontar o cabeçalho do card). As chamadas em `page.tsx` para calorias/proteina/peso precisam passar um `altura` explícito menor, calibrado visualmente.
2. **Preenchimento do quadrante pelos cards com cabeçalho** (`CartaoWidget.tsx`, variante `comCabecalho`): o `Card` precisa virar `h-full flex flex-col` (hoje cresce só com o conteúdo) pra ocupar exatamente o quadrante reservado pelo CSS Grid, com o cabeçalho de altura natural (`shrink-0`) e o conteúdo preenchendo o resto (`flex-1 min-h-0`).
3. **Contenção da faixa "Sugestão"** (`BolhaSugestao.tsx`, widget `faixa`, sem cabeçalho): o texto varia de tamanho (às vezes 2 parágrafos, às vezes 3); sem conter a altura, pode vazar pra fora do quadrante de 1 linha. Ganha `h-full flex flex-col overflow-hidden`.
4. **Card colapsado**: ao clicar na seta pra colapsar um card `comCabecalho`, o quadrante reservado continua do tamanho total (CSS Grid não "encolhe" o item dinamicamente) — sobra espaço vazio abaixo do cabeçalho dentro do próprio quadrante. Aceito como trade-off do sistema de quadrantes fixos, mesma categoria do "buraco pontual" do `dense` já aceito pelo usuário — não é regressão a corrigir.
