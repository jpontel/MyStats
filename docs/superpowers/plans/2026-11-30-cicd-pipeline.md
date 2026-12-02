# Pipeline de CI/CD (verificação + deploy automático) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir o deploy manual (cópia de arquivos + `docker compose up --build` à mão) de `mystats-web` e `mystats-mcp` por um pipeline GitHub Actions que, a cada push/merge em `main`, verifica (lint/build) e depois faz deploy automático via SSH na Linode `wpp-bot-secondary` (172.237.48.33).

**Architecture:** Um workflow único (`.github/workflows/ci-cd.yml`) com três jobs — `verificar-web`, `verificar-mcp-server` (rodam sempre) e `deploy` (só em push para `main`, depende dos dois anteriores). O build das imagens continua acontecendo no próprio servidor (`docker compose up -d --build`), não em CI. O deploy conecta via SSH e roda `git pull` num `/root/mystats` que hoje é uma cópia manual e precisa virar um `git clone` real antes do primeiro deploy automático funcionar.

**Tech Stack:** GitHub Actions, Docker Compose (servidor), SSH (OpenSSH), Next.js/ESLint (`web`), `uv`/Docker (`mcp-server`), `gh` CLI (para configurar secrets).

**Spec:** `docs/superpowers/specs/2026-11-30-cicd-pipeline-design.md`

## Global Constraints

- Servidor de produção: `root@172.237.48.33` (Linode `wpp-bot-secondary`), Ubuntu 24.04, Docker 29.9.2, Docker Compose v5.6.1, 2 GB RAM / 1 vCPU / 50 GB disco.
- Diretório de deploy no servidor: `/root/mystats` — hoje é cópia manual (owner `501:staff`), precisa virar `git clone` real do GitHub antes do deploy automático funcionar.
- Repositório: `jpontel/MyStats`, **público** (confirmado via `gh repo view`) — `git pull` via HTTPS no servidor não precisa de token.
- Rede Docker `mystats-net`: já existe como rede **externa**, compartilhada com `/root/bot/docker-compose.yml` (outro repo) — nunca recriar, só referenciar com `external: true`.
- Arquivos `.env` e `mcp-server.env` em `/root/mystats/` ficam **fora do git**, já existem no servidor com os valores reais — a pipeline nunca os cria, edita ou lê o conteúdo.
- Build das imagens acontece **no servidor** (`docker compose up -d --build`), nunca em CI nem em registry externo (GHCR fora de escopo).
- Secrets do GitHub Actions: exatamente `LINODE_SSH_HOST` e `LINODE_SSH_KEY` — nenhum segredo de aplicação (Supabase, tokens MyStats) entra no GitHub.
- `mcp-server` passa a publicar a porta `8787:8787` no host (hoje só está na rede interna `mystats-net`/`default`).
- Workflow dispara em `push` para `main` e `pull_request` contra `main`; o job `deploy` só roda em `push` + `main`.
- Grupo de concorrência do workflow: `group: deploy`, `cancel-in-progress: false` — nunca dois deploys simultâneos no mesmo diretório do servidor.
- TLS/HTTPS, ambiente de staging, lint/testes no `mcp-server` e chave SSH dedicada estão fora de escopo deste ciclo (ver Non-goals do spec).

## Review Focus

- **`docker-compose.yml` com caminho de build errado** (`context: ./web` / `./mcp-server` não resolvendo a partir da raiz do repo) — quebraria o build no servidor silenciosamente até a primeira tentativa real de deploy. Testado na Tarefa 1 via `docker compose config`.
- **`.env`/`mcp-server.env` indo parar no git por engano** — vazaria segredos de produção (Supabase secret key, tokens MyStats) no histórico de um repositório público. Testado na Tarefa 1 via `git check-ignore`.
- **Job `deploy` disparando em pull request** (condição de `if` errada ou ausente) — deploiaria código de uma branch não revisada em produção. Testado na Tarefa 3 via inspeção da condição do job.
- **Migração do servidor derrubando os containers do bot** (`agente-adk`, `bot-baileys`, que vivem num `docker-compose.yml` separado mas dependem da rede `mystats-net`) — quebraria o bot do WhatsApp por causa de uma mudança no repo do MyStats. Testado na Tarefa 5 via `docker ps` antes/depois comparando os 4 containers.
- **Dois merges próximos disparando deploys sobrepostos** (`git pull` + `docker compose up --build` rodando duas vezes ao mesmo tempo no mesmo diretório) — corrompe o working tree do servidor. Testado na Tarefa 3 via inspeção do bloco `concurrency` no workflow.

