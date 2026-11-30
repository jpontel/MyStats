# Grid de Quadrantes do Dashboard — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o grid de widgets do dashboard de altura automática por um grid de quadrantes fixos (bento grid) de 120px por quadrante, onde widgets maiores ocupam 2+ quadrantes em largura e/ou altura.

**Architecture:** CSS Grid com `grid-auto-rows: 120px` + `grid-flow-row-dense` no container; cada widget declara uma categoria nomeada (`sm`/`faixa`/`grafico`/`lista`) que mapeia pra classes `col-span-*`/`row-span-*`. O mecanismo de drag'n'drop (`@dnd-kit`, array 1D `ordem`) não muda — só a forma como os itens são desenhados.

**Tech Stack:** Next.js (App Router) + TypeScript + Tailwind v4 (Turbopack/Lightning CSS) + `@dnd-kit/core`/`@dnd-kit/sortable`. Testes unitários com `node:test` (`pnpm test:unit`).

**Spec:** `docs/superpowers/specs/2026-11-30-grid-quadrantes-dashboard-design.md`

## Global Constraints

- Não reabrir o bug de "esticar" do drag'n'drop (a prévia de reordenação do dnd-kit já está desativada — `strategy={() => null}` em `GradeWidgets.tsx:35,77` — não restaurar `rectSortingStrategy` nem equivalente).
- Grid continua responsivo em contagem de colunas: 1 coluna mobile, 2 tablet, 3 desktop. Só a altura da linha (quadrante) é fixa.
- Quadrante = 120px de altura (medido do card "Calorias" resumo atual).
- "Refeições" (categoria `lista`) tem altura fixa com scroll interno — não é a exceção livre do grid.
- Qualquer classe Tailwind arbitrária nova deve ser conferida no CSS compilado servido (`curl` no chunk `.css` do Turbopack) antes de fechar a tarefa — nesta sessão já vimos o Lightning CSS descartar uma propriedade padrão (`backdrop-filter`) ao fazer autoprefixing; não assumir que "compilou sem erro" = "o valor certo chegou no navegador".

## Review Focus

- "Refeições" com muitas entradas (6+, como no dia de hoje nos dados de seed) deve rolar dentro do quadrante fixo (3×120px), sem estourar a altura do card nem do grid. (Task 3)
- "Refeições" vazia (`refeicoes.length === 0`, ver `ListaRefeicoes.tsx:51-57`) deve mostrar o texto de estado vazio sem sobra visual estranha dentro do quadrante fixo. (Task 3)
- Card `comCabecalho` colapsado (clique na seta do `CardHeader`) deve continuar coerente visualmente — sem esticar nem quebrar a grade — mesmo sobrando espaço vazio dentro do quadrante fixo. (Task 3)
- Largura estreita (1 coluna, mobile — `grid-cols-1` sem o `sm:col-span-2`) — os `row-span` continuam corretos independente da contagem de colunas, já que altura não depende de largura. (Task 5)
- Arrastar um widget `sm` por cima de um `grafico`/`lista` (tamanhos diferentes) não deve inflar o vizinho — é a regressão específica já corrigida antes desse redesign; confirmar que o novo grid não reabre o problema. (Task 5)

---

### Task 1: Categorias de tamanho com largura × altura

**Files:**
- Modify: `web/src/lib/widgets.ts`
- Test: `web/src/lib/widgets.test.ts`

**Interfaces:**
- Produces: `export type TamanhoWidget = "sm" | "faixa" | "grafico" | "lista"` (era `"sm"|"md"|"lg"`); `export const TAMANHO_GRID: Record<TamanhoWidget, string>` (substitui `TAMANHO_COL_SPAN`, que deixa de existir).

- [ ] **Step 1: Escrever o teste que falha**

Adicionar em `web/src/lib/widgets.test.ts` (import `TAMANHO_GRID` junto dos outros no topo do arquivo):

