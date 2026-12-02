# Design: Pipeline de CI/CD (verificação + deploy automático)

## Intenção e porquê

Hoje `mystats-web` e `mystats-mcp` já rodam na Linode secundária
(`wpp-bot-secondary`, `172.237.48.33`), mas chegaram lá por cópia manual de
arquivos do Mac do dono (owner `501:staff` em `/root/mystats/`, confirmado
via SSH — não é um `git clone`). Cada atualização de código até agora exigiu
copiar os arquivos de novo à mão e rodar `docker compose up --build` na mão.

Esta pipeline substitui esse processo manual por: push/merge em `main` →
verificações automáticas (lint, e testes à medida que forem existindo) →
deploy automático na mesma Linode, via SSH, reconstruindo os containers com
o código novo.

## Goals

- Merge em `main` dispara deploy automático, sem intervenção manual.
- Antes de ir ao ar, cada serviço passa por uma verificação mínima real
  (hoje: lint do `web` + build de ambos; cresce conforme lint/testes forem
  adicionados ao `mcp-server`).
- `mcp-server` passa a expor a porta `8787` publicamente no host (decisão
  do dono), além de continuar acessível pela rede Docker interna
  `mystats-net` para o `agente/` do bot.
- Zero segredo de aplicação (chaves Supabase, tokens) passa a existir no
  GitHub — continuam só no servidor, como já estão hoje.

## Non-goals (deliberadamente fora deste ciclo)

- TLS/HTTPS para `mystats-web` ou `mystats-mcp`. Hoje ambos ficam em HTTP
  puro (porta 80 e 8787); não há nginx/Caddy na instância. Fica como risco
  conhecido, não como bloqueio desta pipeline.
- Ambiente de staging. Só existe um ambiente (produção), um único
  `docker-compose.yml`, como já é hoje.
- Build em CI + push para registry (GHCR). O build continua acontecendo no
  próprio servidor, como já acontece hoje — ver seção Approaches.
- Adicionar lint/mypy/pytest ao `mcp-server` agora. A pipeline fica pronta
  para crescer com eles (ver "O que fica para o builder"), mas não é este
  ciclo que os escreve.
- Rotacionar ou criar uma chave SSH dedicada só para deploy. Reaproveita a
  chave `root` já existente em `linode_secondary/` (ver Constraints).

## Anti-goals

- Não pode quebrar o `agente/` do bot (outro repo) — ele depende da rede
  `mystats-net` já existente e do hostname `mystats-mcp` dentro dela. A
  pipeline não pode recriar essa rede do zero nem mudar o nome do serviço.
- Não pode exigir passo manual no servidor a cada deploy (isso anula o
  propósito). O único passo manual é a migração inicial, uma vez só (ver
  "O que fica para o builder").

## Constraints (coisas que já são fato, não escolhas)

- Servidor: Ubuntu 24.04, Docker 29.9.2, Docker Compose v5.6.1, 2 GB RAM, 1
  vCPU, 50 GB disco (34% usado). Plano modesto — builds precisam caber
  nesse recurso (já cabem hoje, rodando os 4 containers atuais).
- Rede `mystats-net`: já existe como rede Docker **externa**, criada à mão,
  compartilhada entre `/root/mystats/docker-compose.yml` e
  `/root/bot/docker-compose.yml` (outro repo). A pipeline não recria essa
  rede — só assume que ela já existe (`external: true`, como já está).
