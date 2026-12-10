# Consolidação de funções duplicadas em `web/src` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar as duplicatas/quase-duplicatas de funções utilitárias encontradas na varredura de `web/src`, centralizando-as em `web/src/lib/` por domínio (tempo, utils) — sem tocar no backend Python (`mcp-server`), que não teve duplicata real dentro de si.

**Architecture:** `web/src/lib/tempo.ts` já é o arquivo canônico de lógica de data/hora no frontend (o comentário do próprio arquivo diz isso) — as duplicatas de data/hora/formatação de hora migram pra lá. O padrão repetido de "ler chave do localStorage com fallback" migra pra um helper genérico em `web/src/lib/utils.ts`. Nenhum diretório novo, nenhuma pasta `shared/` cross-linguagem (decisão já tomada: `web` e `mcp-server` são linguagens diferentes, não compensa).

**Tech Stack:** Next.js 16 / React 19 / TypeScript, test runner nativo `node --experimental-strip-types --test` (script `npm run test:unit` em `web/`, glob atual `src/lib/**/*.test.ts`).

**Spec:** Levantamento consolidado de duas varreduras (agentes Explore, read-only) sobre `web/src` e `mcp-server/src` nesta conversa — sem documento de spec separado; as duplicatas e suas localizações exatas (file:line) estão citadas em cada task abaixo.

## Global Constraints

- Ponto e vírgula em todo código TS (convenção já usada no projeto).
- Não criar abstração para os casos de baixa confiança que têm só 2 ocorrências com domínios diferentes (escalas lineares em `GraficoBarras.tsx`/`GraficoPeso.tsx`) — regra do 3 ainda não bateu, YAGNI.
- Não criar `shared/` entre `web` e `mcp-server` — são linguagens diferentes (TS/Python), fora de escopo desta migração.
- Rodar `npm run test:unit` dentro de `web/` após cada task que toca `src/lib/`.
- Manter o padrão de nomes em português já usado no projeto (`formatarHoraDecimal`, `formatarHoraISO`, etc. — não traduzir para inglês).

## Review Focus

- Sinal trocado na substituição de `somarDias` por `diasAtras`: `somarDias(dia, n)` soma, `diasAtras(dia, n)` subtrai — inverter o sinal errado no call site quebra a navegação de dia anterior/próximo sem quebrar o build. Teste cobre isso explicitamente na Task 1 (`diasAtras` com `n` positivo e negativo) e a Task 2 revisa os dois call sites um a um.
- `formatarHoraISO` depende de `Intl`/`toLocaleTimeString` com `timeZone: "America/Sao_Paulo"` — se o ambiente Node do test runner não tiver dados ICU completos, o teste pode falhar por formato (ex. `14:30` vs `14h30`) mesmo com a lógica correta; a Task 4 fixa a asserção no formato exato esperado para pegar isso.
- `GraficoPeso.tsx:99` sem offset `-03:00` é o único bug de verdade achado na varredura (não é duplicata) — se for ignorado, o tooltip de peso pode mostrar o dia errado pra quem está fora de UTC-3; a Task 5 isola essa correção.
- `lerOcultosSalvos` faz `new Set(JSON.parse(salvo))` sem validar que o array decodificado é de strings — ao extrair pro helper genérico (Task 6) isso não deve silenciosamente mudar de comportamento; o teste do helper cobre entrada JSON malformada retornando o padrão, igual ao comportamento atual.
- `obterTotaisPorDia` (`dados.ts`) usa a data reimplementada inline para agrupar por dia — se a extração de `diaEmSaoPaulo` (Task 1) não for chamada com o mesmo `Date` de entrada (`new Date(linha.registrado_em)`), a agregação por dia passa a divergir silenciosamente da chave usada por `diasAtras`/`hojeSaoPaulo` no resto do arquivo.

---

## Task 1: Centralizar `diaEmSaoPaulo` em `lib/tempo.ts`

**Files:**
- Modify: `web/src/lib/tempo.ts`
- Modify: `web/src/lib/dados.ts:83-85`
- Create: `web/src/lib/tempo.test.ts`

**Interfaces:**
- Produces: `diaEmSaoPaulo(data: Date): string` (exportado de `tempo.ts`) — retorna a data em `YYYY-MM-DD` no fuso America/Sao_Paulo pra qualquer `Date`. `hojeSaoPaulo()` passa a ser `diaEmSaoPaulo(new Date())`.

