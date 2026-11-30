# Editar Metas (proteína, calorias, peso-alvo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que o usuário defina/edite, pela tela web, sua meta de calorias, proteína e peso-alvo (com data-alvo), preservando histórico por versão.

**Architecture:** Estende a tabela `meta` (já versionada por `vigente_desde`) com duas colunas novas de peso-alvo; adiciona RLS de INSERT/UPDATE restrita ao próprio dono; uma Server Action faz `upsert` (chave `usuario_id, vigente_desde`) para permitir reeditar no mesmo dia sem violar o índice único; um formulário em Dialog (mesmo padrão visual de `ListaRefeicoes.tsx`) fica acessível a qualquer momento no dashboard, pré-preenchido com a meta vigente.

**Tech Stack:** Next.js (App Router, Server Actions), Supabase (Postgres + RLS), TypeScript, Tailwind, shadcn/base-ui (`Dialog`, `Input`, `Label`, `Button`).

**Spec:** `docs/superpowers/specs/2026-11-30-editar-metas-design.md`

## Global Constraints

- RLS: toda escrita em `meta` restrita a `usuario_id = auth.uid()` (mesmo padrão de `0002_refeicao_update_delete_proprio.sql`).
- Sem framework de testes automatizados no `web/` — verificação via `npm run build`, `npm run lint` e checagem manual do fluxo.
- Peso-alvo (`meta_peso_kg` + `peso_meta_data`) é opcional como par: os dois preenchidos ou os dois vazios, nunca um só.
- Uma única linha de `meta` por `(usuario_id, vigente_desde)` — reeditar no mesmo dia faz `upsert`, não um novo registro.

## Review Focus

- Reenviar o formulário no mesmo dia (duplo clique, ou editar duas vezes seguidas) não pode estourar erro de constraint única — deve fazer upsert silenciosamente.
- Preencher só `meta_peso_kg` ou só `peso_meta_data` (não os dois) deve ser rejeitado com mensagem clara, não deixar o par inconsistente salvo.
- Calorias/proteína não numéricas, negativas ou vazias devem ser rejeitadas antes do insert (mesmo padrão de `atualizarRefeicao`).
- Usuário sem meta nenhuma ainda (primeira vez) deve conseguir criar a meta pelo mesmo formulário que edita — não é um fluxo separado.
- Usuário autenticado não pode, via manipulação do formulário, escrever meta de outro `usuario_id` — RLS deve ser a defesa real, não só a UI.

---

## Task 1: Migração — colunas de peso-alvo e políticas de escrita em `meta`

**Files:**
- Create: `supabase/migrations/0003_meta_peso_alvo_e_escrita.sql`

**Interfaces:**
- Produces: colunas `meta.meta_peso_kg numeric null`, `meta.peso_meta_data date null`; políticas `meta_insert_proprio` (INSERT) e `meta_update_proprio` (UPDATE) em `meta`, ambas restritas a `usuario_id = auth.uid()`.

- [ ] **Step 1: Escrever a migração**

```sql
-- Adiciona peso-alvo (opcional, par calorias/proteína continua obrigatório)
-- e políticas de escrita em `meta`, hoje só-leitura pelo dashboard web.
-- Reeditar a meta no mesmo dia faz upsert (ver 0003 action) — por isso
-- INSERT e UPDATE precisam estar liberados, não só INSERT.

alter table meta
    add column meta_peso_kg numeric,
    add column peso_meta_data date;

create policy meta_insert_proprio on meta
    for insert with check (usuario_id = auth.uid());

create policy meta_update_proprio on meta
    for update using (usuario_id = auth.uid())
    with check (usuario_id = auth.uid());
```

- [ ] **Step 2: Aplicar a migração no projeto Supabase local/dev e conferir**

Rodar a migração (via `supabase db push` ou o fluxo já usado pelo projeto para aplicar migrations — conferir `supabase/README.md` se houver passo específico). Conferir com uma query manual:

```sql
select column_name from information_schema.columns where table_name = 'meta';
```

Esperado: lista inclui `meta_peso_kg` e `peso_meta_data`.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0003_meta_peso_alvo_e_escrita.sql
git commit -m "feat(db): adiciona peso-alvo e políticas de escrita em meta"
```

---

## Task 2: Leitura — expor peso-alvo no tipo `Meta` e na query

**Files:**
- Modify: `web/src/lib/dados.ts:19-23` (tipo `Meta`), `web/src/lib/dados.ts:38-47` (`obterMetaAtiva`)

**Interfaces:**
- Consumes: nenhuma (task independente, só estende o que já existe).
- Produces: `type Meta = { meta_calorias: number; meta_proteina_g: number; meta_peso_kg: number | null; peso_meta_data: string | null; vigente_desde: string } | null`, usado pela Task 4 (formulário) e pelo `dashboard/page.tsx`.

- [ ] **Step 1: Atualizar o tipo `Meta`**

Em `web/src/lib/dados.ts:19-23`, adicionar `meta_peso_kg: number | null` e `peso_meta_data: string | null` ao tipo.

- [ ] **Step 2: Atualizar o `select` de `obterMetaAtiva`**

Em `web/src/lib/dados.ts:41`, incluir `meta_peso_kg, peso_meta_data` na string do `.select(...)`.

- [ ] **Step 3: Rodar o build para confirmar que não quebrou tipagem**

Run: `npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run build`
Expected: build passa sem erro de tipo relacionado a `Meta`.

- [ ] **Step 4: Commit**

```bash
git add web/src/lib/dados.ts
git commit -m "feat(web): expõe peso-alvo no tipo Meta e na leitura"
```

---

## Task 3: Server Action `definirMeta` (upsert com validação)

**Files:**
- Modify: `web/src/app/dashboard/actions.ts`

**Interfaces:**
- Consumes: `hojeSaoPaulo()` de `@/lib/tempo` (já usado em `dashboard/page.tsx:49`).
- Produces: `export async function definirMeta(formData: FormData): Promise<void>` — lida por um `<form action={...}>` na Task 4. Lança `Error` com mensagem amigável quando a validação falha (mesmo padrão de `atualizarRefeicao`).

- [ ] **Step 1: Implementar `definirMeta(formData: FormData)` em `web/src/app/dashboard/actions.ts`**

Campos esperados no `FormData`: `calorias`, `proteina_g`, `peso_kg` (opcional, string vazia se não preenchido), `peso_meta_data` (opcional, string vazia se não preenchido).

Validações, nessa ordem:
1. `calorias` e `proteina_g` devem ser `Number.isFinite` e > 0 — senão `throw new Error("Preencha calorias e proteína com valores válidos.")`.
2. `peso_kg` e `peso_meta_data`: ou os dois vazios, ou os dois preenchidos (`peso_kg` finito e > 0, `peso_meta_data` uma data não vazia) — senão `throw new Error("Preencha peso-alvo e data juntos, ou deixe os dois em branco.")`.

Implementação: montar o objeto a inserir com `usuario_id` **não** incluído no payload (RLS cuida do dono via sessão — mas atenção: `insert`/`upsert` do Supabase client no servidor, diferente do `update` em `atualizarRefeicao`, precisa do `usuario_id` explícito no payload porque é uma linha nova, não um filtro `.eq()`; buscar o `usuario_id` do dono logado via `supabase.auth.getUser()` antes de montar o payload — seguir o mesmo client de `criarClienteServidor()`).

`vigente_desde` = `hojeSaoPaulo()`.

Fazer:
```ts
const { error } = await supabase
  .from("meta")
  .upsert(
    { usuario_id, meta_calorias: calorias, meta_proteina_g: proteina_g, meta_peso_kg, peso_meta_data, vigente_desde },
    { onConflict: "usuario_id, vigente_desde" },
  );