```ts
test("TAMANHO_GRID mapeia cada categoria pra largura e altura em quadrantes", () => {
  assert.equal(TAMANHO_GRID.sm, "col-span-1 row-span-1");
  assert.equal(TAMANHO_GRID.faixa, "col-span-1 sm:col-span-2 row-span-1");
  assert.equal(TAMANHO_GRID.grafico, "col-span-1 sm:col-span-2 row-span-2");
  assert.equal(TAMANHO_GRID.lista, "col-span-1 sm:col-span-2 row-span-3");
});
```

- [ ] **Step 2: Rodar o teste e confirmar que falha**

Run: `cd web && pnpm test:unit`
Expected: FAIL — `TAMANHO_GRID` não existe (erro de import/tipo) ou valores não batem.

- [ ] **Step 3: Implementar em `web/src/lib/widgets.ts`**

- Trocar `export type TamanhoWidget = "sm" | "md" | "lg";` por `export type TamanhoWidget = "sm" | "faixa" | "grafico" | "lista";`.
- Em `WIDGETS_PADRAO` (linhas 11-17 hoje), atualizar `tamanho` de cada entrada: `meta-calorias`→`"sm"`, `meta-proteina`→`"sm"`, `sugestao`→`"faixa"`, `refeicoes`→`"lista"`, `calorias`→`"grafico"`, `proteina`→`"grafico"`, `peso`→`"grafico"`.
- Renomear `TAMANHO_COL_SPAN` pra `TAMANHO_GRID` e expandir os valores pros 4 pares exatos do teste acima (largura igual à `md` de hoje pro `faixa`/`grafico`/`lista`; `row-span-1`/`row-span-2`/`row-span-3` conforme a categoria).

- [ ] **Step 4: Rodar o teste e confirmar que passa**

Run: `cd web && pnpm test:unit`
Expected: PASS (8 testes antigos + o novo).

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/widgets.ts web/src/lib/widgets.test.ts
git commit -m "feat(web): categorias de tamanho de widget ganham altura em quadrantes"
```

---

### Task 2: Grid de quadrantes fixos + consumo de `TAMANHO_GRID`

**Files:**
- Modify: `web/src/components/GradeWidgets.tsx:78` (classe do container)
- Modify: `web/src/components/CartaoArrastavel.tsx:8,41` (import e uso)

**Interfaces:**
- Consumes: `TAMANHO_GRID` de `@/lib/widgets` (Task 1).

- [ ] **Step 1: Atualizar `CartaoArrastavel.tsx`**

Trocar o import `TAMANHO_COL_SPAN` por `TAMANHO_GRID` (linha 8) e o uso em `cn(TAMANHO_COL_SPAN[tamanho], ...)` por `cn(TAMANHO_GRID[tamanho], ...)` (linha 41).

- [ ] **Step 2: Atualizar a classe do container em `GradeWidgets.tsx:78`**

De:
```tsx
<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
```
Para:
```tsx
<div className="grid grid-cols-1 auto-rows-[120px] grid-flow-row-dense gap-4 sm:grid-cols-2 lg:grid-cols-3">
```

- [ ] **Step 3: Rodar typecheck/build**

Run: `cd web && pnpm build` (ou `pnpm tsc --noEmit` se existir esse script — conferir `package.json`)
Expected: build sem erros de tipo (nenhuma referência antiga a `TAMANHO_COL_SPAN` ou a `"md"`/`"lg"` sobrando).

- [ ] **Step 4: Verificar o CSS compilado**

Run: `curl -s "http://localhost:3000/dashboard" > /dev/null` (força o Turbopack recompilar) e então localizar e inspecionar o chunk `.css` servido (`curl` nele) procurando por `grid-auto-flow` com `dense` e `grid-auto-rows:120px` (ou a forma minificada equivalente) — confirmar que não foi descartado/alterado pelo Lightning CSS, igual ao que verificamos antes pro `backdrop-filter`.
Expected: ambas as declarações presentes no CSS servido.

- [ ] **Step 5: Verificação visual**

Com o dashboard aberto em modo de edição (botão de engrenagem), tirar um screenshot e conferir visualmente: `meta-calorias`/`meta-proteina` ocupam 1 quadrante cada; `sugestao` ocupa 2 de largura × 1 de altura; `calorias`/`proteina`/`peso` ocupam 2×2 (ainda podem transbordar verticalmente até a Task 3 ajustar a altura do gráfico — isso é esperado nesse ponto, não é regressão desta task); `refeicoes` ocupa 2×3.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/GradeWidgets.tsx web/src/components/CartaoArrastavel.tsx
git commit -m "feat(web): grid do dashboard vira quadrantes fixos de 120px com empacotamento denso"
```

