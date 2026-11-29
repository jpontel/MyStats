"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import CardColapsavel from "@/components/CardColapsavel";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Props = {
  id: string;
  titulo: string;
  children: React.ReactNode;
};

export default function SecaoGrafico({ id, titulo, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();

  if (ocultos.has(id)) return null;

  return (
    <CardColapsavel
      titulo={titulo}
      acoesExtras={
        // Sempre montado (reserva o espaço) — só opacity/pointer-events mudam
        // com modoEdicao, pra não redimensionar o card ao entrar/sair do modo.
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => ocultar(id)}
          aria-label={`Ocultar ${titulo}`}
          className={`border-neutral-300 text-neutral-500 transition-all hover:border-[var(--perigo)] hover:bg-[var(--perigo)]/10 hover:text-[var(--perigo)] active:bg-[var(--perigo)]/20 dark:border-neutral-700 ${
            modoEdicao ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <X className="size-4" />
        </Button>
      }
    >
      {children}
    </CardColapsavel>
  );
}
