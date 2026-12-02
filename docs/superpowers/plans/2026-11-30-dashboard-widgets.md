# Grid de widgets organizáveis — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir as duas colunas fixas do dashboard por um grid único e reordenável, onde cada widget tem um tamanho fixo (sm/md/lg) que nunca fica menor que uma largura mínima legível, e onde adicionar um widget novo é uma única entrada de registro.

**Architecture:** Um registro único de metadata (`web/src/lib/widgets.ts`) substitui a fiação manual hoje espalhada em 3 lugares (`GRAFICOS` em `page.tsx`, os arrays `colEsquerda`/`colDireita`, e `COLUNAS_PADRAO` em `configuracao-graficos.tsx`). O estado de ordenação vira uma lista plana (não mais um mapa de 2 colunas), reordenável com uma única `SortableContext` do `@dnd-kit` (`rectSortingStrategy`). O layout visual é um CSS Grid Tailwind responsivo (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) onde cada widget ocupa `col-span-1/2/3` conforme seu tamanho — o navegador decide quantas colunas cabem, nunca comprimindo abaixo do que o span garante.

**Tech Stack:** Next.js 16 (App Router, Server Components), React 19, TypeScript, Tailwind v4, `@dnd-kit/core` + `@dnd-kit/sortable` (já instalados, sem dependência nova), Node `--experimental-strip-types --test` para a lógica pura (sem framework de testing novo), Playwright (`playwright-cli`) para verificação de UI/DOM.

**Spec:** `docs/superpowers/specs/2026-11-30-dashboard-widgets-design.md`

## Global Constraints

- Sem dependências novas — usa só `@dnd-kit/core`/`@dnd-kit/sortable`, já instalados.
- Sem framework de testing novo — lógica pura via `node --experimental-strip-types --test`; verificação de UI/DOM via Playwright (o projeto não tem test runner de UI hoje; não é regressão introduzir um).
- Nomenclatura em português, convenção do domínio (ids, títulos, nomes de componentes/funções).
- `page.tsx` continua Server Component — o registro de widgets é só metadata (id/título/tamanho), sem fetch; quem monta o JSX com dados do Supabase continua sendo `page.tsx`.
- Largura mínima de coluna: **300px**.
- Tamanho é uma propriedade fixa do widget (`sm`=1 coluna, `md`=até 2, `lg`=até 3) — sem resize manual pelo usuário.
- Chave de `localStorage` muda para `mystats:widgets:ordem` (lista plana); a chave antiga (`mystats:colunas`) fica órfã, sem migração — a reordenação manual feita antes dessa mudança se perde uma vez.
- Cabeçalho colapsável (título + chevron) é opt-in por widget (`comCabecalho`), não universal — os widgets compactos (Meta Calorias, Meta Proteína, Sugestão) continuam sem cabeçalho, do jeito que são hoje.

## Review Focus

- Um widget novo adicionado ao `WIDGETS_PADRAO` depois que o usuário já tem uma ordem salva no `localStorage` deve aparecer no final da lista, não ficar invisível pra sempre.
- Um id que estava salvo no `localStorage` mas foi removido do registro (widget descontinuado) não pode quebrar a reconciliação nem aparecer como item fantasma.
- `localStorage` ausente, vazio ou com JSON incompatível (modo privado, formato antigo `{esquerda,direita}`) deve cair pro padrão (`WIDGETS_PADRAO` em ordem), sem quebrar a página.
- Arrastar qualquer widget `lg` (gráfico) para qualquer posição do grid, em mobile (390px)/tablet (768px)/desktop largo (1920px), nunca pode renderizar abaixo de ~300px de largura — é o bug original que motivou essa mudança.
- Ocultar "Refeições" (capacidade nova — antes não existia) e restaurá-la pelo botão de restaurar deve funcionar simetricamente aos outros widgets.

---

### Task 1: Registro de widgets e reconciliação de ordem

**Files:**
- Create: `web/src/lib/widgets.ts`
- Test: `web/src/lib/widgets.test.ts`

**Interfaces:**
- Consumes: nada (módulo raiz, sem dependências do projeto).
- Produces:
  - `export type TamanhoWidget = "sm" | "md" | "lg"`
  - `export type WidgetDef = { id: string; titulo: string; tamanho: TamanhoWidget }`
  - `export const WIDGETS_PADRAO: WidgetDef[]`
  - `export const TAMANHO_COL_SPAN: Record<TamanhoWidget, string>`
  - `export function resolverOrdem(salvos: string[] | null, registro?: WidgetDef[]): string[]`

