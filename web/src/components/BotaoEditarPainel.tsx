"use client";

import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

export default function BotaoEditarPainel() {
  const { modoEdicao, alternarModoEdicao } = useConfiguracaoGraficos();

  return (
    <Button
      variant={modoEdicao ? "secondary" : "outline"}
      size="icon"
      onClick={alternarModoEdicao}
      aria-pressed={modoEdicao}
      aria-label="Editar painel"
    >
      <Pencil className="size-4" />
    </Button>
  );
}