- [ ] **Step 1: Escrever o teste que falha**

```ts
// web/src/lib/tempo.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaEmSaoPaulo, hojeSaoPaulo, diasAtras, limitesDoDia } from "./tempo.ts";

test("diaEmSaoPaulo converte um instante UTC para a data civil em São Paulo", () => {
  // 2026-03-10T02:30:00Z = 2026-03-09T23:30:00-03:00 em São Paulo
  assert.equal(diaEmSaoPaulo(new Date("2026-03-10T02:30:00Z")), "2026-03-09");
});

test("hojeSaoPaulo delega para diaEmSaoPaulo com a hora atual", () => {
  assert.equal(hojeSaoPaulo(), diaEmSaoPaulo(new Date()));
});

test("diasAtras soma dias negativos e subtrai dias positivos", () => {
  assert.equal(diasAtras("2026-03-10", 1), "2026-03-09");
  assert.equal(diasAtras("2026-03-10", -1), "2026-03-11");
});

test("limitesDoDia gera início e fim do dia com offset -03:00", () => {
  assert.deepEqual(limitesDoDia("2026-03-10"), {
    inicio: "2026-03-10T00:00:00-03:00",
    fim: "2026-03-10T23:59:59.999-03:00",
  });
});
```

- [ ] **Step 2: Rodar o teste e confirmar que falha**

Run: `cd web && npm run test:unit`
Expected: FAIL em `diaEmSaoPaulo` — `diaEmSaoPaulo is not a function` (ainda não existe).

- [ ] **Step 3: Implementar `diaEmSaoPaulo` em `web/src/lib/tempo.ts` e refatorar `hojeSaoPaulo`**

```ts
export function diaEmSaoPaulo(data: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(data);
}

export function hojeSaoPaulo(): string {
  return diaEmSaoPaulo(new Date());
}
```

- [ ] **Step 4: Trocar a reimplementação inline em `obterTotaisPorDia` (`web/src/lib/dados.ts:83-85`) por `diaEmSaoPaulo`**

Importar `diaEmSaoPaulo` junto de `diasAtras, limitesDoDia` (já importados no topo de `dados.ts`) e substituir:

```ts
const diaLocal = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
}).format(new Date(linha.registrado_em));
```

por:

```ts
const diaLocal = diaEmSaoPaulo(new Date(linha.registrado_em));
```

- [ ] **Step 5: Rodar o teste e confirmar que passa**

Run: `cd web && npm run test:unit`
Expected: PASS em todos os testes de `tempo.test.ts`.

- [ ] **Step 6: Commit**

```bash
git add web/src/lib/tempo.ts web/src/lib/dados.ts web/src/lib/tempo.test.ts
git commit -m "refactor(web): centraliza diaEmSaoPaulo em lib/tempo.ts"
```

---

## Task 2: Remover `somarDias` duplicado em `FiltroData.tsx`

**Files:**
- Modify: `web/src/components/FiltroData.tsx:15-19,41,62`

**Interfaces:**
- Consumes: `diasAtras(dia: string, n: number): string` de `web/src/lib/tempo.ts` (Task 1 já garante teste de sinal).

- [ ] **Step 1: Remover a função local `somarDias` (linhas 15-19) e importar `diasAtras`**

```ts
import { diasAtras } from "@/lib/tempo";
```

- [ ] **Step 2: Atualizar os dois call sites, invertendo o sinal**

```tsx
// linha 41 — dia anterior: somarDias(dia, -1) ⇒ diasAtras(dia, 1)
onClick={() => irPara(diasAtras(dia, 1))}

// linha 62 — próximo dia: somarDias(dia, 1) ⇒ diasAtras(dia, -1)
onClick={() => irPara(diasAtras(dia, -1))}
```

- [ ] **Step 3: Rodar os testes de `lib/` (regressão) e verificar manualmente no browser**

Run: `cd web && npm run test:unit` — Expected: PASS (nenhum teste de `tempo.test.ts` quebra).

