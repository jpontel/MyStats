# MyStats — Arquitetura Técnica

Documento de referência para a migração do artifact atual (dashboard "Diário Alimentar", mantido manualmente numa planilha do Google) para um app web com banco de dados próprio e um servidor de integração (exposto como ferramentas MCP e como API HTTP) que permite que múltiplos clientes (Claude, bot do WhatsApp) registrem dados e que o app web consulte os mesmos dados.

**Importante**: o bot do WhatsApp (`agente/`) é compartilhado por vários números/pessoas, não só pelo dono. O MyStats precisa isolar os dados de cada pessoa que registra algo pelo bot — ver seção 3.1 (`usuario`) e D13.

Última atualização: 2026-11-29 (revisado após 2ª rodada de crítica técnica adversarial, focada em multi-tenant).

---

## 1. Contexto

Hoje o fluxo é:

1. O usuário conta no chat o que comeu.
2. O Claude estima calorias e proteína e grava uma linha na planilha do Google.
3. Um artifact (dashboard em HTML/React) lê a planilha e mostra: resumo do dia vs. meta, refeições do dia, gráficos de calorias/proteína por dia, peso, e uma visão semana-a-semana que cruza essas médias com dados de treino vindos do Hevy (consultado ao vivo, não armazenado na planilha).

O objetivo desta mudança é sair do modelo "planilha + artifact manual" para um app persistente, acessível via web, onde o registro de dados pode vir de qualquer cliente (Claude, bot do WhatsApp, formulário web) através de uma única camada de integração.

---

## 2. Arquitetura

```
┌─────────────┐          ┌──────────────────────────┐     ┌──────────────┐
│  Claude      │          │  agente/ (ADK + Gemini)   │     │  Dashboard   │
│  (chat, só o │          │  — atende N pessoas no     │     │  Web (app)   │
│  dono, host  │          │  WhatsApp; wrapper Python   │     │  (só o dono) │
│  MCP real)   │          │  injeta numero_whatsapp     │     │              │
│              │          │  confiável antes de chamar  │     │              │
└──────┬──────┘          └──────────┬────────────────┘     └──────┬───────┘
       │ token do DONO                │ token do BOT (compartilhado) │ lê direto via
       │ (sem numero_whatsapp)         │ + numero_whatsapp por chamada │ API do Supabase
       └─────────────┬─────────────────┘                              │
                     ▼                                                  │
        ┌───────────────────────────────┐                               │
        │     Servidor MCP MyStats        │◄───────────────────────────┘
        │  resolve usuario_id a partir     │
        │  do token (dono) OU do           │
        │  numero_whatsapp (bot) — nunca    │
        │  de um argumento livre do LLM     │
        └────────────┬─────────────────────┘
                     ▼
        ┌─────────────────────────┐    ┌──────────────┐
        │ Supabase (Postgres)       │◄──│ Hevy (externo,│
        │ usuario / refeicao /      │    │ consultado ao │
        │ peso / medida / meta,     │    │ vivo, sem     │
        │ todas com usuario_id      │    │ duplicar dado)│
        └─────────────────────────┘    └──────────────┘
```

### Componentes e responsabilidades

| Componente | Responsabilidade | Por quê |
|---|---|---|
| **Supabase (Postgres)** | Fonte única de verdade dos dados de nutrição, peso e medidas, agora particionada por `usuario_id` | Banco gerenciado com API REST automática (PostgREST) e autenticação prontas — menos código de infraestrutura para manter |
| **Servidor MCP MyStats** | Expor as ferramentas `registrar_refeicao`, `registrar_peso`, `registrar_medida`, `consultar_resumo_nutricao`, `consultar_metas_nutricao`, `definir_metas_nutricao` via MCP (`StreamableHTTP`); resolver **qual `usuario`** cada chamada pertence (ver D13) antes de tocar no banco | Ver D2 revisada (fechada): o bot do WhatsApp **não** é determinístico — `agente/` é um `LlmAgent` do Google ADK rodando Gemini. Implementado (Fase 4): **sem** `MCPToolset` registrado no ADK — ver nota abaixo. Nomes alinhados 1:1 com os wrappers do bot desde D15 (sem tradução) |
| **Dashboard web** | Visualização (mesma composição do artifact atual: resumo do dia, gráficos, peso, semana-a-semana), escopada ao `usuario` dono do app | Lê direto da API do Supabase; não precisa de backend próprio porque não escreve dados, só lê (ver D5) |
| **Hevy (externo)** | Dados de treino | Consultado ao vivo pelo mesmo mecanismo de hoje; não entra no nosso banco |

