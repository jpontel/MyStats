"""Normalização de numero_whatsapp antes de qualquer busca/upsert (D14).

O valor bruto que chega do bot não é um identificador estável para a mesma
pessoa: pode vir com ou sem o 9º dígito, ou com/sem o sufixo de JID
(`@s.whatsapp.net`). Casar por igualdade de string crua duplicaria a
identidade da mesma pessoa real (confirmado como bug real no próprio
whatsapp-bot — ver docs/arquitetura-mystats.md, D14).
"""

from __future__ import annotations

import re

_SOMENTE_DIGITOS = re.compile(r"\D+")


class NumeroWhatsappInvalido(ValueError):
    """Levantada quando o numero_whatsapp recebido é vazio/nulo (D14.2)."""


def normalizar_numero_whatsapp(numero_cru: str | None) -> str:
    """Chave de casamento estável para um número de WhatsApp BR.

    Remove qualquer sufixo de JID e caracteres não-numéricos, e remove o 9º
    dígito de celulares BR quando presente, para que `5511999999999` e
    `551199999999` (mesma pessoa, formatos diferentes) caiam na MESMA chave.
    Não é o valor exibido/armazenado como está — é só a chave de busca/upsert.
    """
    if not numero_cru or not numero_cru.strip():
        raise NumeroWhatsappInvalido(
            "numero_whatsapp vazio ou nulo — identidade do remetente não resolvida"
        )

    apenas_digitos = _SOMENTE_DIGITOS.sub("", numero_cru)
    if not apenas_digitos:
        raise NumeroWhatsappInvalido(f"numero_whatsapp sem dígitos: {numero_cru!r}")

    # Celular BR: 55 + DDD (2 dígitos) + [9] + 8 dígitos = 13 dígitos com o
    # 9º dígito, 12 sem. Normaliza removendo o 9º quando presente, para que
    # ambos os formatos apontem para a mesma chave.
    if len(apenas_digitos) == 13 and apenas_digitos.startswith("55") and apenas_digitos[4] == "9":
        apenas_digitos = apenas_digitos[:4] + apenas_digitos[5:]

    return apenas_digitos
