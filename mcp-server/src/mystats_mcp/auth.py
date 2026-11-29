"""Identidade confiável da chamada, resolvida do Bearer token (D8/D13).

Mesmo princípio usado em `agente/src/shared/request_context.py` do bot: a
identidade vem do transporte (aqui, o header `Authorization`), nunca de um
argumento que o LLM preenche. As tools MCP leem daqui, nunca confiam em um
`usuario_id`/`eh_dono` que viesse como parâmetro de tool.
"""

from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass
from typing import Literal

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp

from mystats_mcp.config import settings

Camada = Literal["dono", "bot"]


@dataclass(frozen=True)
class Identidade:
    camada: Camada


_identidade: ContextVar[Identidade | None] = ContextVar("mystats_identidade", default=None)


def identidade_atual() -> Identidade:
    valor = _identidade.get()
    if valor is None:
        # Não deveria acontecer se o middleware está instalado — fail-closed.
        raise RuntimeError("Identidade não resolvida para esta chamada (middleware ausente?)")
    return valor


class AutenticacaoMiddleware(BaseHTTPMiddleware):
    """Resolve 'dono' ou 'bot' a partir do Bearer token; 401 se não bater com nenhum."""

    async def dispatch(self, request: Request, call_next):
        cabecalho = request.headers.get("authorization", "")
        if not cabecalho.lower().startswith("bearer "):
            return JSONResponse({"erro": "Authorization: Bearer <token> ausente"}, status_code=401)

        token = cabecalho[len("bearer ") :].strip()
        if token == settings.token_dono:
            camada: Camada = "dono"
        elif token == settings.token_bot:
            camada = "bot"
        else:
            return JSONResponse({"erro": "token inválido"}, status_code=401)

        tok = _identidade.set(Identidade(camada=camada))
        try:
            return await call_next(request)
        finally:
            _identidade.reset(tok)


def instalar(app: ASGIApp) -> ASGIApp:
    return AutenticacaoMiddleware(app)