> **Transporte**: `StreamableHTTP` (HTTP, não stdio) — mesmo transporte usado pelo `notes_toolset` do agente, mas **não** via `MCPToolset`. O MyStats roda como processo HTTP próprio, alcançável tanto pelo `agente/` (mesma rede Docker do bot, ou outra rede que o `.env` do agente aponte) quanto por Claude (via internet, com o conector MCP).
>
> **Mecanismo de integração no agente (Fase 4, implementado — corrige a previsão original deste documento)**: ao inspecionar `agente/src/tools/tools.py`, encontramos um segundo precedente além do `notes_toolset`/`MCPToolset`: tools que precisam injetar identidade (`agendar_alerta`, `cadastrar_pessoa`, `buscar_contato`) **não** usam `MCPToolset` — são funções Python simples que chamam o MCP de destino diretamente via `shared/mcp_client.py` (`chamar_mcp`/`chamar_mcp_texto`), hardcoded ao MCP do próprio bot. Esse é o precedente certo para o MyStats (um MCP server de OUTRO processo, com injeção de identidade), não o de Notes (que não precisa injetar nada, só filtra por admin). Por isso:
> - Criamos `shared/mystats_client.py` (mesmo princípio de `mcp_client.py`, mas com header `Authorization: Bearer` e apontando para `settings.mystats_mcp_url`).
> - As 6 tools do MyStats são funções Python em `tools.py` (`registrar_refeicao`, `registrar_peso`, `registrar_medida`, `consultar_resumo_nutricao`, `consultar_metas_nutricao`, `definir_metas_nutricao`) registradas direto em `root_agent.py:tools=[...]` — **não há `MCPToolset` nem entrada em `_MCP_TOOLS_OCULTAS` para o MyStats**: como não existe toolset registrado, não há nada "cru" para esconder do Gemini. `numero_whatsapp` nunca aparece no schema dessas funções — vem de `request_context.atual()` dentro do wrapper, igual ao padrão de `agendar_alerta`.
> - Kill switch: sem `settings.mystats_mcp_url`, essas 6 tools nem entram na lista `tools=[...]` (mesma convenção de `notes_toolset`).
>
> **Roteamento de tools no agente**: o `agente/` tem um roteador determinístico por regex (`agente/src/client/roteador.py`) que decide uma "rota" por mensagem e restringe quais tools o Gemini enxerga naquele turno. Implementado: rota `"nutricao"` com regex de verbos de comer/pesar/medir + perguntas de resumo/meta, entrada em `_TOOLS_POR_ROTA` com as 6 funções acima, e fragmento em `INSTRUCAO_POR_ROTA["nutricao"]` orientando o Gemini a estimar `calorias`/`proteina_g` (o servidor MCP não faz essa conta — D3).

---

## 3. Modelo de dados

Nomenclatura das entidades e atributos em português, alinhada ao domínio do app (nutrição e acompanhamento físico).

### 3.1. `usuario`

Entidade nova (multi-tenant — ver D13). Cada pessoa que registra dados no MyStats, seja o dono (via Claude) ou qualquer contato do bot (via WhatsApp), tem uma linha aqui.

| Atributo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | uuid (PK) | sim | Identificador único, usado como `usuario_id` nas demais tabelas |
| `numero_whatsapp` | text, `UNIQUE` | não | Número do WhatsApp **normalizado** (ver D14 — não é o valor cru recebido do bot). Nulo apenas para o `usuario` dono quando ele só usa o Claude direto, nunca o bot |
| `eh_dono` | boolean, default `false` | sim | Marca a única linha que corresponde ao dono do app (dashboard web e acesso via Claude direto são sempre dele) |
| `nome` | text | não | Nome de exibição (ex.: vindo do cadastro de contatos do bot), só para UI — nunca usado como identidade |
| `criado_em` | timestamptz | sim (default `now()`) | Timestamp de inserção no banco |

> Linha criada automaticamente (upsert por `numero_whatsapp` **já normalizado**, ver D14) na primeira vez que um contato **registrado** no bot (`registrado = true` no contexto confiável — ver D13) chama uma tool do MyStats. Não existe fluxo de "cadastro" próprio do MyStats — reaproveita o cadastro de contatos que o bot já tem.

### 3.2. `refeicao`

Registro de uma refeição relatada pelo usuário.

