# Setup do banco (Supabase)

Passos manuais, rodados uma única vez (via SQL Editor do painel do Supabase — não há connection string de Postgres no `.env.local`, só as API keys, então a aplicação do schema é feita colando o SQL no painel, não por script):

1. Rode `migrations/0001_init.sql` inteiro no SQL Editor do projeto.
2. Crie o login do dono em **Authentication → Users → Add user** (e-mail/senha). Copie o **UUID** desse usuário.
3. Crie a linha do dono em `usuario`, usando esse MESMO uuid como `id` (não o default aleatório — é o que faz a RLS funcionar, ver comentário em `0001_init.sql`):

   ```sql
   insert into usuario (id, eh_dono, nome)
   values ('<uuid-copiado-do-passo-2>', true, 'Seu nome');
   ```

4. Crie a meta inicial do dono (ajuste os valores):

   ```sql
   insert into meta (usuario_id, meta_calorias, meta_proteina_g, vigente_desde)
   values ('<mesmo-uuid>', 2800, 130, current_date);
   ```

Depois disso, o `usuario_id` do dono (o mesmo UUID) é o valor usado pelo servidor MCP sempre que o token do dono autenticar uma chamada (ver `mcp-server/src/mystats_mcp/config.py`).
