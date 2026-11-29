# MyStats — Dashboard web

Next.js (App Router) lendo o Supabase diretamente (D5 em `docs/arquitetura-mystats.md`) —
somente leitura, sem backend próprio. Autenticação via Supabase Auth (login do dono);
RLS garante que só os dados do dono aparecem (`usuario.id` = `auth.uid()` do login).

## Rodar localmente

```bash
npm install
npm run dev
```

Precisa de `web/.env.local` com `NEXT_PUBLIC_SUPABASE_URL` e
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (copiados do `.env.local` da raiz do
monorepo — são as chaves públicas, seguras no bundle do browser; a secret key
NUNCA entra aqui).

Login: o e-mail/senha criados em **Authentication → Users** do Supabase (ver
`supabase/README.md`).

## Lacuna conhecida

A visão semana-a-semana com treinos do Hevy não está implementada aqui — o
dashboard web não tem credencial própria do Hevy (só o conector do Claude tem).
Ver seção 6 de `docs/arquitetura-mystats.md`.

## Deploy

Ainda não hospedado. Caminho natural é Vercel (combina com Supabase) — requer
criar/conectar uma conta Vercel, fora do escopo do que a automação pode fazer
sozinha. Alternativa: mesma Linode do bot (`linode_secondary/`), via
`npm run build && npm run start` atrás de um proxy reverso.