---

### Task 3: Cards com cabeçalho preenchem o quadrante (gráficos + lista de refeições)

**Files:**
- Modify: `web/src/components/CartaoWidget.tsx:12-17,32,33,51` (props + branch `comCabecalho`)
- Modify: `web/src/app/dashboard/page.tsx:108-127` (prop `scroll` em `refeicoes`; prop `altura` nos 3 gráficos)

**Interfaces:**
- Produces: `CartaoWidget` ganha prop opcional `scroll?: boolean` (default `false`).
- Consumes: `GraficoBarras`/`GraficoPeso` já aceitam prop `altura?: number` (sem mudança nesses componentes).

- [ ] **Step 1: Adicionar a prop `scroll` em `CartaoWidget.tsx`**

No type `Props` (linhas 12-17), adicionar `scroll?: boolean;`. Na assinatura da função (linha 24), adicionar `scroll = false` à desestruturação.

- [ ] **Step 2: Fazer o `Card` preencher o quadrante**

Na branch `comCabecalho` (linha 32), adicionar `h-full flex flex-col` à className do `Card`:
```tsx
<Card className="cartao-vidro flex h-full flex-col rounded-2xl border backdrop-blur-xl" style={ESTILO_VIDRO}>
```

- [ ] **Step 3: Cabeçalho com altura natural, conteúdo preenchendo o resto**

No `CardHeader` (linha 33), adicionar `shrink-0` à className. No `CardContent` (linha 51), trocar `{aberto && <CardContent>{children}</CardContent>}` por:
```tsx
{aberto && (
  <CardContent className={cn("min-h-0 flex-1", scroll ? "overflow-y-auto" : "overflow-hidden")}>
    {children}
  </CardContent>
)}
```
Precisa importar `cn` de `"cn"` no topo do arquivo (mesmo pacote já usado em `CartaoArrastavel.tsx`).

- [ ] **Step 4: Passar `scroll` e `altura` em `page.tsx`**

- Linha ~109, `refeicoes`: `<CartaoWidget id="refeicoes" titulo="Refeições" comCabecalho scroll>`.
- Linhas ~115, ~120: nas duas chamadas de `<GraficoBarras ... />` (calorias e proteina), adicionar `altura={176}`.
- Linha ~125: na chamada de `<GraficoPeso ... />` (peso), adicionar `altura={176}`.

- [ ] **Step 5: Verificação visual — gráficos**

Dashboard aberto, olhar os 3 widgets `grafico` (calorias/proteina/peso): o card não deve ultrapassar a altura de 2 quadrantes (256px, contando o gap entre as duas linhas). Se sobrar espaço vazio demais ou ainda transbordar, ajustar o valor `176` pra cima ou pra baixo (é um valor calibrado visualmente, não uma conta exata) e repetir até o card caber certinho.

- [ ] **Step 6: Verificação visual — lista de refeições**

Com os dados de seed atuais (6 refeições no dia), confirmar que a lista rola internamente dentro do quadrante (3×120px) sem esticar o card. Testar também o estado vazio (um dia sem refeições, ou simular `refeicoes=[]`) — conferir que o texto "Nenhuma refeição registrada..." aparece normalmente, sem sobra visual estranha.

- [ ] **Step 7: Verificação visual — card colapsado**

Clicar na seta de qualquer widget `comCabecalho` pra colapsar. Esperado: o cabeçalho continua visível, o quadrante mantém o tamanho total (pode sobrar espaço vazio abaixo do cabeçalho) — isso é o trade-off aceito no design, não deve haver esticamento nem quebra visual.

- [ ] **Step 8: Rodar testes unitários**

Run: `cd web && pnpm test:unit`
Expected: PASS (nenhuma mudança de comportamento em `widgets.ts`).

