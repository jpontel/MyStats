"use client";

import { Settings } from "lucide-react";

import { Button } from "@/components/ui/button";

type Props = {
  aberto: boolean;
  onClick: () => void;
};

export default function BotaoConfiguracoes({ aberto, onClick }: Props) {
  return (
    <Button
      variant={aberto ? "secondary" : "outline"}
      size="icon"
      onClick={onClick}
      aria-expanded={aberto}
      aria-label="Mais ações"
    >
      <Settings className="size-4" />
    </Button>
  );
}