---

### Task 1: `docker-compose.yml` na raiz do repo + `.gitignore`

**Files:**
- Create: `docker-compose.yml`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: nenhuma (primeira tarefa).
- Produces: arquivo `docker-compose.yml` na raiz com os serviços `mystats-web` (build `./web`, porta `80:3000`, `env_file: .env`) e `mystats-mcp` (build `./mcp-server`, porta `8787:8787`, `env_file: mcp-server.env`, redes `default` + `mystats-net` externa). Tarefas seguintes (3, 5, 6) assumem exatamente esses nomes de serviço e esse caminho de arquivo.

- [ ] **Step 1: Criar `.env` e `mcp-server.env` locais (placeholders, não commitados) para validar o compose**

Criar na raiz do repo (local, não versionado — já cai no `.gitignore` após o Step 3):
```
# .env (placeholder só para validação local)
NEXT_PUBLIC_SUPABASE_URL=http://localhost
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=placeholder
```
```
# mcp-server.env (placeholder só para validação local)
SUPABASE_URL=http://localhost
SUPABASE_SECRET_KEY=placeholder
MYSTATS_TOKEN_DONO=placeholder
MYSTATS_TOKEN_BOT=placeholder
```

- [ ] **Step 2: Escrever `docker-compose.yml`**

Copiar a estrutura que já roda no servidor (`/root/mystats/docker-compose.yml`), com a porta do `mystats-mcp` publicada:
```yaml
services:
  mystats-web:
    build:
      context: ./web
      args:
        NEXT_PUBLIC_SUPABASE_URL: ${NEXT_PUBLIC_SUPABASE_URL}
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}
    container_name: mystats-web
    restart: always
    env_file:
      - .env
    ports:
      - "80:3000"

  mystats-mcp:
    build:
      context: ./mcp-server
    container_name: mystats-mcp
    restart: always
    env_file:
      - mcp-server.env
    ports:
      - "8787:8787"
```

> **Nota da revisão técnica:** o `env_file: .env` em `mystats-web` é config morta em runtime — as variáveis `NEXT_PUBLIC_*` só têm efeito como `args` de build (inlinadas no bundle do Next, não lidas do ambiente do container rodando). Mantido mesmo assim porque é cópia fiel do `docker-compose.yml` que já roda em produção hoje — mexer nisso é risco sem benefício, fora do escopo desta pipeline.

```yaml
    networks:
      - default
      - mystats-net

networks:
  mystats-net:
    external: true
```

- [ ] **Step 3: Atualizar `.gitignore`**

Adicionar duas linhas (preservando o conteúdo existente):
```
.env
mcp-server.env
```

- [ ] **Step 4: Validar o compose e o gitignore**

Rodar:
```bash
docker compose config --quiet
git check-ignore -v .env mcp-server.env
```
Esperado: `docker compose config --quiet` não imprime erro (sai com código 0); `git check-ignore -v` imprime uma linha para cada arquivo apontando para a regra em `.gitignore` (confirma que nenhum dos dois pode ser commitado por engano).

- [ ] **Step 5: Remover os placeholders locais**

```bash
rm .env mcp-server.env
```
(Ficam só como artefato de validação deste step — cada ambiente real, incluindo o servidor, mantém os seus próprios.)

- [ ] **Step 6: Commit**

```bash
git add docker-compose.yml .gitignore
git commit -m "feat: adiciona docker-compose.yml na raiz do monorepo"
```

- [ ] **Step 7: Push para `main`**

⚠️ Ação visível/remota — confirmar com o usuário antes de executar (a Tarefa 5 depende deste arquivo já estar em `main` no GitHub, pois o servidor vai clonar o repo a partir daqui).

```bash
git push origin main
```

---

### Task 2: Workflow — jobs de verificação (`verificar-web`, `verificar-mcp-server`)

**Files:**
- Create: `.github/workflows/ci-cd.yml`

**Interfaces:**
- Consumes: nenhuma.
- Produces: arquivo `.github/workflows/ci-cd.yml` com nome de workflow `CI/CD` e dois jobs, `verificar-web` e `verificar-mcp-server`, disparados em `push`/`pull_request` contra `main`. A Tarefa 3 edita este mesmo arquivo para adicionar o job `deploy` com `needs: [verificar-web, verificar-mcp-server]`.