- [ ] **Step 9: Commit**

```bash
git add web/src/components/CartaoWidget.tsx web/src/app/dashboard/page.tsx
git commit -m "feat(web): cards com cabecalho preenchem o quadrante fixo, refeicoes ganha scroll interno"
```

---

### Task 4: Conter a faixa de sugestão dentro do quadrante

**Files:**
- Modify: `web/src/components/CartaoWidget.tsx:57` (branch sem cabeçalho)
- Modify: `web/src/components/BolhaSugestao.tsx:20-23` (div raiz)

**Interfaces:**
- Nenhuma interface nova — só containment visual.

- [ ] **Step 1: Propagar altura na branch sem cabeçalho de `CartaoWidget.tsx`**

Linha 57, trocar `<div className="relative">` por `<div className="relative h-full">`.

- [ ] **Step 2: Conter a altura em `BolhaSugestao.tsx`**

Linha 20-22, adicionar `flex h-full flex-col overflow-hidden` à className do `<div>` raiz:
```tsx
<div
  className="relative flex h-full flex-col overflow-hidden rounded-2xl p-6 shadow-[0_12px_28px_rgba(255,154,97,0.2)]"
  style={{ background: "linear-gradient(135deg, #ffd9bf, #ffb98a)", color: "var(--ink)" }}
>
```

- [ ] **Step 3: Verificação visual — texto curto e texto longo**

Conferir o widget "Sugestão de refeição" com o cenário atual de dados (texto de 2-3 parágrafos, incluindo a linha extra de `pertoDeDormir` se a hora dos dados de seed cair perto da noite). Confirmar que cabe ou é cortado de forma limpa (`overflow-hidden`) dentro de 1 quadrante (120px), sem vazar pra cima/baixo do card vizinho. Se o corte for muito agressivo no cenário comum (ex: corta o parágrafo principal), reconsiderar com o usuário se `faixa` precisa de `row-span-2` em vez de `row-span-1` — não decidir isso sozinho nesta task, só reportar.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/CartaoWidget.tsx web/src/components/BolhaSugestao.tsx
git commit -m "fix(web): contem a faixa de sugestao dentro do quadrante fixo"
```

---

### Task 5: Verificação end-to-end (regressão completa)

**Files:**
- Nenhum arquivo novo — só verificação.

- [ ] **Step 1: Rodar a suíte de testes unitários completa**

Run: `cd web && pnpm test:unit`
Expected: PASS, todos os testes.

- [ ] **Step 2: Build de produção**

Run: `cd web && pnpm build`
Expected: build sem erros de tipo ou lint bloqueante.

- [ ] **Step 3: Verificar responsividade em largura estreita**

Redimensionar a janela/viewport pra simular mobile (1 coluna). Confirmar que os `row-span` continuam corretos (altura dos quadrantes não muda com a contagem de colunas) e que nenhum widget transborda ou se sobrepõe.

- [ ] **Step 4: Confirmar que a regressão do drag'n'drop não voltou**

Em modo de edição, arrastar um widget `sm` (ex: "Calorias" resumo) por cima de um widget `grafico` ou `lista` (ex: "Refeições") com um arrasto real contínuo (não só um clique). Confirmar visualmente que o vizinho NÃO infla/estica durante o arrasto (mesma verificação já feita antes deste redesign — só confirmando que o novo grid de quadrantes não reabriu o problema). Soltar e confirmar que a reordenação final ocorre corretamente.

- [ ] **Step 5: Screenshot final do dashboard completo**

Com os dados de seed atuais, tirar um screenshot da página inteira em modo normal (fora de edição) e comparar visualmente com a referência que o usuário mandou — confirmar que o resultado bate com a intenção (quadrantes do tamanho do card "Calorias", widgets maiores ocupando múltiplos quadrantes, sem buracos grandes/inesperados).

- [ ] **Step 6: Commit (se houver qualquer ajuste feito durante a verificação)**

```bash
git add -A
git commit -m "chore(web): ajustes finais da verificacao do grid de quadrantes"
```
(Pular este commit se nada mudou durante a verificação.)