| Atributo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | uuid (PK) | sim | Identificador único |
| `usuario_id` | uuid (FK → `usuario.id`) | sim | A quem pertence este registro (ver D13) |
| `registrado_em` | timestamptz | sim | Data/hora da refeição (granularidade de hora é necessária aqui — ver nota abaixo) |
| `tipo_refeicao` | text + `CHECK IN` (`cafe_da_manha`, `almoco`, `lanche`, `jantar`, `outro`) | sim | Categoria da refeição |
| `descricao` | text | sim | O que foi comido, em texto livre (ex.: "2 fatias de pizza de queijo") |
| `calorias` | numeric | sim | Estimativa de calorias (kcal) |
| `proteina_g` | numeric | sim | Estimativa de proteína (g) |
| `origem` | text + `CHECK IN` (`chat`, `whatsapp`, `web`, `migracao_planilha`) | sim | Canal que gerou o registro (ver D10 para `migracao_planilha`) |
| `criado_em` | timestamptz | sim (default `now()`) | Timestamp de inserção no banco |

> **Por que `timestamptz` aqui e `date` em `registro_peso`/`registro_medida`**: peso e medida são, por design, um registro por dia (não faz sentido pesar-se várias vezes e guardar todas); refeição pode ocorrer várias vezes no mesmo dia e precisa da hora para diferenciar café/almoço/lanche/jantar e ordenar cronologicamente. Granularidades diferentes por design, não inconsistência.

### 3.3. `registro_peso`

| Atributo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | uuid (PK) | sim | Identificador único |
| `usuario_id` | uuid (FK → `usuario.id`) | sim | A quem pertence este registro |
| `registrado_em` | date | sim | Data da pesagem |
| `peso_kg` | numeric | sim | Peso em quilogramas |
| `origem` | text + `CHECK IN` (`chat`, `whatsapp`, `web`, `migracao_planilha`) | sim | Canal que gerou o registro |
| `criado_em` | timestamptz | sim (default `now()`) | Timestamp de inserção no banco |

### 3.4. `registro_medida`

Medidas corporais (hoje vazio no artifact, mas já previsto no schema).

| Atributo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | uuid (PK) | sim | Identificador único |
| `usuario_id` | uuid (FK → `usuario.id`) | sim | A quem pertence este registro |
| `registrado_em` | date | sim | Data da medição |
| `quadril_cm` | numeric | não | Circunferência do quadril |
| `cintura_cm` | numeric | não | Circunferência da cintura |
| `coxa_cm` | numeric | não | Circunferência da coxa |
| `braco_cm` | numeric | não | Circunferência do braço |
| `origem` | text + `CHECK IN` (`chat`, `whatsapp`, `web`, `migracao_planilha`) | sim | Canal que gerou o registro |
| `criado_em` | timestamptz | sim (default `now()`) | Timestamp de inserção no banco |

> Pelo menos uma das quatro medidas deve estar presente — validado na aplicação/MCP, não via constraint de banco (ver decisão D7).

### 3.5. `meta`

Metas de calorias e proteína, versionadas no tempo (permite ver qual era a meta vigente em cada data, não só a atual) — **por usuário**, já que cada pessoa tem a sua.

| Atributo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `id` | uuid (PK) | sim | Identificador único |
| `usuario_id` | uuid (FK → `usuario.id`) | sim | A quem pertence esta meta |
| `meta_calorias` | numeric | sim | Meta diária de calorias (kcal) |
| `meta_proteina_g` | numeric | sim | Meta diária de proteína (g) |
| `vigente_desde` | date | sim | A partir de quando essa meta passa a valer |
| `criado_em` | timestamptz | sim (default `now()`) | Timestamp de inserção no banco |

A meta ativa de um `usuario` num dado dia é a de `vigente_desde` mais recente (filtrando por aquele `usuario_id`) que seja `<=` a esse dia.

### 3.6. Fora do escopo do banco próprio

Dados de treino (séries, treinos por semana) **não** têm entidade própria — continuam sendo consultados ao vivo na API do Hevy no momento de montar o dashboard/resumo semanal (decisão D4). Hoje isso só existe para o dono (único com Hevy conectado); se outro `usuario` do bot vier a ter treino rastreado, é um Hevy/credencial à parte, fora de escopo aqui.

---

## 4. Decisões técnicas

Registradas no formato decisão → motivo, para que fiquem rastreáveis quando o contexto não estiver mais fresco.

**D1 — Supabase (Postgres gerenciado) como banco.**
Motivo: API REST e autenticação já vêm prontas, reduzindo código de infraestrutura a escrever e manter. Confirmado com o usuário como preferência entre as opções apresentadas (alternativa seria SQLite + servidor próprio).