- [ ] **Step 1: Escrever o workflow com os dois jobs de verificação**

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  verificar-web:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: web
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm ci
      - run: npm run lint
      - run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: https://placeholder.supabase.co
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: placeholder

  verificar-mcp-server:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker build ./mcp-server
```

> **Nota da revisão técnica:** os placeholders de `NEXT_PUBLIC_*` no step de build evitam que o job valide um cenário (env vars `undefined`) que nunca ocorre nem em dev nem em produção — o build real sempre roda com esses valores presentes (via `args` do `docker-compose.yml`, Tarefa 1). Sem isso, o job "passava" validando uma configuração que não é a que vai pra produção.

- [ ] **Step 2: Validar sintaxe do YAML**

```bash
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci-cd.yml'))"
```
Esperado: nenhum erro (sai silenciosamente, código 0).

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci-cd.yml
git commit -m "ci: adiciona jobs de verificação (lint/build web, build mcp-server)"
```

- [ ] **Step 4: Push e conferir no GitHub**

⚠️ Ação visível/remota — confirmar com o usuário antes de executar.

```bash
git push origin main
gh run watch
```
Esperado: `gh run watch` mostra os jobs `verificar-web` e `verificar-mcp-server` concluindo com sucesso (✓). Não existe ainda job `deploy` neste ponto.

---

### Task 3: Workflow — job de deploy (SSH + verificação pós-deploy + concorrência)

**Files:**
- Modify: `.github/workflows/ci-cd.yml`

**Interfaces:**
- Consumes: jobs `verificar-web` e `verificar-mcp-server` da Tarefa 2 (via `needs:`); secrets `LINODE_SSH_HOST` e `LINODE_SSH_KEY` (configurados na Tarefa 4 — o job pode ser escrito e commitado antes disso, mas só vai rodar com sucesso depois).
- Produces: job `deploy`, que a Tarefa 6 observa rodar de ponta a ponta.

- [ ] **Step 1: Adicionar o job `deploy`, com `concurrency` escopado ao próprio job**

> **Nota da revisão técnica (concorrência):** `concurrency` fica dentro do job `deploy`, não no nível do workflow — no nível do workflow serializaria também `verificar-web`/`verificar-mcp-server` de PRs abertos durante um deploy em andamento, atrasando feedback de PR sem necessidade. Escopado ao job, só as execuções do `deploy` ficam na fila entre si, que é exatamente o que o design pede.
>
> **Nota da revisão técnica (verificação pós-deploy):** `git pull --ff-only` (em vez de `git pull` simples) evita que um histórico divergente no servidor (ex.: alguém um dia commitar direto em `/root/mystats`, fora do fluxo pretendido) abra um merge interativo numa sessão SSH não-interativa — nesse caso o comando falha limpo em vez de travar. O `sleep 5` + checagem de `--status restarting` depois do `up -d --build` pega containers que sobem e entram em crash-loop nos primeiros segundos (cenário que `docker build` sozinho, no job `verificar-mcp-server`, não pega, pois só valida que a imagem builda, não que o processo roda). **Risco residual aceito:** uma falha que só aparece depois desses ~5s ainda passaria como verde — ampliar a janela teria custo de tempo de pipeline desproporcional para um projeto pessoal de baixo volume de deploy.
>
> **Nota da revisão técnica (secrets):** os secrets entram via bloco `env:` do job, não interpolados direto no `run:` — prática recomendada pelo próprio GitHub (evita qualquer ambiguidade de quoting no shell).

```yaml
  deploy:
    runs-on: ubuntu-latest
    needs: [verificar-web, verificar-mcp-server]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    concurrency:
      group: deploy
      cancel-in-progress: false
    env:
      SSH_HOST: ${{ secrets.LINODE_SSH_HOST }}
      SSH_KEY: ${{ secrets.LINODE_SSH_KEY }}
    steps:
      - name: Deploy via SSH
        run: |
          mkdir -p ~/.ssh
          echo "$SSH_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          ssh-keyscan -H "$SSH_HOST" >> ~/.ssh/known_hosts
          ssh -i ~/.ssh/id_ed25519 root@$SSH_HOST '
            set -e
            cd /root/mystats
            git pull --ff-only
            docker compose up -d --build
            sleep 5
            RUNNING=$(docker compose ps --status running --services | wc -l)
            EXPECTED=$(docker compose config --services | wc -l)
            RESTARTING=$(docker compose ps --status restarting --services | wc -l)
            if [ "$RUNNING" -ne "$EXPECTED" ] || [ "$RESTARTING" -ne 0 ]; then
              echo "Deploy falhou: nem todos os serviços subiram, ou algum está em crash-loop"
              docker compose ps
              exit 1
            fi
          '
```