- `/root/mystats/.env` (build args do `web`: `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) e
  `/root/mystats/mcp-server.env` (env runtime do `mcp-server`) já existem
  no servidor, fora do git, com os valores reais funcionando. A pipeline
  não os toca — continuam sendo gerenciados manualmente no servidor, assim
  como já são hoje.
- Chave SSH: `linode_secondary/id_ed25519` (local, no `.gitignore`, chave
  de acesso `root@172.237.48.33`). Vai para os Secrets do GitHub Actions.
  É uma chave de root numa VPS compartilhada com o bot — risco aceito
  conscientemente dado tratar-se de projeto pessoal de um usuário só.
- `docker-compose.yml` atual do servidor (`/root/mystats/docker-compose.yml`)
  já usa `build: context: ./web` e `build: context: ./mcp-server` —
  caminhos relativos que batem exatamente com a estrutura do monorepo
  (`web/`, `mcp-server/` na raiz). Isso significa que colocar esse mesmo
  arquivo na raiz do repo e trocar a cópia manual por um `git clone`/`git
  pull` funciona sem reescrever o compose.
- `mcp-server` já lê `MYSTATS_HOST`/`MYSTATS_PORT` com default
  `0.0.0.0:8787` — expor a porta no host é só questão de publicar
  `8787:8787` no compose, sem mudança de código.
- `ufw` está inativo na instância (sem regra a adicionar ali). O Cloud
  Firewall do painel Linode **não restringe a porta 22 por IP** (confirmado
  pelo dono) — os runners do GitHub Actions conseguem conectar. A porta
  `8787` ainda precisa ser confirmada/liberada no mesmo painel antes do
  primeiro deploy real (não verificável via SSH de dentro da instância).

## Approaches (build em CI vs. build no servidor)

| | Build no servidor (continua como hoje) | Build em CI + push para GHCR |
|---|---|---|
| O que muda | Troca "copiar arquivo manual" por "git pull"; `docker compose up -d --build` continua rodando no servidor | CI builda imagem, sobe pra um registry, servidor só dá `docker compose pull && up -d` |
| Complexidade adicionada | Mínima — é o fluxo que já funciona hoje | Exige configurar GHCR, autenticação do servidor no registry, tags de imagem |
| Recursos do servidor | Build consome CPU/RAM da própria VPS (2GB/1vCPU) durante o deploy | Build sai do servidor, ele só baixa a imagem pronta |
| Consistência | Imagem construída pode variar sutilmente se o build depender de algo externo (ex. resolução de pacote diferente entre builds) | Imagem é byte-a-byte a mesma que passou nas verificações |
| Rollback | Precisa rebuildar uma versão anterior do código | Troca de tag de imagem, mais rápido |

**Escolha: build no servidor.** É continuação direta do que já roda e
funciona, sem introduzir um registry novo para gerenciar — alinhado com
YAGNI/KISS do projeto (CLAUDE.md) e com o fato de ser um projeto pessoal,
de baixo volume de deploys. Se o build no servidor começar a pesar (CPU
disputada com o bot, por exemplo), migrar para build-em-CI fica fácil de
revisitar depois — não é uma porta fechada.

## O que já foi decidido (pelo dono, nesta conversa)

- `mcp-server` expõe a porta `8787` publicamente no host (não precisa
  entrar na rede Docker do bot para isso — já está nela via `mystats-net`
  para o `agente/`; a exposição pública é para o cliente MCP via internet,
  ex. Claude).
- Autorizado acesso de leitura via SSH à instância para levantar o estado
  atual antes de desenhar a pipeline (já feito, resultados incorporados
  acima).

## Desenho da pipeline (GitHub Actions)

Um workflow único, `.github/workflows/ci-cd.yml`, gatilhos:
`push` em `main` e `pull_request` contra `main` (verificação roda nos PRs
também, de graça — só o `deploy` fica condicionado a push em `main`; essa
extensão é uma chamada minha, de baixo custo, não precisa de decisão à
parte).

Jobs:

1. **`verificar-web`** (roda sempre): `npm ci` → `npm run lint` →
   `npm run build` (o `tsc` já roda implícito dentro do build, não precisa
   de step separado — mesmo comportamento documentado em `web/CLAUDE.md`).
2. **`verificar-mcp-server`** (roda sempre): hoje, sem `ruff`/`pytest`
   configurados, a verificação real possível é um build smoke-test:
   `docker build ./mcp-server` (pega erro de sintaxe, import quebrado,
   `pyproject.toml` inválido). Quando `ruff`/`pytest` forem adicionados ao
   projeto (fora deste ciclo), este job cresce para rodá-los antes do
   build — a estrutura do job já fica pronta para isso.
3. **`deploy`** (depende de 1 e 2, só roda em `push` para `main`): via SSH
   (ação `appleboy/ssh-action` ou `ssh` direto num step), conecta em
   `root@172.237.48.33` e roda, dentro de `/root/mystats`:
   ```
   git pull
   docker compose up -d --build
   docker compose ps --status running   # falha o job se algo não subiu
   ```
   O workflow usa um grupo de `concurrency` (ex.: `group: deploy,
   cancel-in-progress: false`) para garantir que dois merges próximos não
   disparem dois `git pull`/`docker compose up` simultâneos no mesmo
   diretório do servidor — o processo manual de hoje já era serial (uma
   pessoa, um terminal), a automação não deve regredir isso.

   Downtime breve do `mystats-mcp` durante a recriação do container é
   aceito como ok — projeto pessoal, de um usuário, sem exigência de
   zero-downtime; uma eventual falha pontual do `agente/` do bot numa
   janela de poucos segundos durante o deploy não justifica a
   complexidade de um esquema blue-green.

Secrets necessários no GitHub (Settings → Secrets):
- `LINODE_SSH_HOST` = `172.237.48.33`
- `LINODE_SSH_KEY` = conteúdo de `linode_secondary/id_ed25519`

Nenhum outro secret é necessário — `NEXT_PUBLIC_SUPABASE_*`,
`SUPABASE_SECRET_KEY`, `MYSTATS_TOKEN_*` continuam só no servidor, lidos
pelo `docker compose` dos arquivos `.env`/`mcp-server.env` já existentes
lá (fora do git).

## Mudanças necessárias no repositório

- **Novo arquivo** `docker-compose.yml` na raiz do monorepo — cópia do que
  já roda no servidor, com um ajuste: publicar a porta do `mystats-mcp`:
  ```diff
     mystats-mcp:
       build:
         context: ./mcp-server
       container_name: mystats-mcp
       restart: always
       env_file:
         - mcp-server.env
  +    ports:
  +      - "8787:8787"
       networks:
         - default
         - mystats-net
  ```
- **`.gitignore`**: adicionar `.env` e `mcp-server.env` (os nomes exatos
  usados pelo compose) para que nunca sejam commitados por engano quando
  alguém rodar `docker compose` localmente copiando o padrão do servidor.
- **Novo arquivo** `.github/workflows/ci-cd.yml` com os 3 jobs acima.

## O que fica para o builder (plano de implementação)

- Escrever o `docker-compose.yml` e o workflow do zero (acima é a
  especificação, não o YAML final).
- **Passo manual único, fora do GitHub Actions** (não dá pra automatizar
  do zero sem risco): transformar `/root/mystats` de cópia manual em
  `git clone` real do repositório, preservando os arquivos `.env` e
  `mcp-server.env` que já estão lá (mover pra fora, clonar, mover de
  volta, ou `git init` + `git remote add` + reconciliar — decisão de
  execução, não de design). Isso é pré-requisito para o primeiro deploy
  automático funcionar; o parecer de como fazer esse passo com segurança
  (sem derrubar os containers no meio) é escopo da implementação, não
  deste design.
- Validar com o dono se o repositório é privado (se for, o `git pull` no
  servidor via HTTPS precisa de token, ou trocar para SSH do próprio
  GitHub — detalhe de credencial a resolver na implementação).
- Confirmar no painel da Linode (Cloud Firewall) que a porta `8787/tcp`
  está liberada de entrada — não verificável via SSH de dentro da
  instância.
- Testar o workflow completo num PR (deploy não dispara) e depois num
  merge real em `main` (deploy dispara), validando que os 4 containers
  seguem de pé (`docker ps` mostrando `agente-adk`, `bot-baileys` intactos
  — a pipeline não deve mexer no compose do bot).
