"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

export default function RestaurarGraficos({ graficos }: { graficos: { id: string; titulo: string }[] }) {
  const { ocultos, modoEdicao, exibir } = useConfiguracaoGraficos();

  const escondidos = graficos.filter((g) => ocultos.has(g.id));
  if (!modoEdicao || escondidos.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {escondidos.map((g) => (
        <Button key={g.id} variant="outline" size="sm" onClick={() => exibir(g.id)}>
          <Plus className="size-4" /> {g.titulo}
        </Button>
      ))}
    </div>
  );
}
