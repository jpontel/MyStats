-- MyStats — schema inicial
-- Referência: docs/arquitetura-mystats.md (seção 3 — modelo de dados)
--
-- RLS aqui só protege o caminho do dashboard web (sessão Supabase do dono).
-- O servidor MCP usa a service/secret key (bypassa RLS) e faz o isolamento
-- por usuario_id na própria aplicação (ver D13/D14 no documento).

create extension if not exists "pgcrypto";

-- 3.1. usuario ----------------------------------------------------------

create table usuario (
    id uuid primary key default gen_random_uuid(),
    numero_whatsapp text unique,
    eh_dono boolean not null default false,
    nome text,
    criado_em timestamptz not null default now()
);

-- Só pode haver um dono.
create unique index usuario_unico_dono on usuario (eh_dono) where eh_dono;

alter table usuario enable row level security;

-- 3.2. refeicao -----------------------------------------------------------

create table refeicao (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuario (id) on delete cascade,
    registrado_em timestamptz not null,
    tipo_refeicao text not null check (
        tipo_refeicao in ('cafe_da_manha', 'almoco', 'lanche', 'jantar', 'outro')
    ),
    descricao text not null,
    calorias numeric not null,
    proteina_g numeric not null,
    origem text not null check (
        origem in ('chat', 'whatsapp', 'web', 'migracao_planilha')
    ),
    criado_em timestamptz not null default now()
);

create index refeicao_usuario_dia_idx on refeicao (usuario_id, registrado_em);

alter table refeicao enable row level security;

-- 3.3. registro_peso --------------------------------------------------------

create table registro_peso (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuario (id) on delete cascade,
    registrado_em date not null,
    peso_kg numeric not null,
    origem text not null check (
        origem in ('chat', 'whatsapp', 'web', 'migracao_planilha')
    ),
    criado_em timestamptz not null default now()
);

create index registro_peso_usuario_dia_idx on registro_peso (usuario_id, registrado_em);

alter table registro_peso enable row level security;

-- 3.4. registro_medida -------------------------------------------------------

create table registro_medida (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuario (id) on delete cascade,
    registrado_em date not null,
    quadril_cm numeric,
    cintura_cm numeric,
    coxa_cm numeric,
    braco_cm numeric,
    origem text not null check (
        origem in ('chat', 'whatsapp', 'web', 'migracao_planilha')
    ),
    criado_em timestamptz not null default now(),
    constraint registro_medida_ao_menos_uma check (
        quadril_cm is not null
        or cintura_cm is not null
        or coxa_cm is not null
        or braco_cm is not null
    )
);

create index registro_medida_usuario_dia_idx on registro_medida (usuario_id, registrado_em);

alter table registro_medida enable row level security;

-- 3.5. meta -------------------------------------------------------------

create table meta (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuario (id) on delete cascade,
    meta_calorias numeric not null,
    meta_proteina_g numeric not null,
    vigente_desde date not null,
    criado_em timestamptz not null default now()
);

create unique index meta_usuario_vigencia_idx on meta (usuario_id, vigente_desde);

alter table meta enable row level security;

-- RLS: dono só enxerga as próprias linhas, via sessão Supabase autenticada ---
-- (dashboard web). Tráfego do servidor MCP usa a secret key e ignora RLS —
-- ver D13/D14 no documento para onde o isolamento multiusuário realmente mora.
--
-- `auth.uid()` é o id do usuário no Supabase Auth (auth.users), um espaço de
-- UUID DIFERENTE do `usuario.id` gerado por gen_random_uuid(). Para a policy
-- abaixo funcionar, a linha do dono em `usuario` precisa ser criada com
-- `id` IGUAL ao uid do login do dono no Supabase Auth — não usar o default
-- aleatório para essa linha. Passo manual, uma única vez: ver
-- supabase/README.md.

create policy usuario_select_proprio on usuario
    for select using (id = auth.uid());

create policy refeicao_select_proprio on refeicao
    for select using (usuario_id = auth.uid());

create policy registro_peso_select_proprio on registro_peso
    for select using (usuario_id = auth.uid());

create policy registro_medida_select_proprio on registro_medida
    for select using (usuario_id = auth.uid());

create policy meta_select_proprio on meta
    for select using (usuario_id = auth.uid());
