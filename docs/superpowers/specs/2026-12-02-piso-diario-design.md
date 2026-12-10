# Piso diário de calorias/proteína + alerta noturno

## Intenção e porquê

Hoje a `meta` só tem teto (calorias/proteína a não ultrapassar). Não existe
proteção contra o extremo oposto: um dia de déficit calórico grande (comeu
muito pouco). O usuário quer um **piso diário opcional** — um mínimo de
calorias e/ou proteína — visível na UI (gráfico + mini cards) e reforçado
por um **alerta no WhatsApp** perto do fim do dia, caso ainda esteja abaixo
do piso.

## Goals

- Definir piso diário opcional (calorias e/ou proteína) na mesma tela de
  "editar metas", com o mesmo histórico versionado que a meta já tem (D6).
- Exibir o piso como segunda linha de referência no gráfico de calorias e
  proteína, e como marcador na barra de progresso dos mini cards.
- Manter o piso definível/consultável também via chat/WhatsApp (1:1 no
  mcp-server), já que é uma extensão da mesma `meta`.
- Enviar um alerta para o WhatsApp do usuário as 23h (America/Sao_Paulo) se,
  tendo piso definido, o total do dia ainda estiver abaixo dele.

## Non-goals

- Resolver a divergência upsert(web)/insert(mcp-server) já existente na
  gravação de `meta` — dívida pré-existente, não é causada por esta feature.
- Alertas/validação em tempo real ao registrar refeição (ex.: bloquear ou
  avisar a cada refeição) — só a checagem única às 23h.
- Dedupe/log de alertas já enviados — o job roda uma vez por dia; risco de
  duplicar é baixo e não crítico o suficiente para justificar uma tabela de
  controle agora (YAGNI).
- Implementar o endpoint de envio dentro do repositório `jpontel/WhatsappBot`
  — esse repo está fora deste monorepo. Aqui entregamos o lado cliente (quem
  chama) e o contrato HTTP exato que o outro lado precisa expor.

## Anti-goals

- O piso não pode competir visualmente com o teto — ele é um limite inferior
  de alerta, não uma segunda meta a comemorar. Precisa ficar visualmente
  subordinado (cor/peso menor) tanto no gráfico quanto na barra.

## Constraints

- Histórico de `meta` é append-only (D6) — piso segue a mesma semântica de
  `vigente_desde`.
- Piso é opcional nos dois eixos (calorias, proteína) independentemente.
- Quando ambos definidos, piso ≤ meta (validação nos dois lados: Server
  Action do web e repo/tool do mcp-server).
- O job de alerta roda fora do processo do servidor MCP (cron de sistema no
  VPS) — decisão do usuário, mais simples de operar do que um scheduler
  embutido ou pg_cron.

## Approaches consideradas

**Onde guardar o piso:**
- *Escolhida:* colunas novas (`piso_calorias`, `piso_proteina_g`, nullable)
  na própria tabela `meta`. O piso é parte da mesma definição de período que
  o teto; não há caso de uso de piso mudar independente da meta.
- *Descartada:* tabela separada com histórico próprio — adiciona um join e
  uma segunda série temporal para manter sincronizada, sem necessidade
  concreta hoje.

**Como o alerta chega no WhatsApp:**
- *Escolhida:* `mcp-server` ganha um cliente HTTP de saída
  (`whatsapp_cliente.py`) que chama um endpoint novo no gateway
  `jpontel/WhatsappBot` (fora deste repo). Decisão do usuário: o fluxo hoje
  só anda bot→mcp-server; aqui ele se inverte para esse caso específico.
- *Descartada:* mcp-server escrever numa tabela de "fila de notificações" e
  outro processo (ainda a construir) consumir — adiciona uma fila sem
  necessidade concreta (o usuário já descartou essa ideia de fila na
  conversa).

**Onde roda a checagem diária às 23h:**
- *Escolhida:* cron de sistema no VPS chamando um script Python standalone
  — decisão explícita do usuário (mais simples de operar, desacoplado do
  processo do servidor MCP).
- *Descartadas:* scheduler embutido no próprio processo mcp-server
  (acopla o agendamento ao uptime do servidor MCP) e Supabase pg_cron +
  Edge Function (mais um lugar para configurar segredos/rede).

## O que já está decidido, por camada

### Banco (`supabase/migrations/`)
Nova migração: `ALTER TABLE meta ADD COLUMN piso_calorias numeric NULL, ADD
COLUMN piso_proteina_g numeric NULL` + CHECK constraint garantindo
`piso_calorias IS NULL OR piso_calorias <= meta_calorias` (idem proteína).

### mcp-server — extensão da meta (1:1 com chat/WhatsApp)
- `repo.py`: `definir_meta(...)` ganha `piso_calorias`/`piso_proteina_g`
  opcionais (default `None`); `obter_meta_ativa` não muda (já é `select *`).
- **Semântica do piso quando omitido numa chamada nova** (decisão do
  usuário, resolvendo pergunta do builder check): como `meta` é append-only
  (D6) e o piso é opcional por eixo, uma chamada via chat que só muda a
  meta de calorias não pode apagar silenciosamente um piso definido antes.
  Convenção adotada — só no lado Python (`definir_meta`), **não** no web
  (que sempre reenvia o form inteiro, já pré-preenchido, então não precisa
  dessa convenção):
  - parâmetro omitido/`None` → **mantém** o piso da meta ativa anterior
    (carry-forward: `definir_meta` consulta `obter_meta_ativa` antes de
    inserir e copia o piso se o parâmetro novo vier `None`);
  - parâmetro `0` → **remove** o piso explicitamente (sentinela — piso de
    0 não tem sentido de negócio, então é seguro reaproveitar o valor como
    "remover");
  - parâmetro `> 0` → novo valor do piso;
  - parâmetro `< 0` → inválido, `EntradaInvalida`.
