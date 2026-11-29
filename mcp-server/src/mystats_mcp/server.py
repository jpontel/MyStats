"""Entrypoint do servidor MCP MyStats.

Uso: python -m mystats_mcp.server
"""

from __future__ import annotations

import uvicorn

from mystats_mcp import auth
from mystats_mcp.config import settings
from mystats_mcp.tools import mcp


def construir_app():
    app = mcp.streamable_http_app()
    return auth.instalar(app)


def main() -> None:
    uvicorn.run(construir_app(), host=settings.host, port=settings.port)


if __name__ == "__main__":
    main()
