"""Cliente Supabase único do servidor (secret key — D8).

Nunca exposto a clientes externos. Só este módulo fala com o Supabase; o
isolamento por usuario_id é responsabilidade do repo.py, não do banco (RLS
não entra em ação aqui — ver docs/arquitetura-mystats.md, Fase 1).
"""

from __future__ import annotations

from supabase import Client, create_client

from mystats_mcp.config import settings

cliente: Client = create_client(settings.supabase_url, settings.supabase_secret_key)
