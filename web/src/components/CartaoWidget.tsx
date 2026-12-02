"use client";

import { cn } from "cn";

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BotaoOcultarCartao from "@/components/BotaoOcultarCartao";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

const ESTILO_VIDRO = { background: "var(--glass-surface)", borderColor: "var(--glass-border)" };

type Props = {
  id: string;
  titulo: string;
  icone?: React.ReactNode;
  comCabecalho?: boolean;
  /** Conteúdo rola internamente em vez de esticar o quadrante fixo (ver widgets "lista"). */
  scroll?: boolean;
  children: React.ReactNode;
};

/**
 * Wrapper único de widget — substitui os antigos componentes de cabeçalho
 * colapsável e de overlay cru por um só. `comCabecalho` decide qual dos
 * dois formatos usar.
 */
export default function CartaoWidget({ id, titulo, icone, comCabecalho = false, scroll = false, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();

  if (ocultos.has(id)) return null;

  if (comCabecalho) {
    return (
      <Card
        size="sm"
        className="cartao-vidro flex h-full flex-col rounded-2xl border backdrop-blur-xl"
        style={ESTILO_VIDRO}
      >
        <CardHeader className="shrink-0 items-center rounded-t-2xl border-b">
          <CardTitle className="flex items-center gap-1.5" style={{ color: "var(--ink)", fontSize: "14px" }}>
            {icone}
            {titulo}
          </CardTitle>
          <CardAction className="row-span-1 self-center">
            <BotaoOcultarCartao
              titulo={titulo}
              onOcultar={() => ocultar(id)}
              className={modoEdicao ? "opacity-100" : "pointer-events-none opacity-0"}
            />
          </CardAction>
        </CardHeader>
        <CardContent className={cn("min-h-0 flex-1", scroll ? "overflow-y-auto" : "overflow-hidden")}>
          {children}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="relative h-full">
      {children}
      {modoEdicao && (
        <div className="absolute top-3 right-3 z-10" onClick={(e) => e.stopPropagation()}>
          <BotaoOcultarCartao titulo={titulo} onOcultar={() => ocultar(id)} />
        </div>
      )}
    </div>
  );
}