**D2 — Servidor MCP único como ponto de escrita, consumido via `MCPToolset` tanto pelo Claude quanto pelo `agente/` do bot (fechada — pendência resolvida).**
Motivo: a versão original levantava a dúvida "o bot é determinístico ou tem LLM?" porque MCP é um protocolo cliente-LLM — só faz sentido quando há um modelo decidindo, a partir de linguagem natural, qual tool chamar. Inspecionando `agente/src/client/root_agent.py`, confirmamos que o bot **tem**, de fato, um LLM no meio: `agente/` é um `LlmAgent` do Google ADK rodando Gemini, e já roda em produção consumindo MCP de verdade — `mcp_toolset` para as tools do próprio bot e `notes_toolset` para Apple Notes (`root_agent.py:67-111`), ambos via `MCPToolset(connection_params=StreamableHTTPConnectionParams(...))`. Não existe mais ambiguidade nem necessidade de uma face HTTP REST paralela (ver seção 2): o servidor MCP MyStats entra na lista `tools=[...]` do `root_agent` exatamente como mais um `MCPToolset`, do mesmo jeito que o de Notes. Claude e o `agente/` não acessam o banco diretamente — só por essas tools.

**D3 — `registrar_refeicao` recebe `calorias` e `proteina_g` já calculados, não faz estimativa no servidor.**
Motivo: quem estima hoje é o LLM do lado do cliente (Claude na conversa, e presumivelmente o LLM por trás do bot do WhatsApp, se houver — ver D2). Replicar essa estimativa no servidor de integração seria duplicar lógica de IA sem necessidade (YAGNI) — o servidor só precisa validar e persistir.

**D4 — Dados de treino do Hevy não são duplicados no banco próprio.**
Motivo: já existem fonte e integração funcionando (API/MCP do Hevy); copiar esses dados criaria um segundo lugar para ficar desatualizado. A visão semana-a-semana consulta o Hevy ao vivo, como já acontece hoje no artifact.

**D5 — Dashboard web lê o Supabase diretamente (sem backend intermediário próprio); escreve só para EDITAR/REMOVER o que já existe, nunca para CRIAR registro novo (revisada).**
Motivo original: o PostgREST do Supabase já expõe os dados com controle de acesso via RLS; escrever uma API própria só para repassar leituras seria uma camada sem função (YAGNI). Permanece: **não existe caminho para CRIAR uma refeição/peso/medida pela web** — só via chat (Claude) ou WhatsApp.
Revisão (redesign do dashboard): o usuário pediu editar/remover as refeições já registradas direto pelo dashboard. Em vez de inventar um backend novo, estendemos o mesmo modelo de D13 — RLS já identifica o dono via `auth.uid() = usuario_id` — com duas políticas novas, só para o dono e só sobre linhas já existentes: `refeicao_update_proprio` e `refeicao_delete_proprio` (`supabase/migrations/0002_refeicao_update_delete_proprio.sql`). A escrita acontece via Server Actions do Next.js (`web/src/app/dashboard/actions.ts`), usando a sessão do próprio dono — nunca a secret key, nunca passa pelo servidor MCP. Continua não sendo um caminho de CRIAÇÃO (sem política de INSERT): editar/remover um registro que já existe é uma superfície de risco muito menor do que permitir lançar dados novos pela web (que duplicaria a responsabilidade de estimar calorias/proteína que hoje só o LLM faz — D3).

**D6 — Metas (`meta`) são uma série histórica por `usuario`, não uma linha única sobrescrita.**
Motivo: permite recalcular o progresso de dias passados com a meta que valia naquela época, em vez de aplicar retroativamente a meta atual. Depende de D13 para saber de qual `usuario` é cada meta.

**D7 — Validação de "ao menos uma medida preenchida" fica na aplicação, não em constraint de banco.**
Motivo: manter o schema simples (todas as colunas de medida opcionais) e deixar regras de negócio que podem mudar fora do banco, mais fácil de ajustar do que uma `CHECK constraint`.

**D8 — Autenticação em duas camadas separadas, sem OAuth multiusuário; dois tokens Bearer distintos (dono vs. bot) — revisada após crítica técnica e depois do achado de multi-tenant (D13).**
Motivo: a versão original usava a *service role key* do Supabase como "chave de API" do servidor MCP — mas a service role key bypassa RLS inteiramente (é a chave mestra do projeto Supabase inteiro, não só das tabelas do app). Usá-la como credencial exposta ao transporte de rede faria qualquer vazamento (log, variável de ambiente exposta, erro em stack trace) equivaler a um acesso root ao banco inteiro — dano desproporcional para um app pessoal.
Correção: as duas camadas de autenticação são independentes, e a camada "cliente → servidor" tem dois tokens com papéis diferentes (não é mais "um único usuário", ver D13):
1. **Cliente → servidor MCP MyStats**: dois Bearer tokens distintos, nenhum deles credencial do Supabase.
   - **Token do dono** (usado pelo Claude): identifica diretamente o `usuario` com `eh_dono = true`; não aceita/ignora `numero_whatsapp`.
   - **Token do bot** (usado pelo `agente/`, compartilhado por todos os contatos que falam com ele): aceita `numero_whatsapp` por chamada (sempre injetado pelo wrapper Python — nunca pelo Gemini, ver D13) para resolver o `usuario` certo.
   Ambos seguem o mesmo padrão que o `notes_toolset` do agente já usa em produção: `MCPToolset(connection_params=StreamableHTTPConnectionParams(url=..., headers={"Authorization": f"Bearer {settings.notes_mcp_token}"}))` (`agente/src/client/root_agent.py:100-106`) — o MyStats replica essa receita com dois tokens próprios (`settings.mystats_mcp_token_dono` e `settings.mystats_mcp_token_bot`, análogos a `notes_mcp_token`).
