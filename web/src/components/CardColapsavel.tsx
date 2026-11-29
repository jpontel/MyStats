"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  titulo: string;
  acoesExtras?: React.ReactNode;
  children: React.ReactNode;
};

const ESTILO_VIDRO = { background: "var(--glass-surface)", borderColor: "var(--glass-border)" };

/** Card de vidro com header clicável que recolhe/expande o conteúdo. */
export default function CardColapsavel({ titulo, acoesExtras, children }: Props) {
  const [aberto, setAberto] = useState(true);

  return (
    <Card className="rounded-2xl border backdrop-blur-xl" style={ESTILO_VIDRO}>
      <CardHeader
        className="cursor-pointer select-none rounded-t-2xl ring-1 ring-transparent transition-colors hover:ring-[var(--glass-border)] active:ring-[var(--glass-border)]"
        onClick={() => setAberto((v) => !v)}
        role="button"
        aria-expanded={aberto}
      >
        <CardTitle className="flex items-center gap-2" style={{ color: "var(--ink)" }}>
          <ChevronDown className={`size-4 shrink-0 transition-transform ${aberto ? "" : "-rotate-90"}`} />
          {titulo}
        </CardTitle>
        {acoesExtras && <CardAction onClick={(e) => e.stopPropagation()}>{acoesExtras}</CardAction>}
      </CardHeader>
      {aberto && <CardContent>{children}</CardContent>}
    </Card>
  );
}