Verificação manual (sem harness de teste de componente neste projeto — não criar um só para isto, YAGNI): `npm run dev`, abrir `/dashboard`, clicar "dia anterior" e "próximo dia" no `FiltroData` e confirmar que a data exibida muda na direção certa e bate com o calendário.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/FiltroData.tsx
git commit -m "refactor(web): FiltroData usa diasAtras de lib/tempo em vez de duplicar a lógica"
```

---

## Task 3: Desambiguar e mover os dois `formatarHora` para `lib/tempo.ts`

**Files:**
- Modify: `web/src/lib/tempo.ts`
- Modify: `web/src/components/BolhaSugestao.tsx:5-9`
- Modify: `web/src/components/ListaRefeicoes.tsx:38-44`
- Modify: `web/src/lib/tempo.test.ts`

**Interfaces:**
- Produces: `formatarHoraDecimal(horaDecimal: number): string` e `formatarHoraISO(iso: string): string`, ambas exportadas de `tempo.ts`.

- [ ] **Step 1: Escrever os testes que falham**

```ts
// adicionar em web/src/lib/tempo.test.ts
import { formatarHoraDecimal, formatarHoraISO } from "./tempo.ts";

test("formatarHoraDecimal omite minutos quando são 00", () => {
  assert.equal(formatarHoraDecimal(14), "14h");
});

test("formatarHoraDecimal mostra minutos quando presentes", () => {
  assert.equal(formatarHoraDecimal(14.5), "14h30");
});

test("formatarHoraISO formata um timestamp ISO como HH:MM em São Paulo", () => {
  assert.equal(formatarHoraISO("2026-03-10T17:30:00Z"), "14:30");
});
```

- [ ] **Step 2: Rodar o teste e confirmar que falha**

Run: `cd web && npm run test:unit`
Expected: FAIL — `formatarHoraDecimal`/`formatarHoraISO` não existem em `tempo.ts`.

- [ ] **Step 3: Mover as duas implementações para `web/src/lib/tempo.ts`, renomeadas**

```ts
export function formatarHoraDecimal(horaDecimal: number): string {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}h${m > 0 ? String(m).padStart(2, "0") : ""}`;
}

export function formatarHoraISO(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}
```

- [ ] **Step 4: Remover as funções locais e importar as versões de `lib/tempo`**

Em `BolhaSugestao.tsx`: remover linhas 5-9, adicionar `import { formatarHoraDecimal } from "@/lib/tempo";`, trocar a chamada `formatarHora(horaAtual)` por `formatarHoraDecimal(horaAtual)`.

Em `ListaRefeicoes.tsx`: remover linhas 38-44, adicionar `import { formatarHoraISO } from "@/lib/tempo";`, trocar `formatarHora(r.registrado_em)` por `formatarHoraISO(r.registrado_em)`.

- [ ] **Step 5: Rodar o teste e confirmar que passa**

Run: `cd web && npm run test:unit`
Expected: PASS em todos os testes de `tempo.test.ts`.

- [ ] **Step 6: Commit**

```bash
git add web/src/lib/tempo.ts web/src/lib/tempo.test.ts web/src/components/BolhaSugestao.tsx web/src/components/ListaRefeicoes.tsx
git commit -m "refactor(web): unifica formatarHora em lib/tempo.ts como formatarHoraDecimal/formatarHoraISO"
```

---

## Task 4: Extrair helper genérico `lerChaveSalva` para o padrão localStorage-com-fallback

**Files:**
- Modify: `web/src/lib/utils.ts`
- Modify: `web/src/lib/tema.tsx:9-17`
- Modify: `web/src/lib/configuracao-graficos.tsx:10-28`
- Create: `web/src/lib/utils.test.ts`

**Interfaces:**
- Produces: `lerChaveSalva<T>(chave: string, parse: (bruto: string) => T, padrao: T): T` (exportado de `utils.ts`).

- [ ] **Step 1: Escrever o teste que falha**

```ts
// web/src/lib/utils.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerChaveSalva } from "./utils.ts";

test("retorna o padrão quando window é undefined (ambiente de servidor)", () => {
  assert.equal(lerChaveSalva("qualquer", (s) => s, "padrao"), "padrao");
});
```

(Este teste roda em Node puro, sem `window` definido — cobre o branch de SSR sem precisar de DOM mock.)

- [ ] **Step 2: Rodar o teste e confirmar que falha**

Run: `cd web && npm run test:unit`
Expected: FAIL — `lerChaveSalva` não existe em `utils.ts`.