- Novo helper `repo.totais_do_dia(usuario_id, dia) -> dict` — extrai a soma
  de calorias/proteína que hoje já é calculada inline dentro de
  `consultar_resumo_nutricao` em `tools.py`, para ser reutilizada pelo
  script de alerta sem duplicar a lógica.
- `tools.py`: `definir_metas_nutricao` ganha os 2 parâmetros opcionais;
  `consultar_metas_nutricao` não muda (já devolve a linha completa).

### mcp-server — alerta (NÃO é uma tool MCP)
Importante: isto não é uma ação invocável por um cliente de chat, é um job
de sistema. Por isso não entra em `tools.py` — vive como script standalone
dentro do pacote, para reusar `repo`/`tempo`/config:

- `mcp-server/src/mystats_mcp/scripts/alerta_piso.py`, com `main()`
  executável via `python -m mystats_mcp.scripts.alerta_piso`:
  1. Lista usuários com `numero_whatsapp` preenchido.
  2. Para cada um, pega a meta ativa de hoje; se não tem piso definido em
     nenhum eixo, pula.
  3. Calcula `repo.totais_do_dia(usuario_id, hoje)`.
  4. Se `total_calorias < piso_calorias` (quando setado) OU
     `total_proteina_g < piso_proteina_g` (quando setado): monta o texto e
     chama `whatsapp_cliente.enviar_alerta(numero_whatsapp, texto)`.
- `mcp-server/src/mystats_mcp/whatsapp_cliente.py`: `enviar_alerta(numero,
  texto)` faz `POST {WHATSAPP_BOT_URL}/enviar-mensagem` com header
  `Authorization: Bearer {WHATSAPP_BOT_TOKEN}` e body `{"numero_whatsapp":
  ..., "texto": ...}`.
- `.env.example`: novas variáveis `WHATSAPP_BOT_URL`, `WHATSAPP_BOT_TOKEN`.
- Texto do alerta (rascunho, ajustável): "⚠️ Faltam ~1h pro fim do dia e
  você ainda está abaixo do piso de [calorias/proteína] hoje: {total}/{piso}
  {unidade}. Considere comer algo antes da meia-noite."

### Contrato que o repositório `jpontel/WhatsappBot` precisa expor
(trabalho em OUTRO repositório — documentado aqui para o usuário levar
para lá, não implementado nesta branch)

```
POST /enviar-mensagem
Authorization: Bearer <WHATSAPP_BOT_TOKEN>
Content-Type: application/json

{ "numero_whatsapp": "5511999999999", "texto": "..." }

→ 200 OK
```

### Cron do VPS (infra, fora do código — documentado em
`mcp-server/README.md` ou similar)
O `mcp-server` já roda como container de longa duração no `docker-compose.yml`
da raiz (serviço `mystats-mcp`, `restart: always`) — confirmado após trazer
os commits de CI/CD da `main` para esta worktree. O cron do host não precisa
de um serviço novo, só executar o script dentro do container já existente,
reaproveitando a imagem e o `mcp-server.env`:

```
0 23 * * * cd /caminho/do/deploy && docker compose exec -T mystats-mcp python -m mystats_mcp.scripts.alerta_piso
```

Brasil não observa horário de verão hoje, então `23:00` é um horário fixo —
usar `TZ=America/Sao_Paulo` na linha do crontab (ou `0 2 * * *` se o
crontab do VPS estiver em UTC).

### web — UI do piso
- `web/src/lib/dados.ts`: tipo `Meta` ganha `piso_calorias: number | null;
  piso_proteina_g: number | null;`.
- `web/src/app/dashboard/actions.ts`: `definirMeta` lê os 2 campos novos do
  form, valida (se setado: finito, > 0, ≤ meta correspondente), inclui no
  upsert.
- `web/src/components/FormularioMeta.tsx`: 2 inputs novos opcionais ("piso
  diário de calorias/proteína — opcional").
- `web/src/components/BarraProgresso.tsx`: prop opcional `piso`; marcador
  visual na trilha na posição `piso/meta %`, cor subordinada ao
  preenchimento principal (não é mais um teto, é limite inferior).
- `web/src/components/PainelMetas.tsx` (`PainelMetaUnica`): repassa `piso`.
- `web/src/components/GraficoBarras.tsx`: prop opcional `piso`; segunda
  linha tracejada de referência (mesmo padrão da linha de meta já
  existente), cor distinta e subordinada, com rótulo flutuante "Piso: X".
- `web/src/app/dashboard/page.tsx`: repassa `meta?.piso_calorias` /
  `piso_proteina_g` para os 2 mini cards e os 2 gráficos.
- `docs/arquitetura-mystats.md` §3.5: documenta as 2 colunas novas.

## O que fica a cargo de quem implementar

- Cor exata do marcador/linha do piso (seguir a paleta já validada pela
  skill `dataviz`, subordinada visualmente ao teto).
- Texto final do alerta (rascunho acima, pode refinar).
- Nome exato do arquivo/pasta do script de alerta dentro de `mcp-server`
  (sugestão: `scripts/alerta_piso.py`, mas pode ajustar à convenção do
  pacote).
