"use client";

import { useEffect, useRef, useState } from "react";

import BotaoConfiguracoes from "@/components/BotaoConfiguracoes";
import BotaoEditarPainel from "@/components/BotaoEditarPainel";
import BotaoTema from "@/components/BotaoTema";
import FormularioMeta from "@/components/FormularioMeta";
import type { Meta } from "@/lib/dados";

export default function GavetaAcoes({ meta }: { meta: Meta }) {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(evento.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, []);

  return (
    <div ref={containerRef} className="flex items-center">
      <div
        className={`flex flex-row-reverse items-center gap-2 overflow-hidden transition-[max-width,opacity] duration-300 ease-out ${
          aberto ? "max-w-40 opacity-100 mr-1" : "max-w-0 opacity-0"
        }`}
      >
        <BotaoTema />
        <BotaoEditarPainel />
        <FormularioMeta meta={meta} />
      </div>
      <BotaoConfiguracoes aberto={aberto} onClick={() => setAberto((a) => !a)} />
    </div>
  );
}
