# Design: Editar Metas (proteína, calorias, peso-alvo)

## Intenção

Permitir que o usuário defina/edite suas metas de proteína, calorias e peso
(com data-alvo) pela tela web — hoje só é possível via bot/MCP. Isso também
começa a acumular histórico de metas, que mais pra frente alimenta uma
modelagem de crescimento corporal (meta-análise cruzando metas + exercícios +
alimentação + peso).

## Goals

- Formulário na tela web para definir uma nova meta (proteína, calorias,
  peso-alvo, data-alvo do peso).
- Cada edição cria uma **nova versão** (linha nova, `vigente_desde` = hoje),
  preservando o histórico — nunca sobrescreve uma edição de outro dia.
- Uma única meta "vigente" por vez (a mais recente), sem metas concorrentes
  — confirmado com o usuário: metas de peso são pontuais, não há cenário de
  múltiplas metas de peso intermediárias simultâneas.

## Non-goals (por enquanto)

- Múltiplas metas de peso intermediárias simultâneas.
- Qualquer modelagem/previsão de crescimento corporal em si — trabalho
  futuro, quando houver dados acumulados suficientes.

## Constraints

- Seguir o padrão já estabelecido no projeto: Supabase RLS por
  `usuario_id = auth.uid()`, Server Actions do Next.js (`"use server"`), sem
  ORM.
- Respeitar a decisão arquitetural já existente (D6) de versionar a tabela
  `meta` por tempo (`vigente_desde`).
- Sem framework de testes automatizados no `web/` hoje — verificação segue o
  padrão já usado no projeto: `npm run build` + `npm run lint` + checagem
  manual do fluxo (ver `docs/arquitetura-mystats.md`).

## Approaches (consideradas)

1. **Estender a tabela `meta` existente** com `meta_peso_kg` e
   `peso_meta_data`, mantendo o versionamento por `vigente_desde`. **Escolhida** —
   consistente com D6, barata, reaproveita leitura/escrita já modeladas.
2. Tabela `meta_peso` separada, versionada independentemente de
   calorias/proteína. Rejeitada: adiciona complexidade (duas tabelas, dois
   fluxos de UI) sem necessidade concreta hoje (YAGNI) — nada hoje sugere que
   peso precise de uma cadência de edição diferente de calorias/proteína.
3. Tornar `meta` editável em lugar (UPDATE em vez de novo INSERT),
   perdendo o histórico por versão. Rejeitada: destrói justamente o dado
   que o usuário quer acumular para a modelagem futura.

## Decisões de implementação (resolvidas durante o detalhamento do plano)

- A tabela `meta` tem índice único `(usuario_id, vigente_desde)` — duas
  edições no mesmo dia colidiriam num INSERT simples. Decisão: a Server
  Action faz **upsert** com `onConflict: "usuario_id, vigente_desde"`, e a
  migração adiciona políticas RLS de **INSERT e UPDATE** (hoje só há
  SELECT). Isso mantém "uma linha por dia" e permite reeditar no mesmo dia
  sem erro, sem abrir mão do histórico entre dias diferentes.
- Peso-alvo é opcional como conjunto: se `meta_peso_kg` for preenchido,
  `peso_meta_data` é obrigatório, e vice-versa (não faz sentico ter um sem
  o outro).

## O que fica a cargo de quem implementar

- Nomes exatos de variáveis/labels na UI, dentro do padrão já usado em
  `ListaRefeicoes.tsx`.
- Validação de ranges (calorias/proteína/peso dentro de limites razoáveis).
- Textos de erro exibidos ao usuário.