```
(`meta_peso_kg`/`peso_meta_data` = `null` quando não preenchidos.)

`if (error) throw new Error(error.message);` seguido de `revalidatePath("/dashboard")`.

- [ ] **Step 2: Rodar o build/lint**

Run: `npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run build && npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run lint`
Expected: ambos passam sem erro.

- [ ] **Step 3: Commit**

```bash
git add web/src/app/dashboard/actions.ts
git commit -m "feat(web): action definirMeta com upsert e validação de peso-alvo"
```

---

## Task 4: UI — formulário de meta (criar/editar) no dashboard

**Files:**
- Create: `web/src/components/FormularioMeta.tsx`
- Modify: `web/src/app/dashboard/page.tsx:86-102` (header + aviso de "sem meta")

**Interfaces:**
- Consumes: `definirMeta` (Task 3), tipo `Meta` (Task 2), componentes `Dialog`/`Input`/`Label`/`Button` já usados em `ListaRefeicoes.tsx`.
- Produces: `export default function FormularioMeta({ meta }: { meta: Meta })` — componente client, renderiza um botão (texto "Editar meta" se `meta` existir, "Definir meta" se `null`) que abre um Dialog com o form.

- [ ] **Step 1: Implementar `FormularioMeta` em `web/src/components/FormularioMeta.tsx`**

Seguir o mesmo esqueleto de `ListaRefeicoes.tsx:93-160` (Dialog + `useTransition` + `<form action={...}>`):
- Estado `aberto` (`useState<boolean>`).
- Campos: `calorias` (number, `defaultValue={meta?.meta_calorias}`), `proteina_g` (number, `defaultValue={meta?.meta_proteina_g}`), `peso_kg` (number, opcional, `defaultValue={meta?.meta_peso_kg ?? ""}`), `peso_meta_data` (input `type="date"`, opcional, `defaultValue={meta?.peso_meta_data ?? ""}`).
- No submit: `startTransition(async () => { await definirMeta(formData); setAberto(false); })`.
- Exibir erro de validação lançado pela action (capturar com `try/catch` dentro da transition e guardar num `useState<string | null>` pra renderizar acima do botão de salvar — mesmo padrão simples, sem lib de formulário nova).

- [ ] **Step 2: Acoplar no dashboard**

Em `web/src/app/dashboard/page.tsx`:
- Importar `FormularioMeta` e renderizá-lo ao lado de `BotaoConfiguracoes`/`BotaoSair` (linha ~88-91), passando `meta={meta}`.
- Manter o aviso amber "Nenhuma meta definida ainda." (linhas 98-102) como está — ele já convive bem com o botão de ação ao lado do título.

- [ ] **Step 3: Rodar build e lint**

Run: `npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run build && npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run lint`
Expected: ambos passam sem erro.

- [ ] **Step 4: Verificação manual no navegador**

Rodar `npm --prefix /Users/admin/Repositorio/Pessoal/mystats/web run dev`, logar como dono, abrir o dashboard:
- Caso não haja meta: clicar em "Definir meta", preencher calorias/proteína (peso em branco), salvar — aviso amber some, painéis de progresso passam a refletir a meta.
- Reabrir o formulário, agora com "Editar meta": confirmar que os campos vêm pré-preenchidos.
- Preencher só `peso_kg` sem `peso_meta_data` (ou vice-versa) — confirmar que aparece a mensagem de erro e nada é salvo.
- Preencher os dois (peso + data) e salvar — reabrir e confirmar que persistiu.
- Editar de novo no mesmo dia (qualquer campo) — confirmar que não há erro de duplicidade (upsert funcionando).

- [ ] **Step 5: Commit**

```bash
git add web/src/components/FormularioMeta.tsx web/src/app/dashboard/page.tsx
git commit -m "feat(web): formulário de editar/definir meta no dashboard"
```