2. **Servidor MCP MyStats → Supabase**: a service role key fica como segredo de servidor (variável de ambiente do processo do servidor MCP), nunca exposta a nenhum cliente externo, usada só na conexão interna processo-a-processo.
Ainda sem OAuth (os tokens são estáticos, não um fluxo de login por usuário final do bot — implementar OAuth completo agora seria over-engineering: quem precisa se autenticar são só dois clientes confiáveis, Claude e o `agente/`, não cada pessoa do WhatsApp individualmente), mas a chave exposta à rede deixa de ser a chave mestra do banco, e a separação de dados entre pessoas vem de D13, não de tokens por pessoa.

**D9 — Campo `origem` em todas as tabelas de registro, como `text` + `CHECK`, não `enum`.**
Motivo: rastreabilidade de onde cada dado entrou (chat, WhatsApp, web, migração), útil para depuração sem custo de modelagem relevante. Implementado como `text` com `CHECK (origem IN (...))` em vez de tipo `enum` do Postgres — ver D12 (mesmo raciocínio aplicado também a `tipo_refeicao`).

**D10 — Migração da planilha é um script único, idempotente, não uma sincronização contínua.**
Motivo: depois da migração, a planilha deixa de ser fonte de verdade; manter os dois sistemas sincronizados permanentemente adicionaria complexidade para um estado transitório.
Fechamento de idempotência (apontado como lacuna pela crítica técnica): toda linha inserida pelo script carrega `origem = 'migracao_planilha'`. O script sempre começa apagando as linhas com essa origem antes de reinserir (`DELETE ... WHERE origem = 'migracao_planilha'` seguido de `INSERT`), tornando seguro rodar o script mais de uma vez (reprocessar após corrigir um bug de parsing não duplica dados). Linhas gravadas depois da migração por chat/WhatsApp/web nunca usam essa origem e não são tocadas pelo script.
**Risco residual aceito — histórico de metas pré-migração**: a planilha atual guarda apenas a meta *vigente hoje*, não um histórico. A migração cria uma única linha em `meta` com `vigente_desde` = data da migração; todo o período anterior a essa data, ao ser avaliado contra "qual era a meta vigente naquele dia" (D6), será avaliado com a meta atual por falta de dado melhor — não há como reconstruir um histórico que nunca existiu. Aceito conscientemente: o ganho de D6 vale para dali para frente, não retroativamente.

**D11 — Fuso horário padrão fixado em `America/Sao_Paulo`, decisão fechada antes da Fase 1 (não mais um "risco em aberto").**
Motivo: a crítica técnica apontou que isso não era um risco qualquer — é uma decisão que bloqueia a implementação correta de `registrar_refeicao` e de `consultar_resumo_nutricao`: sem fuso fixado, "o dia" é ambíguo (uma refeição às 23:50 no horário local pode cair no dia seguinte se o timestamp for tratado como UTC puro). Fechamento: `registrado_em` em `refeicao` continua `timestamptz` (Postgres sempre guarda em UTC internamente), mas toda fronteira de "dia" usada em agregações (`consultar_resumo_nutricao`, gráficos por dia, semana-a-semana) é calculada convertendo para `America/Sao_Paulo` antes de truncar a data — isso fica centralizado numa única função/view no servidor de integração, nunca reimplementado em cada cliente.

**D12 — `tipo_refeicao` e `origem` são `text` + `CHECK constraint`, não tipo `enum` nativo do Postgres.**
Motivo: adicionar um valor a um `enum` do Postgres (`ALTER TYPE ... ADD VALUE`) não pode ser usado na mesma transação em que foi criado — exige deploy em duas etapas sempre que um valor novo for necessário (ex.: um novo canal de integração além de chat/WhatsApp/web). Com `text` + `CHECK`, adicionar um valor é uma única migração (`ALTER TABLE ... DROP CONSTRAINT ... ADD CONSTRAINT ...`), sem essa fricção. Custo de validação é equivalente; a flexibilidade de `CHECK` compensa a perda marginal de auto-documentação do tipo `enum` nesse contexto de app pessoal em evolução.

