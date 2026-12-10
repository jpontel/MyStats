"use client";

import { Monitor, Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTema, type Tema } from "@/lib/tema";

const ORDEM: Tema[] = ["light", "dark", "system"];

const ICONE: Record<Tema, React.ReactNode> = {
  light: <Sun className="size-4" />,
  dark: <Moon className="size-4" />,
  system: <Monitor className="size-4" />,
};

const ROTULO: Record<Tema, string> = {
  light: "Tema: claro",
  dark: "Tema: escuro",
  system: "Tema: sistema",
};

export default function BotaoTema() {
  const { tema, setTema } = useTema();

  function proximoTema() {
    const proximo = ORDEM[(ORDEM.indexOf(tema) + 1) % ORDEM.length];
    setTema(proximo);
  }

  return (
    <Button variant="outline" size="icon" onClick={proximoTema} aria-label={ROTULO[tema]} title={ROTULO[tema]}>
      {ICONE[tema]}
    </Button>
  );
}