- [ ] **Step 1: Write the failing tests**

```ts
// web/src/lib/widgets.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolverOrdem, WIDGETS_PADRAO, type WidgetDef } from "./widgets";

test("sem ordem salva, usa a ordem padrão do registro", () => {
  assert.deepEqual(
    resolverOrdem(null, WIDGETS_PADRAO),
    WIDGETS_PADRAO.map((w) => w.id),
  );
});

test("widget novo no registro, ausente da ordem salva, entra no final", () => {
  const registro: WidgetDef[] = [
    { id: "a", titulo: "A", tamanho: "sm" },
    { id: "b", titulo: "B", tamanho: "sm" },
  ];
  assert.deepEqual(resolverOrdem(["a"], registro), ["a", "b"]);
});

test("id salvo que não existe mais no registro é descartado", () => {
  const registro: WidgetDef[] = [{ id: "a", titulo: "A", tamanho: "sm" }];
  assert.deepEqual(resolverOrdem(["fantasma", "a"], registro), ["a"]);
});

test("ordem salva válida é preservada tal qual", () => {
  const registro: WidgetDef[] = [
    { id: "a", titulo: "A", tamanho: "sm" },
    { id: "b", titulo: "B", tamanho: "sm" },
  ];
  assert.deepEqual(resolverOrdem(["b", "a"], registro), ["b", "a"]);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --experimental-strip-types --test src/lib/widgets.test.ts` (dentro de `web/`)
Expected: FAIL — `widgets.ts` ainda não existe (erro de módulo não encontrado).

- [ ] **Step 3: Implement `web/src/lib/widgets.ts`**

`WIDGETS_PADRAO` tem exatamente estas 7 entradas, nesta ordem (preserva a ordem visual padrão de hoje: coluna esquerda antiga primeiro, depois a direita):

```ts
export const WIDGETS_PADRAO: WidgetDef[] = [
  { id: "meta-calorias", titulo: "Resumo de calorias", tamanho: "sm" },
  { id: "meta-proteina", titulo: "Resumo de proteína", tamanho: "sm" },
  { id: "sugestao", titulo: "Sugestão de refeição", tamanho: "md" },
  { id: "refeicoes", titulo: "Refeições", tamanho: "md" },
  { id: "calorias", titulo: "Calorias", tamanho: "lg" },
  { id: "proteina", titulo: "Proteínas", tamanho: "lg" },
  { id: "peso", titulo: "Peso", tamanho: "lg" },
];

export const TAMANHO_COL_SPAN: Record<TamanhoWidget, string> = {
  sm: "col-span-1",
  md: "col-span-1 sm:col-span-2",
  lg: "col-span-1 sm:col-span-2 lg:col-span-3",
};
```