**D13 — Isolamento multi-tenant: `usuario_id` resolvido pelo servidor, nunca por um argumento que o LLM preenche.**
Motivo: o `agente/` não atende só o dono — é um bot compartilhado por vários números de WhatsApp (confirmado em `agente/src/shared/request_context.py` e no uso de `request_context.atual()` em `agente/src/tools/tools.py`). Sem isolamento, qualquer pessoa que fala com o bot poderia ler ou escrever dados de nutrição de qualquer outra — inaceitável mesmo num app pessoal que vira multiusuário na borda (o bot).
O repositório do bot já resolve esse mesmo problema para outras features (memória, lembretes, rostos) com um padrão consistente, que o MyStats reaproveita tal e qual (DRY — não inventa um mecanismo novo):
1. **Identidade confiável do turno**: o `agente/` guarda, por request HTTP (nunca por argumento do LLM), o `numero` de quem mandou a mensagem e se está `registrado` (cadastro de contatos do bot) — via `ContextVar` em `request_context.py`, preenchido em `api/chat.py:332-336` a partir de `req.remetente.numero` (não do texto livre que o Gemini lê). **Verificado que isso vale também dentro de grupos**: `whatsapp-bot/src/core/identidade.ts:55-70` resolve pelo `participant` (remetente individual dentro do grupo) quando o JID é de grupo, nunca pelo JID do grupo em si — então o isolamento por `numero_whatsapp` não se quebra em conversas de grupo compartilhadas por várias pessoas.
2. **Nenhum `MCPToolset` registrado para o MyStats** (correção sobre a previsão original deste documento, depois de implementar a Fase 4): diferente de Notes, o precedente certo encontrado em `agente/src/tools/tools.py` foi o de `agendar_alerta`/`cadastrar_pessoa` — tools que precisam injetar identidade NÃO usam `MCPToolset`, são funções Python que chamam o MCP de destino direto via um client HTTP próprio (`shared/mcp_client.py` para o MCP do bot; criamos `shared/mystats_client.py` análogo para o MyStats). Sem toolset registrado, não existe nada "cru" exposto ao Gemini para esconder — `_MCP_TOOLS_OCULTAS` nem entra em jogo para o MyStats.
3. **Wrappers Python em `agente/src/tools/tools.py`** (`registrar_refeicao`, `registrar_peso`, `registrar_medida`, `consultar_resumo_nutricao`, `consultar_metas_nutricao`, `definir_metas_nutricao`) **sem** nenhum campo de identidade no schema exposto ao Gemini. O wrapper lê `numero, _eh_admin, registrado = request_context.atual()` (função `_identidade_mystats`), recusa se `not registrado`, e só então chama `chamar_mystats(tool, {..., "numero_whatsapp": numero})`. Mesmo padrão de `agendar_alerta` (`tools.py` — zero campo de identidade no schema, resolvido só via função interna), **não** o de `salvar_memoria` (que expõe `numero` como argumento real ao Gemini e valida/permite override via `_alvo_memoria` — admin pode mirar outra pessoa, não-admin é recusado se tentar). Escolha deliberada do mais estrito dos dois precedentes do próprio repo: não há motivo de produto para alguém registrar refeição "em nome" de outra pessoa (diferente de agendar lembrete para um contato), então nenhum override é necessário aqui.
4. **No servidor MCP MyStats**: a tool crua recebe `numero_whatsapp` (nunca opcional nem "livre" — sempre a identidade injetada pelo wrapper) e resolve/cria (upsert) o `usuario` correspondente antes de ler/escrever `refeicao`/`registro_peso`/`registro_medida`/`meta`.
5. **Chamadas do Claude (dono) usam um token Bearer diferente do token do bot** (ver D8). O servidor reconhece esse token específico e resolve direto para o `usuario` com `eh_dono = true` — Claude nunca precisa (nem pode) informar `numero_whatsapp`; só o token do bot aceita esse parâmetro.
Sem essa decisão, D3 (calorias/proteína calculadas no cliente) e D6 (metas por usuário) não teriam como saber de QUEM são os dados — D13 é pré-requisito técnico das duas.