- [ ] **Step 2: Validar sintaxe do YAML e a condição do job**

```bash
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/ci-cd.yml'))"
grep -A2 "^  deploy:" .github/workflows/ci-cd.yml | grep "if:"
```
Esperado: o `grep` da condição mostra exatamente
`if: github.event_name == 'push' && github.ref == 'refs/heads/main'` — confirma que o job nunca roda em pull request (item do Review Focus).

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci-cd.yml
git commit -m "ci: adiciona job de deploy via SSH com verificação pós-deploy"
```

- [ ] **Step 4: Push**

⚠️ Ação visível/remota — confirmar com o usuário antes de executar. Neste ponto o job `deploy` ainda vai falhar (sem secrets configurados e sem o servidor migrado) — isso é esperado até as Tarefas 4 e 5.

```bash
git push origin main
```

---

### Task 4: Secrets do GitHub Actions

**Files:** nenhum arquivo do repo — configuração em GitHub Settings via `gh` CLI.

**Interfaces:**
- Consumes: `linode_secondary/id_ed25519` (chave local), IP `172.237.48.33` do spec.
- Produces: secrets `LINODE_SSH_HOST` e `LINODE_SSH_KEY` no repositório, consumidos pelo job `deploy` da Tarefa 3.

- [ ] **Step 1: Configurar os secrets**

⚠️ Ação que altera configuração remota do repositório GitHub — confirmar com o usuário antes de executar.

```bash
gh secret set LINODE_SSH_HOST --body "172.237.48.33"
gh secret set LINODE_SSH_KEY < linode_secondary/id_ed25519
```

- [ ] **Step 2: Verificar que os secrets existem**

```bash
gh secret list
```
Esperado: a listagem inclui `LINODE_SSH_HOST` e `LINODE_SSH_KEY` (nomes aparecem, valores nunca aparecem — isso é esperado e correto).

---

### Task 5: Migração do servidor — `/root/mystats` de cópia manual para `git clone` real

**Files:** nenhum arquivo deste repo local — mudanças acontecem via SSH em `root@172.237.48.33`.

**Interfaces:**
- Consumes: `docker-compose.yml` da Tarefa 1 (já em `main` no GitHub, pré-requisito); `.env`/`mcp-server.env` já existentes no servidor em `/root/mystats/`.
- Produces: `/root/mystats` como `git clone` real de `https://github.com/jpontel/MyStats.git`, com `.env`/`mcp-server.env` preservados e os 4 containers (`mystats-web`, `mystats-mcp`, `agente-adk`, `bot-baileys`) continuando de pé. A Tarefa 6 assume que `/root/mystats` já responde a `git pull`.

⚠️ **Todos os steps abaixo rodam em servidor de produção compartilhado com o bot do WhatsApp — confirmar com o usuário antes de cada comando destrutivo (mover/remover diretório), não só no início da tarefa.**

> **Nota da revisão técnica:** diferente do job `deploy` (que embrulha tudo num único `set -e` remoto), os steps abaixo são comandos SSH separados, de propósito — cada um é um ponto de confirmação com o usuário, não um script atômico. Isso significa que **cada step deve ter sua saída conferida antes de prosseguir para o próximo**: se um step falhar ou produzir saída inesperada (ex.: `git clone` no Step 4 falhando por rede), pare e reporte — não execute o step seguinte às cegas assumindo sucesso do anterior.

- [ ] **Step 1: Registrar o estado atual (baseline) antes de mexer**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'docker ps --format "{{.Names}} {{.Status}}"; md5sum /root/mystats/.env /root/mystats/mcp-server.env'
```
Guardar a saída (nomes/status dos 4 containers e os hashes dos dois arquivos de env) para comparar depois do Step 6.

- [ ] **Step 2: Copiar `.env` e `mcp-server.env` para um backup fora do diretório atual**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'mkdir -p /root/mystats-env-backup && cp /root/mystats/.env /root/mystats/mcp-server.env /root/mystats-env-backup/'
```