`resolverOrdem(salvos, registro = WIDGETS_PADRAO)`: se `salvos` for `null`, retorna `registro.map(w => w.id)`. Caso contrário, retorna `[...salvos.filter(id => registro.some(w => w.id === id)), ...registro.filter(w => !salvos.includes(w.id)).map(w => w.id)]`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --experimental-strip-types --test src/lib/widgets.test.ts` (dentro de `web/`)
Expected: PASS — 4 testes.

- [ ] **Step 5: Add npm script and commit**

Adicionar em `web/package.json` → `"scripts"`: `"test:unit": "node --experimental-strip-types --test src/lib/**/*.test.ts"`.

```bash
git add web/src/lib/widgets.ts web/src/lib/widgets.test.ts web/package.json
git commit -m "feat(web): registro único de widgets e reconciliação de ordem"
```

---

### Task 2: Grid reordenável, substituindo as 2 colunas fixas

**Files:**
- Modify: `web/src/lib/configuracao-graficos.tsx`
- Modify: `web/src/components/CartaoArrastavel.tsx`
- Create: `web/src/components/GradeWidgets.tsx`
- Create: `web/src/components/CartaoWidget.tsx`
- Modify: `web/src/app/dashboard/page.tsx`
- Delete: `web/src/components/PainelCartoesDuasColunas.tsx`
- Delete: `web/src/components/ColunaDroppable.tsx`
- Delete: `web/src/components/CardColapsavel.tsx`
- Delete: `web/src/components/SecaoGrafico.tsx`
- Delete: `web/src/components/ControleOcultar.tsx`

**Interfaces:**
- Consumes (de Task 1): `WIDGETS_PADRAO`, `TamanhoWidget`, `WidgetDef`, `TAMANHO_COL_SPAN`, `resolverOrdem` de `@/lib/widgets`.
- Consumes (inalterados): `useDroppable`/`useSortable`/`DndContext`/`SortableContext`/`arrayMove` de `@dnd-kit/*`; `Card`/`CardHeader`/`CardTitle`/`CardAction`/`CardContent` de `@/components/ui/card`; `BotaoOcultarCartao`; `RestaurarGraficos` (sem mudança — já aceita `{id,titulo}[]`, que é exatamente a forma de `WIDGETS_PADRAO`).
- Produces:
  - `useConfiguracaoGraficos()` passa a retornar `{ ocultos, modoEdicao, ordem: string[], alternarModoEdicao, ocultar, exibir, setOrdem: Dispatch<SetStateAction<string[]>> }` — **remove `colunas`/`setColunas`**.
  - `CartaoArrastavel({ id, tamanho, children }: { id: string; tamanho: TamanhoWidget; children: React.ReactNode })` — mesmo comportamento de drag de hoje, acrescido do `className` de `TAMANHO_COL_SPAN[tamanho]`.
  - `CartaoWidget({ id, titulo, comCabecalho, children }: { id: string; titulo: string; comCabecalho?: boolean; children: React.ReactNode })` default export.
  - `GradeWidgets({ widgets }: { widgets: { id: string; titulo: string; tamanho: TamanhoWidget; node: React.ReactNode }[] })` default export — uma única `SortableContext`/grid, sem conceito de colunas nomeadas.

- [ ] **Step 1: Reescrever `web/src/lib/configuracao-graficos.tsx`**

Trocar `CHAVE_COLUNAS`/`COLUNAS_PADRAO`/`lerColunasSalvas` por:
- `const CHAVE_ORDEM = "mystats:widgets:ordem";`
- `function lerOrdemSalva(): string[] | null` — mesmo padrão try/catch de hoje (`JSON.parse(localStorage.getItem(CHAVE_ORDEM))`, retorna `null` se ausente ou se o parse falhar).
- `const [ordem, setOrdemBase] = useState<string[]>(() => resolverOrdem(lerOrdemSalva(), WIDGETS_PADRAO));`
- `setOrdem` com a mesma forma de `setColunas` de hoje (aceita função ou valor, persiste via `localStorage.setItem(CHAVE_ORDEM, JSON.stringify(resultado))` dentro de um try/catch).
- Atualizar o tipo `ConfiguracaoGraficos` e o valor do `Provider` pra expor `ordem`/`setOrdem` no lugar de `colunas`/`setColunas`. `ocultos`/`modoEdicao`/`alternarModoEdicao`/`ocultar`/`exibir` não mudam.

- [ ] **Step 2: Adicionar `tamanho` em `web/src/components/CartaoArrastavel.tsx`**

Assinatura nova: `CartaoArrastavel({ id, tamanho, children }: { id: string; tamanho: TamanhoWidget; children: React.ReactNode })`. Mesma lógica de `useSortable` de hoje; o `className` do `div` raiz passa a ser `cn(TAMANHO_COL_SPAN[tamanho], modoEdicao && "cursor-grab active:cursor-grabbing")` (usar o `cn` já importado em `components/ui/card.tsx`, de `"cn"`).

- [ ] **Step 3: Criar `web/src/components/CartaoWidget.tsx`**

Lê `ocultos`/`modoEdicao`/`ocultar` de `useConfiguracaoGraficos()`. Se `ocultos.has(id)`, retorna `null`.

Se `comCabecalho` for `true` (comportamento de hoje em `CardColapsavel`+`SecaoGrafico` fundidos): `Card` com `CardHeader` clicável (chevron que gira, `onClick` alterna um `useState<boolean>` local `aberto` — default `true`) contendo `CardTitle` com o `titulo`, e `CardAction` com `BotaoOcultarCartao` (montado sempre — opacidade/`pointer-events` condicionados a `modoEdicao`, pelo mesmo motivo do comentário já existente em `SecaoGrafico.tsx`: não redimensionar o card ao entrar/sair do modo de edição). `CardContent` só renderiza `children` quando `aberto`.

**Bugfix embutido:** o `CardHeader` de hoje usa `ring-1 ring-transparent hover:ring-[var(--glass-border)]` pra indicar que é clicável — esse anel não acompanha o arredondamento do `Card` inteiro e deixa uma linha reta visível na borda entre cabeçalho e conteúdo ao passar o mouse (bug reportado). Trocar por um tingimento de fundo, sem anel: `className="cursor-pointer select-none rounded-t-2xl transition-colors hover:bg-black/[0.03] active:bg-black/[0.06] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.07]"`.

Se `comCabecalho` for `false`/omitido (comportamento de hoje em `ControleOcultar`): `<div className="relative">{children}{modoEdicao && <div className="absolute top-3 right-3 z-10" onClick={(e) => e.stopPropagation()}><BotaoOcultarCartao titulo={titulo} onOcultar={() => ocultar(id)} /></div>}</div>`.

- [ ] **Step 4: Criar `web/src/components/GradeWidgets.tsx`**

Substitui `PainelCartoesDuasColunas.tsx` + `ColunaDroppable.tsx`. Um único `DndContext` (mesmos `sensores` de hoje: `PointerSensor` com `activationConstraint: { delay: 250, tolerance: 8 }` + `KeyboardSensor`) envolvendo uma única `SortableContext` com `strategy={rectSortingStrategy}` (import de `@dnd-kit/sortable` — estratégia feita pra grid 2D, ao contrário da `verticalListSortingStrategy` de hoje feita pra lista única).

`const porId = new Map(widgets.map((w) => [w.id, w]));` (lookup, mesmo padrão que `PainelCartoesDuasColunas.tsx` já usa hoje antes de ser apagado). `ordemVisivel = ordem.filter(id => !ocultos.has(id) && porId.has(id))`. Container: `<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">` envolvendo `ordemVisivel.map(id => <CartaoArrastavel key={id} id={id} tamanho={porId.get(id)!.tamanho}>{porId.get(id)!.node}</CartaoArrastavel>)`.

`aoSoltar(evento: DragEndEvent)`: `const {active, over} = evento; if (!over || active.id === over.id) return; setOrdem((atual) => arrayMove(atual, atual.indexOf(String(active.id)), atual.indexOf(String(over.id))));` — sem lógica de cruzar colunas (não existe mais "coluna"; é uma lista única).

`const [idAtivo, setIdAtivo] = useState<string | null>(null);` com `onDragStart={(e) => setIdAtivo(String(e.active.id))}` e `onDragEnd` limpando pra `null` além de chamar `aoSoltar`. Manter um `DragOverlay` simples (renderiza `idAtivo ? porId.get(idAtivo)?.node : null`, sem lock de largura — não é mais necessário sem colunas de larguras diferentes).

- [ ] **Step 5: Reescrever a montagem de widgets em `web/src/app/dashboard/page.tsx`**

Remover a constante `GRAFICOS`, os arrays `colEsquerda`/`colDireita`, e o uso de `PainelCartoesDuasColunas`. No lugar, montar:

```ts
const nodePorId: Record<string, React.ReactNode> = {
  "meta-calorias": <CartaoWidget id="meta-calorias" titulo="Resumo de calorias"><PainelMetaUnica ... /></CartaoWidget>,
  "meta-proteina": <CartaoWidget id="meta-proteina" titulo="Resumo de proteína"><PainelMetaUnica ... /></CartaoWidget>,
  ...(sugestao ? { sugestao: <CartaoWidget id="sugestao" titulo="Sugestão de refeição"><BolhaSugestao sugestao={sugestao} /></CartaoWidget> } : {}),
  refeicoes: <CartaoWidget id="refeicoes" titulo="Refeições" comCabecalho><ListaRefeicoes refeicoes={refeicoesDoDia} /></CartaoWidget>,
  calorias: <CartaoWidget id="calorias" titulo="Calorias" comCabecalho><GraficoBarras ... /></CartaoWidget>,
  proteina: <CartaoWidget id="proteina" titulo="Proteínas" comCabecalho><GraficoBarras ... /></CartaoWidget>,
  peso: <CartaoWidget id="peso" titulo="Peso" comCabecalho><GraficoPeso ... /></CartaoWidget>,
};
const widgets = WIDGETS_PADRAO.filter((w) => w.id in nodePorId).map((w) => ({ ...w, node: nodePorId[w.id] }));
```

(preservar exatamente as props que cada componente já recebe hoje — `atual`/`meta`/`unidade`/`corCheia`/`corTrilha` em `PainelMetaUnica`, `pontos`/`meta`/`corSerie`/`unidade` em `GraficoBarras`, etc.)

Trocar `<div className="grid grid-cols-1 gap-8 lg:grid-cols-[360px_1fr]"><PainelCartoesDuasColunas ... /></div>` por `<GradeWidgets widgets={widgets} />`. Trocar `RestaurarGraficos graficos={GRAFICOS}` por `RestaurarGraficos graficos={WIDGETS_PADRAO}` (mesma forma `{id,titulo}[]`, sem mudança no componente). Trocar `max-w-5xl` por `max-w-7xl` no `<main>`.

- [ ] **Step 6: Apagar os componentes substituídos**

```bash
git rm web/src/components/PainelCartoesDuasColunas.tsx web/src/components/ColunaDroppable.tsx web/src/components/CardColapsavel.tsx web/src/components/SecaoGrafico.tsx web/src/components/ControleOcultar.tsx
```

- [ ] **Step 7: Verificar com typecheck**

Run: `npx tsc --noEmit` (dentro de `web/`)
Expected: sem erros — nenhum arquivo apagado é mais importado em lugar nenhum.

- [ ] **Step 8: Verificação end-to-end com Playwright, cobrindo os 5 itens do Review Focus**

Com `npm run dev` rodando (porta local), usando `playwright-cli` (mesmo fluxo já usado nesta sessão para as correções anteriores):

1. **Widget novo + ordem salva antiga**: `localstorage-set mystats:widgets:ordem '["peso","calorias"]'`, recarregar — confirmar via `eval` que o DOM renderiza TODOS os 7 widgets (os 2 salvos primeiro, na ordem salva, seguidos pelos 5 ausentes na ordem do registro).
2. **Id fantasma**: `localstorage-set mystats:widgets:ordem '["não-existe","peso"]'`, recarregar — confirmar que não quebra (sem erro no console) e que "não-existe" não aparece em lugar nenhum.
3. **`localStorage` corrompido**: `localstorage-set mystats:widgets:ordem 'não é json'`, recarregar — confirmar que cai pro padrão (ordem de `WIDGETS_PADRAO`) sem erro.
4. **Largura mínima em 3 breakpoints**: `resize 390 844` / `768 1024` / `1920 1080`; em cada um, arrastar "Calorias" (lg) pra primeira posição e, via `eval`, ler `getBoundingClientRect().width` do card — afirmar `>= 300` nos três.
5. **Ocultar/restaurar Refeições**: ligar modo de edição, clicar no X de "Refeições", confirmar que some do grid e aparece no botão de restaurar; clicar em restaurar, confirmar que volta.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat(web): grid de widgets reordenável substitui as 2 colunas fixas"
```

---

### Task 3: Regressão final

**Files:** nenhum arquivo novo — só verificação.

**Interfaces:** nenhuma (task só de verificação).

- [ ] **Step 1: Typecheck completo**

Run: `npx tsc --noEmit` (dentro de `web/`)
Expected: PASS, sem erros.

- [ ] **Step 2: Build de produção**

Run: `npm run build` (dentro de `web/`)
Expected: PASS — confirma que não sobrou import quebrado nem código morto que só o dev server tolera.

- [ ] **Step 3: Rodar os testes de unidade**

Run: `npm run test:unit` (dentro de `web/`)
Expected: PASS — os 4 testes de `widgets.test.ts`.

- [ ] **Step 4: Conferir que não sobrou arquivo órfão**

Run: `grep -rl "PainelCartoesDuasColunas\|ColunaDroppable\|CardColapsavel\|SecaoGrafico\|ControleOcultar" web/src` (dentro da raiz do repo)
Expected: nenhum resultado.

- [ ] **Step 5: Commit (se o Step 2 tiver gerado artefatos de build versionados por engano, descartar antes)**

```bash
git status --short
```

Expected: árvore limpa (nada pendente além do que já foi commitado nas Tasks 1 e 2).