**D14 — `numero_whatsapp` é normalizado ANTES de casar/criar `usuario` — nunca comparado como string crua (bloqueante fechado após crítica técnica).**
Motivo: inspecionando o `whatsapp-bot` (o outro projeto do monorepo, fora do `agente/`), confirmamos que o valor cru que chega em `Remetente.numero` **não é um identificador estável** para a mesma pessoa:
- `whatsapp-bot/src/core/identidade.ts:19-21` (`resolverNumero`) pode devolver **nulo** quando o WhatsApp ainda não resolveu o LID (identificador interno) para o número de telefone (PN) — a mesma pessoa pode aparecer com `numero=null` em algumas mensagens.
- O comentário de `normalizarNonoDigito` (`identidade.ts:84-91`) documenta que o WhatsApp às vezes reporta o número **sem o 9º dígito** — a mesma pessoa pode gerar `5511999999999@s.whatsapp.net` numa mensagem e `551199999999@s.whatsapp.net` noutra.
- Essa tolerância já existe no bot (`mesmaPessoaTolerante`, `identidade.ts:99-103`), mas só é usada para comparação de admin — **não** é aplicada ao valor bruto que vira `Remetente.numero`. Prova de que o problema já existe hoje, não é hipotético: `pessoa.repository.ts:60-61` (`buscarPorNumero`) faz `WHERE numero = ?` (igualdade exata, sem tolerância), então o próprio flag `registrado` de um contato já cadastrado pode oscilar entre mensagens por causa dessa variação de formato.
Sem fechar isso, a constraint `UNIQUE` + upsert de `usuario.numero_whatsapp` (seção 3.1) duplicaria silenciosamente a identidade da mesma pessoa real — e, diferente do flag `registrado` (que só pisca), aqui o dano é duplicar `meta`/histórico de nutrição de alguém.
Fechamento, dentro do escopo do servidor MCP MyStats (sem alterar o `whatsapp-bot`):
1. **Normalização própria, antes de qualquer `WHERE`/upsert**: o servidor MCP aplica a mesma regra de equivalência do 9º dígito (remove sufixo `@...`, compara só dígitos, trata `55DDD9XXXXXXXX` e `55DDDXXXXXXXX` como o mesmo número) antes de buscar ou criar um `usuario`. Reimplementada em Python no servidor (não há como importar `identidade.ts` de lá), mas a REGRA é a mesma — evita portar o bug de "comparação crua" para dentro do MyStats.
2. **`numero_whatsapp` vazio/nulo é tratado como erro explícito, nunca como "criar usuário novo"**: se o wrapper do bot receber `numero=None` do contexto (LID ainda não resolvido), a tool crua do MyStats recusa a chamada com uma mensagem clara ("identidade do remetente não resolvida, tente novamente"), em vez de criar uma linha `usuario` órfã ou uma linha com `numero_whatsapp = NULL` indistinguível de outra.
**Risco residual aceito**: a normalização do MyStats resolve o caso conhecido (9º dígito) e o caso nulo, mas não pode corrigir qualquer OUTRA inconsistência de identidade que viesse a existir na resolução do `whatsapp-bot` no futuro — o MyStats herda a qualidade de identificação que o bot fornece. Se o bot vier a ter um identificador canônico mais estável (ex.: um ID interno de pessoa, não o número cru), migrar o `usuario.numero_whatsapp` para esse identificador é a correção definitiva, fora do escopo deste documento.

**D15 — Nomes das 6 tools cruas do servidor MCP trocados de inglês (`log_refeicao`, `log_peso`, `log_medida`, `get_resumo_dia`, `get_metas`, `set_metas`) para pt-BR, idênticos aos wrappers do bot (fechada).**
Motivo: um teste real em produção expôs dois bugs em cadeia (ver `agente/src/client/roteador.py` e `agente/src/tools/tools.py`, repo do bot) — um deles era os wrappers de escrita (`registrar_refeicao`/`registrar_peso`/`registrar_medida`) chamando a tool crua pelo próprio nome em pt-BR em vez do nome real em inglês, causando `Unknown tool` no servidor. A causa de fundo é ter dois vocabulários (inglês no servidor, pt-BR no wrapper) para a mesma tool, sem nenhuma verificação estática que pegasse o descasamento — só um teste manual + trace no Langfuse. Fechamento: a tool crua passa a se chamar igual ao wrapper (`registrar_refeicao`, `registrar_peso`, `registrar_medida`, `consultar_resumo_nutricao`, `consultar_metas_nutricao`, `definir_metas_nutricao`) — zero tradução entre as duas pontas, então um descasamento de nome vira erro de `ImportError`/atributo inexistente (cedo, no deploy), não um 404 silencioso em produção.

---

## 5. Fases de implementação

