"use client";

import { X } from "lucide-react";

import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Props = {
  id: string;
  titulo: string;
  children: React.ReactNode;
};

/**
 * Overlay (absolute, não ocupa espaço no fluxo) com o botão de ocultar —
 * para cards que não usam CardColapsavel/CardHeader (PainelMetas,
 * BolhaSugestao). Se já estiver oculto, não renderiza nada.
 */
export default function ControleOcultar({ id, titulo, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();

  if (ocultos.has(id)) return null;

  return (
    <div className="relative">
      {children}
      {modoEdicao && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            ocultar(id);
          }}
          aria-label={`Ocultar ${titulo}`}
          className="absolute top-3 right-3 z-10 flex size-7 items-center justify-center rounded-full border border-neutral-300 bg-white/90 text-neutral-500 shadow-sm transition-colors hover:border-[var(--perigo)] hover:bg-[var(--perigo)]/10 hover:text-[var(--perigo)] active:bg-[var(--perigo)]/20 dark:border-neutral-700 dark:bg-neutral-900/90"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
