"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import BotaoOcultarCartao from "@/components/BotaoOcultarCartao";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

const ESTILO_VIDRO = { background: "var(--glass-surface)", borderColor: "var(--glass-border)" };

type Props = {
  id: string;
  titulo: string;
  comCabecalho?: boolean;
  children: React.ReactNode;
};

/**
 * Wrapper único de widget — substitui os antigos componentes de cabeçalho
 * colapsável e de overlay cru por um só. `comCabecalho` decide qual dos
 * dois formatos usar.
 */
export default function CartaoWidget({ id, titulo, comCabecalho = false, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();
  const [aberto, setAberto] = useState(true);

  if (ocultos.has(id)) return null;

  if (comCabecalho) {
    return (
      <Card className="rounded-2xl border backdrop-blur-xl" style={ESTILO_VIDRO}>
        <CardHeader
          className="cursor-pointer select-none rounded-t-2xl transition-colors hover:bg-black/[0.03] active:bg-black/[0.06] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.07]"
          onClick={() => setAberto((v) => !v)}
          role="button"
          aria-expanded={aberto}
        >
          <CardTitle className="flex items-center gap-2" style={{ color: "var(--ink)" }}>
            <ChevronDown className={`size-4 shrink-0 transition-transform ${aberto ? "" : "-rotate-90"}`} />
            {titulo}
          </CardTitle>
          <CardAction onClick={(e) => e.stopPropagation()}>
            <BotaoOcultarCartao
              titulo={titulo}
              onOcultar={() => ocultar(id)}
              className={modoEdicao ? "opacity-100" : "pointer-events-none opacity-0"}
            />
          </CardAction>
        </CardHeader>
        {aberto && <CardContent>{children}</CardContent>}
      </Card>
    );
  }

  return (
    <div className="relative">
      {children}
      {modoEdicao && (
        <div className="absolute top-3 right-3 z-10" onClick={(e) => e.stopPropagation()}>
          <BotaoOcultarCartao titulo={titulo} onOcultar={() => ocultar(id)} />
        </div>
      )}
    </div>
  );
}
