"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Botão de ocultar compartilhado — mesma aparência (quadrado) em todo lugar. */
export default function BotaoOcultarCartao({
  titulo,
  onOcultar,
  className = "",
}: {
  titulo: string;
  onOcultar: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="outline"
      size="icon-sm"
      onClick={onOcultar}
      aria-label={`Ocultar ${titulo}`}
      className={`border-neutral-300 bg-white/90 text-neutral-500 shadow-sm transition-colors hover:border-[var(--perigo)] hover:bg-[var(--perigo)]/10 hover:text-[var(--perigo)] active:bg-[var(--perigo)]/20 dark:border-neutral-700 dark:bg-neutral-900/90 ${className}`}
    >
      <X className="size-4" />
    </Button>
  );
}
