"""Fronteira de 'dia' centralizada num único lugar (D11).

Todo cálculo de 'resumo do dia' / agregação por dia passa por aqui — nunca
reimplementado em cada tool.
"""

from __future__ import annotations

from datetime import date, datetime
from zoneinfo import ZoneInfo

from mystats_mcp.config import settings

FUSO = ZoneInfo(settings.timezone)


def agora() -> datetime:
    return datetime.now(FUSO)


def dia_de(instante: datetime) -> date:
    """Converte um timestamp (de qualquer fuso) para a data no fuso do app."""
    return instante.astimezone(FUSO).date()
