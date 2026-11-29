"use client";

import BotaoOcultarCartao from "@/components/BotaoOcultarCartao";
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
        <div
          className="absolute top-3 right-3 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <BotaoOcultarCartao titulo={titulo} onOcultar={() => ocultar(id)} />
        </div>
      )}
    </div>
  );
}