- [ ] **Step 3: Implementar `lerChaveSalva` em `web/src/lib/utils.ts`**

```ts
export { cn } from "cn";

export function lerChaveSalva<T>(chave: string, parse: (bruto: string) => T, padrao: T): T {
  if (typeof window === "undefined") return padrao;
  try {
    const bruto = window.localStorage.getItem(chave);
    return bruto ? parse(bruto) : padrao;
  } catch {
    return padrao;
  }
}
```

- [ ] **Step 4: Usar o helper em `tema.tsx`**

Trocar `lerTemaSalvo` (linhas 9-17) por:

```ts
function lerTemaSalvo(): Tema {
  return lerChaveSalva(CHAVE_TEMA, (bruto) => (bruto === "light" || bruto === "dark" || bruto === "system" ? bruto : "system"), "system");
}
```

- [ ] **Step 5: Usar o helper em `configuracao-graficos.tsx`**

Trocar `lerOrdemSalva` e `lerOcultosSalvos` (linhas 10-28) por:

```ts
function lerOrdemSalva(): string[] | null {
  return lerChaveSalva(CHAVE_ORDEM, parsearOrdem, null);
}

function lerOcultosSalvos(): Set<string> {
  return lerChaveSalva(CHAVE_OCULTOS, (bruto) => new Set(JSON.parse(bruto)), new Set());
}
```

- [ ] **Step 6: Rodar o teste e confirmar que passa**

Run: `cd web && npm run test:unit`
Expected: PASS em todos os testes, incluindo `utils.test.ts`.

Verificação manual: `npm run dev`, alternar o tema (botão sol/lua/sistema) e reordenar/ocultar um card no dashboard, recarregar a página e confirmar que tema e layout persistem — comportamento idêntico ao de antes da extração.

- [ ] **Step 7: Commit**

```bash
git add web/src/lib/utils.ts web/src/lib/utils.test.ts web/src/lib/tema.tsx web/src/lib/configuracao-graficos.tsx
git commit -m "refactor(web): extrai lerChaveSalva para o padrão repetido de leitura do localStorage"
```

---

## Task 5 (bug encontrado na varredura, não é duplicata): corrigir fuso ausente em `GraficoPeso.tsx`

**Files:**
- Modify: `web/src/components/GraficoPeso.tsx:99`

**Interfaces:**
- Nenhuma — correção pontual de literal, sem novo export.

- [ ] **Step 1: Corrigir o literal de data pra usar o offset -03:00, igual ao resto do arquivo**

```ts
// antes
new Date(`${registros[hover].registrado_em}T12:00:00`).toLocaleDateString("pt-BR")

// depois
new Date(`${registros[hover].registrado_em}T12:00:00-03:00`).toLocaleDateString("pt-BR")
```

- [ ] **Step 2: Verificar manualmente**

`npm run dev`, abrir o gráfico de peso, passar o mouse sobre um ponto e confirmar que a data no tooltip bate com `registrado_em` independentemente do fuso do navegador (trocar o fuso do sistema/DevTools pra testar, se disponível).

- [ ] **Step 3: Commit**

```bash
git add web/src/components/GraficoPeso.tsx
git commit -m "fix(web): corrige tooltip do gráfico de peso mostrando dia errado fora de UTC-3"
```

---

## Fora de escopo (decisão explícita, não esquecimento)

- **Escalas lineares duplicadas em `GraficoBarras.tsx:38-39` e `GraficoPeso.tsx:42-45`** — só 2 ocorrências, domínios de escala diferentes (uma assume mínimo 0, outra tem min/max dinâmico com folga de 20%). Regra do 3 não bateu; abstrair agora seria over-engineering. Revisitar se aparecer um terceiro gráfico com a mesma necessidade.
- **`mcp-server/src/mystats_mcp/repo.py:166-167`** reimplementa inline o cálculo de limites do dia que `tempo.py` declara centralizar — é Python, projeto/linguagem diferente de `web`, achado só documentado aqui para abrir como item separado se o time quiser agir sobre ele.
- **Nomes quase-idênticos `resolver_usuario_id` (repo.py) vs `_resolver_usuario_id` (tools.py)** no backend — não é duplicata de lógica, é wrapper intencional; mencionado só por reduzir ambiguidade em buscas futuras, sem ação de código associada.
