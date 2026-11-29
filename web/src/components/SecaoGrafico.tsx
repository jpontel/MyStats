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
        {modoEdicao && (
          <CardAction>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => ocultar(id)}
              aria-label={`Ocultar ${titulo}`}
            >
              <X className="size-4" />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
