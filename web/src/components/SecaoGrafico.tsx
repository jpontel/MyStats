"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Props = {
  id: string;
  titulo: string;
  children: React.ReactNode;
};

const ESTILO_VIDRO = { background: "var(--glass-surface)", borderColor: "var(--glass-border)" };

export default function SecaoGrafico({ id, titulo, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();

  if (ocultos.has(id)) return null;

  return (
    <Card className="rounded-2xl border backdrop-blur-xl" style={ESTILO_VIDRO}>
      <CardHeader>
        <CardTitle style={{ color: "var(--ink)" }}>{titulo}</CardTitle>
        {/* Sempre montado (reserva o espaço) — só opacity/pointer-events mudam
            com modoEdicao, pra não redimensionar o card ao entrar/sair do
            modo de edição. */}
        <CardAction>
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
        </CardAction>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
