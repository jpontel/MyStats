"use client";

import { Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

export default function BotaoConfiguracoes() {
  const { modoEdicao, alternarModoEdicao } = useConfiguracaoGraficos();

  return (
    <Button
      variant={modoEdicao ? "secondary" : "outline"}
      size="sm"
      onClick={alternarModoEdicao}
      aria-pressed={modoEdicao}
      aria-label="Configurar gráficos visíveis"
    >
      <Settings className="size-4" />
    </Button>
  );
}
