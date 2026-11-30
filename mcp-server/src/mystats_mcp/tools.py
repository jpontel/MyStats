"""Ferramentas MCP do MyStats (D2, D3, D13, D15).

Nomes em pt-BR (registrar_refeicao, registrar_peso, registrar_medida,
consultar_resumo_nutricao, consultar_metas_nutricao, definir_metas_nutricao),
alinhados 1:1 com os wrappers de `agente/src/tools/tools.py` (repo do bot) —
sem camada de tradução entre a tool crua e o nome que o Gemini vê (D15).

`numero_whatsapp` aparece no schema de todas as tools de escrita porque
Claude (token dono) e o agente do bot (token bot) chamam a MESMA tool crua —
é o agente quem, do lado dele, esconde esse campo do Gemini via
`_MCP_TOOLS_OCULTAS` e injeta o valor a partir da identidade confiável do
turno (ver docs/arquitetura-mystats.md, D13). Aqui no servidor, o parâmetro
só é USADO quando a camada é "bot"; na camada "dono" ele é ignorado.
"""

from __future__ import annotations

from datetime import date

from mcp.server.fastmcp import FastMCP

from mystats_mcp import repo
from mystats_mcp.auth import identidade_atual
from mystats_mcp.tempo import agora, dia_de

mcp = FastMCP(
    name="mystats",
    stateless_http=True,
    host="0.0.0.0",
)


def _resolver_usuario_id(numero_whatsapp: str | None) -> str:
    identidade = identidade_atual()
    return repo.resolver_usuario_id(identidade.camada, numero_whatsapp)


@mcp.tool()
def registrar_refeicao(
    descricao: str,
    calorias: float,
    proteina_g: float,
    tipo_refeicao: str = "outro",
    registrado_em: str | None = None,
    numero_whatsapp: str | None = None,
) -> dict:
    """Registra uma refeição (calorias/proteína já estimadas por quem chama).

    Args:
        descricao: o que foi comido, em texto livre.
        calorias: estimativa de calorias (kcal).
        proteina_g: estimativa de proteína (g).
        tipo_refeicao: cafe_da_manha | almoco | lanche | jantar | outro.
        registrado_em: data/hora ISO 8601 da refeição; default agora.
        numero_whatsapp: só usado quando o token autenticado é o do bot —
            identidade de quem está falando, nunca preenchido pelo Claude.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    quando = registrado_em or agora().isoformat()
    origem = "whatsapp" if identidade_atual().camada == "bot" else "chat"
    linha = repo.inserir_refeicao(
        usuario_id, quando, tipo_refeicao, descricao, calorias, proteina_g, origem
    )
    return {"status": "ok", "refeicao": linha}


@mcp.tool()
def registrar_peso(
    peso_kg: float,
    registrado_em: str | None = None,
    numero_whatsapp: str | None = None,
) -> dict:
    """Registra uma pesagem.

    Args:
        peso_kg: peso em quilogramas.
        registrado_em: data ISO 8601 (YYYY-MM-DD) da pesagem; default hoje.
        numero_whatsapp: só usado quando o token autenticado é o do bot.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    quando = registrado_em or dia_de(agora()).isoformat()
    origem = "whatsapp" if identidade_atual().camada == "bot" else "chat"
    linha = repo.inserir_peso(usuario_id, quando, peso_kg, origem)
    return {"status": "ok", "registro_peso": linha}


@mcp.tool()
def registrar_medida(
    quadril_cm: float | None = None,
    cintura_cm: float | None = None,
    coxa_cm: float | None = None,
    braco_cm: float | None = None,
    registrado_em: str | None = None,
    numero_whatsapp: str | None = None,
) -> dict:
    """Registra medidas corporais. Informe ao menos uma.

    Args:
        quadril_cm: circunferência do quadril, se informada.
        cintura_cm: circunferência da cintura, se informada.
        coxa_cm: circunferência da coxa, se informada.
        braco_cm: circunferência do braço, se informada.
        registrado_em: data ISO 8601 (YYYY-MM-DD) da medição; default hoje.
        numero_whatsapp: só usado quando o token autenticado é o do bot.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    quando = registrado_em or dia_de(agora()).isoformat()
    origem = "whatsapp" if identidade_atual().camada == "bot" else "chat"
    linha = repo.inserir_medida(
        usuario_id, quando, origem, quadril_cm, cintura_cm, coxa_cm, braco_cm
    )
    return {"status": "ok", "registro_medida": linha}


@mcp.tool()
def consultar_resumo_nutricao(dia: str | None = None, numero_whatsapp: str | None = None) -> dict:
    """Resumo do dia: refeições, totais de calorias/proteína e meta vigente.

    Args:
        dia: data ISO 8601 (YYYY-MM-DD); default hoje (fuso America/Sao_Paulo).
        numero_whatsapp: só usado quando o token autenticado é o do bot.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    data_alvo = date.fromisoformat(dia) if dia else dia_de(agora())
    refeicoes = repo.listar_refeicoes_do_dia(usuario_id, data_alvo)
    total_calorias = sum(r["calorias"] for r in refeicoes)
    total_proteina = sum(r["proteina_g"] for r in refeicoes)
    meta_ativa = repo.obter_meta_ativa(usuario_id, data_alvo)
    return {
        "dia": data_alvo.isoformat(),
        "refeicoes": refeicoes,
        "total_calorias": total_calorias,
        "total_proteina_g": total_proteina,
        "meta": meta_ativa,
    }


@mcp.tool()
def consultar_metas_nutricao(numero_whatsapp: str | None = None) -> dict:
    """Retorna a meta de calorias/proteína vigente hoje.

    Args:
        numero_whatsapp: só usado quando o token autenticado é o do bot.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    meta_ativa = repo.obter_meta_ativa(usuario_id, dia_de(agora()))
    return {"meta": meta_ativa}


@mcp.tool()
def definir_metas_nutricao(
    meta_calorias: float,
    meta_proteina_g: float,
    vigente_desde: str | None = None,
    numero_whatsapp: str | None = None,
) -> dict:
    """Define uma nova meta de calorias/proteína (histórico preservado — D6).

    Args:
        meta_calorias: nova meta diária de calorias (kcal).
        meta_proteina_g: nova meta diária de proteína (g).
        vigente_desde: data ISO 8601 (YYYY-MM-DD) a partir de quando vale; default hoje.
        numero_whatsapp: só usado quando o token autenticado é o do bot.
    """
    usuario_id = _resolver_usuario_id(numero_whatsapp)
    desde = vigente_desde or dia_de(agora()).isoformat()
    linha = repo.definir_meta(usuario_id, meta_calorias, meta_proteina_g, desde)
    return {"status": "ok", "meta": linha}
