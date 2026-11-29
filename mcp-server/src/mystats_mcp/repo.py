"""Resolução de usuario_id (D13/D14) e operações de banco.

Isolamento multiusuário mora inteiramente aqui: toda query filtra por
usuario_id, e usuario_id nunca vem de um argumento de tool — só da
identidade resolvida em auth.py + (para o bot) do numero_whatsapp injetado
pelo wrapper do agente, nunca pelo Gemini.
"""

from __future__ import annotations

from datetime import date, datetime, time

from mystats_mcp.auth import Camada
from mystats_mcp.db import cliente
from mystats_mcp.identidade import normalizar_numero_whatsapp
from mystats_mcp.tempo import FUSO

_ORIGENS_VALIDAS = {"chat", "whatsapp", "web", "migracao_planilha"}
_TIPOS_REFEICAO_VALIDOS = {"cafe_da_manha", "almoco", "lanche", "jantar", "outro"}


class EntradaInvalida(ValueError):
    pass


def _validar_origem(origem: str) -> None:
    if origem not in _ORIGENS_VALIDAS:
        raise EntradaInvalida(f"origem inválida: {origem!r} (válidas: {_ORIGENS_VALIDAS})")


def resolver_usuario_id(camada: Camada, numero_whatsapp_cru: str | None) -> str:
    """Resolve o usuario_id da chamada — único lugar que decide 'de quem é isso'."""
    if camada == "dono":
        resposta = (
            cliente.table("usuario").select("id").eq("eh_dono", True).limit(1).execute()
        )
        if not resposta.data:
            raise RuntimeError(
                "Nenhum usuario com eh_dono=true — ver supabase/README.md (passo de setup)."
            )
        return resposta.data[0]["id"]

    # camada == "bot": numero_whatsapp é sempre o valor injetado pelo wrapper
    # Python do agente (nunca preenchido pelo Gemini) — ver D13.
    chave = normalizar_numero_whatsapp(numero_whatsapp_cru)
    resposta = (
        cliente.table("usuario")
        .upsert({"numero_whatsapp": chave}, on_conflict="numero_whatsapp")
        .execute()
    )
    return resposta.data[0]["id"]


def inserir_refeicao(
    usuario_id: str,
    registrado_em_iso: str,
    tipo_refeicao: str,
    descricao: str,
    calorias: float,
    proteina_g: float,
    origem: str,
) -> dict:
    if tipo_refeicao not in _TIPOS_REFEICAO_VALIDOS:
        raise EntradaInvalida(f"tipo_refeicao inválido: {tipo_refeicao!r}")
    _validar_origem(origem)
    resposta = (
        cliente.table("refeicao")
        .insert(
            {
                "usuario_id": usuario_id,
                "registrado_em": registrado_em_iso,
                "tipo_refeicao": tipo_refeicao,
                "descricao": descricao,
                "calorias": calorias,
                "proteina_g": proteina_g,
                "origem": origem,
            }
        )
        .execute()
    )
    return resposta.data[0]


def inserir_peso(usuario_id: str, registrado_em_iso: str, peso_kg: float, origem: str) -> dict:
    _validar_origem(origem)
    resposta = (
        cliente.table("registro_peso")
        .insert(
            {
                "usuario_id": usuario_id,
                "registrado_em": registrado_em_iso,
                "peso_kg": peso_kg,
                "origem": origem,
            }
        )
        .execute()
    )
    return resposta.data[0]


def inserir_medida(
    usuario_id: str,
    registrado_em_iso: str,
    origem: str,
    quadril_cm: float | None = None,
    cintura_cm: float | None = None,
    coxa_cm: float | None = None,
    braco_cm: float | None = None,
) -> dict:
    _validar_origem(origem)
    if not any(v is not None for v in (quadril_cm, cintura_cm, coxa_cm, braco_cm)):
        raise EntradaInvalida("Informe ao menos uma medida (quadril/cintura/coxa/braço).")
    resposta = (
        cliente.table("registro_medida")
        .insert(
            {
                "usuario_id": usuario_id,
                "registrado_em": registrado_em_iso,
                "quadril_cm": quadril_cm,
                "cintura_cm": cintura_cm,
                "coxa_cm": coxa_cm,
                "braco_cm": braco_cm,
                "origem": origem,
            }
        )
        .execute()
    )
    return resposta.data[0]


def obter_meta_ativa(usuario_id: str, dia: date) -> dict | None:
    resposta = (
        cliente.table("meta")
        .select("*")
        .eq("usuario_id", usuario_id)
        .lte("vigente_desde", dia.isoformat())
        .order("vigente_desde", desc=True)
        .limit(1)
        .execute()
    )
    return resposta.data[0] if resposta.data else None


def definir_meta(
    usuario_id: str, meta_calorias: float, meta_proteina_g: float, vigente_desde_iso: str
) -> dict:
    resposta = (
        cliente.table("meta")
        .insert(
            {
                "usuario_id": usuario_id,
                "meta_calorias": meta_calorias,
                "meta_proteina_g": meta_proteina_g,
                "vigente_desde": vigente_desde_iso,
            }
        )
        .execute()
    )
    return resposta.data[0]


def listar_refeicoes_do_dia(usuario_id: str, dia: date) -> list[dict]:
    # Fronteira do "dia" sempre no fuso do app (D11) — offset explícito no
    # ISO (-03:00) para o Postgres nunca precisar adivinhar/usar o fuso da
    # sessão.
    inicio = datetime.combine(dia, time.min, tzinfo=FUSO).isoformat()
    fim = datetime.combine(dia, time.max, tzinfo=FUSO).isoformat()
    resposta = (
        cliente.table("refeicao")
        .select("*")
        .eq("usuario_id", usuario_id)
        .gte("registrado_em", inicio)
        .lte("registrado_em", fim)
        .order("registrado_em")
        .execute()
    )
    return resposta.data
