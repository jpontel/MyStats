"""Configuração do servidor, carregada do .env.local na raiz do repo (D8, D11)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

_RAIZ_DO_REPO = Path(__file__).resolve().parents[3]
load_dotenv(_RAIZ_DO_REPO / ".env.local")


def _obrigatoria(nome: str) -> str:
    valor = os.environ.get(nome)
    if not valor:
        raise RuntimeError(f"Variável de ambiente obrigatória ausente: {nome} (ver .env.local)")
    return valor


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_secret_key: str
    token_dono: str
    token_bot: str
    timezone: str
    host: str
    port: int


def carregar_settings() -> Settings:
    return Settings(
        supabase_url=_obrigatoria("SUPABASE_URL"),
        supabase_secret_key=_obrigatoria("SUPABASE_SECRET_KEY"),
        token_dono=_obrigatoria("MYSTATS_TOKEN_DONO"),
        token_bot=_obrigatoria("MYSTATS_TOKEN_BOT"),
        timezone=os.environ.get("MYSTATS_TIMEZONE", "America/Sao_Paulo"),
        host=os.environ.get("MYSTATS_HOST", "0.0.0.0"),
        port=int(os.environ.get("MYSTATS_PORT", "8787")),
    )


settings = carregar_settings()