1. ✅ Criar projeto Supabase, tabelas (`usuario`, `refeicao`, `registro_peso`, `registro_medida`, `meta`) e políticas de acesso (RLS por `usuario_id`). RLS só é segunda camada de defesa para o **dashboard web** (D5) — tráfego via MCP usa a service/secret key (D8), que bypassa RLS; isolamento aí depende de D13/D14. Linha `usuario` do dono (`eh_dono = true`) e meta inicial criadas manualmente.
2. ✅ Script de migração: histórico da planilha inserido no Postgres associado ao `usuario_id` do dono; validado linha a linha contra a aba "Resumo" da planilha (bateu exato). Planilha ainda não foi oficialmente aposentada (Fase 6).
3. ✅ Servidor MCP MyStats implementado e testado de ponta a ponta contra o Supabase real (dono e um usuário de bot simulado, isolamento e normalização confirmados).
4. ✅ Conectado o `agente/` do bot: **sem** `MCPToolset` (ver nota da seção 2) — `shared/mystats_client.py` (cliente HTTP com Bearer do bot) + 6 wrappers em `tools.py` que injetam `numero_whatsapp` da identidade confiável do turno + rota `"nutricao"` em `roteador.py` (regex + `_TOOLS_POR_ROTA` + instrução em `INSTRUCAO_POR_ROTA`). Validado por checagem cruzada de nomes entre os 4 arquivos tocados (`config.py`, `shared/mystats_client.py`, `tools.py`, `root_agent.py`, `roteador.py`, `instruction.py`) — **não** testado end-to-end com o bot rodando de verdade (dependências pesadas do ambiente do agente — insightface/onnxruntime — tornavam um smoke test local desproporcional; teste real fica para quando o servidor MyStats estiver hospedado e `MYSTATS_MCP_URL`/`MYSTATS_MCP_TOKEN` preenchidos no `.env` do agente).
5. ✅ Dashboard web (`web/`, Next.js) construído: login via Supabase Auth, resumo do dia com barras de progresso, tabela de refeições, gráficos de calorias/proteína por dia e peso (seguindo a skill `dataviz` — paleta categórica validada, sem legenda para série única, linha de meta tracejada). `npm run build` e `npm run lint` passam limpos; rotas de autenticação testadas (redireciona para `/login` sem sessão). **Não testado com dados reais renderizados** — isso exige o login do dono (senha), que não é algo que a automação deva fazer. Semana-a-semana com Hevy **não implementada** (dashboard não tem credencial própria do Hevy — nota visível na própria página). Deploy ainda não feito (requer criar/conectar conta Vercel, ou publicar na mesma Linode do bot — fora do que a automação faz sozinha).
6. Aposentar a planilha (mantida só como backup) — ainda não feito; só faz sentido depois de confirmar visualmente que o dashboard bate com os dados da planilha (login do dono pendente).

---

## 6. Riscos e pontos em aberto

- **Hospedagem do servidor MCP MyStats**: ainda não definida; caminho mais simples é a mesma infraestrutura onde já roda o `agente/` (mesma rede Docker do `docker-compose.yml` do bot, como o próprio MCP interno do bot já faz em `bot→agente http://agente:8000`).
- **Consulta ao Hevy no dashboard web**: o artifact de hoje tem acesso ao Hevy via conector do Claude; o dashboard web vai precisar de sua própria credencial/integração com a API do Hevy — detalhe a resolver na Fase 5.
- **Contatos não registrados no bot**: D13 só cria `usuario` para quem está `registrado` no cadastro de contatos do bot (mesmo gate de `salvar_memoria`/`agendar_alerta`). Se o dono quiser que QUALQUER pessoa que fale com o bot (mesmo não cadastrada) possa logar refeição, isso exige relaxar esse gate especificamente para a rota de nutrição — decisão de produto não assumida aqui, mantido o gate padrão do bot por consistência.
- **Convite/onboarding de novos usuários do MyStats**: hoje a criação do `usuario` é automática (upsert) na primeira chamada bem-sucedida — ninguém "convida" alguém para o MyStats, só precisa estar `registrado` no bot e mandar uma mensagem de nutrição. Se precisar de um fluxo mais explícito (ex.: aceitar um termo antes de logar dados de terceiros), fica para quando/se surgir essa necessidade (YAGNI).
- **Dono sem mecanismo de mirar outro `usuario` pelo WhatsApp** (apontado na crítica técnica): como D13.3 segue o padrão sem-override de `agendar_alerta` (ver nota em D13), e o token do dono nunca aceita `numero_whatsapp` (D8), não existe hoje nenhum caminho para o dono consultar/corrigir dados de outra pessoa pelo próprio WhatsApp — só via acesso direto ao Supabase. Gap de operação/suporte aceito conscientemente (não é um requisito atual); revisitar se algum dia for preciso dar suporte a outro usuário do MyStats sem acesso direto ao banco.