- [ ] **Step 3: Renomear o diretório atual (não apagar ainda)**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'mv /root/mystats /root/mystats-old'
```
Os containers continuam rodando normalmente neste ponto — `mv` não afeta containers já em execução, só o diretório no disco.

- [ ] **Step 4: Clonar o repositório de verdade**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'git clone https://github.com/jpontel/MyStats.git /root/mystats'
```

- [ ] **Step 5: Restaurar `.env` e `mcp-server.env` no clone novo**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'cp /root/mystats-env-backup/.env /root/mystats-env-backup/mcp-server.env /root/mystats/'
```

- [ ] **Step 6: Recriar os containers a partir do clone novo e validar**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 '
  cd /root/mystats &&
  docker compose up -d --build &&
  docker ps --format "{{.Names}} {{.Status}}"
'
```
Esperado: os 4 containers aparecem `Up` — `mystats-web`, `mystats-mcp`, `agente-adk`, `bot-baileys` (os dois últimos não devem ter sido recriados nem derrubados; comparar o `Status`/tempo de uptime deles com o baseline do Step 1 — devem continuar com o uptime antigo, intocados).

- [ ] **Step 7: Confirmar a porta 8787 publicada**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'docker port mystats-mcp'
```
Esperado: mostra `8787/tcp -> 0.0.0.0:8787` (antes desta migração, não publicava nada).

- [ ] **Step 8: Remover o diretório antigo, só depois de confirmar que está tudo estável**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'rm -rf /root/mystats-old /root/mystats-env-backup'
```

---

### Task 6: Validação end-to-end

**Files:**
- Modify: qualquer arquivo trivial do repo (ex.: um comentário em `docker-compose.yml`) só para gerar um commit de teste real.

**Interfaces:**
- Consumes: tudo das Tarefas 1–5.
- Produces: confirmação de que o pipeline completo funciona em produção.

- [ ] **Step 1: Confirmar no painel da Linode que a porta `8787/tcp` está liberada no Cloud Firewall de entrada**

Esta checagem não é possível via SSH de dentro da instância (conforme Constraints do spec) — conferir manualmente no painel web da Linode antes de prosseguir.

- [ ] **Step 2: Testar alcance público da porta 8787 a partir de fora do servidor**

```bash
curl -sS -m 5 -o /dev/null -w "%{http_code}\n" http://172.237.48.33:8787/
```
Esperado: algum código HTTP (não timeout de conexão) — confirma que o firewall deixa passar e o `mystats-mcp` responde.

- [ ] **Step 3: Testar via PR que o `deploy` não dispara fora de `main`**

⚠️ Ação visível/remota — confirmar com o usuário antes de executar.

```bash
git checkout -b teste/cicd-pr
git commit --allow-empty -m "chore: PR de teste do pipeline de CI/CD"
git push origin teste/cicd-pr
gh pr create --title "Teste do pipeline de CI/CD" --body "Valida que o job deploy não dispara em PR." --base main
gh pr checks --watch
```
Esperado: `verificar-web` e `verificar-mcp-server` rodam e passam; o job `deploy` não aparece executado (ou aparece pulado) na lista de checks, confirmando a condição `if` da Tarefa 3.

```bash
gh pr close --delete-branch
git checkout main
```

- [ ] **Step 4: Disparar um deploy real com uma mudança trivial**

⚠️ Ação visível/remota, dispara deploy em produção — confirmar com o usuário antes de executar.

```bash
git commit --allow-empty -m "chore: valida pipeline de CI/CD end-to-end"
git push origin main
gh run watch
```
Esperado: `verificar-web`, `verificar-mcp-server` e `deploy` concluem com ✓, nessa ordem (deploy só começa depois dos outros dois).

- [ ] **Step 5: Confirmar o estado final no servidor**

```bash
ssh -i linode_secondary/id_ed25519 root@172.237.48.33 'docker ps --format "{{.Names}} {{.Status}}"'
```
Esperado: 4 containers `Up`, com `mystats-web` e `mystats-mcp` mostrando uptime recente (acabaram de ser recriados pelo deploy) e `agente-adk`/`bot-baileys` com uptime antigo, intocados.
