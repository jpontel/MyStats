"use client";

import { createContext, useContext, useState } from "react";

export const ORDEM_PADRAO = [
  "meta-calorias",
  "meta-proteina",
  "sugestao",
  "refeicoes",
  "calorias",
  "proteina",
  "peso",
];

type ConfiguracaoGraficos = {
  ocultos: Set<string>;
  modoEdicao: boolean;
  ordem: string[];
  alternarModoEdicao: () => void;
  ocultar: (id: string) => void;
  exibir: (id: string) => void;
  reordenar: (novaOrdem: string[]) => void;
};

const ConfiguracaoGraficosContext = createContext<ConfiguracaoGraficos | null>(null);

/**
 * Estado só da sessão (sem localStorage, YAGNI) — recarregar a página volta
 * todos os cards a aparecer na ordem padrão.
 */
export function ConfiguracaoGraficosProvider({ children }: { children: React.ReactNode }) {
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [modoEdicao, setModoEdicao] = useState(false);
  const [ordem, setOrdem] = useState<string[]>(ORDEM_PADRAO);

  return (
    <ConfiguracaoGraficosContext.Provider
      value={{
        ocultos,
        modoEdicao,
        ordem,
        alternarModoEdicao: () => setModoEdicao((v) => !v),
        ocultar: (id) => setOcultos((atual) => new Set(atual).add(id)),
        exibir: (id) =>
          setOcultos((atual) => {
            const novo = new Set(atual);
            novo.delete(id);
            return novo;
          }),
        reordenar: setOrdem,
      }}
    >
      {children}
    </ConfiguracaoGraficosContext.Provider>
  );
}

export function useConfiguracaoGraficos(): ConfiguracaoGraficos {
  const ctx = useContext(ConfiguracaoGraficosContext);
  if (!ctx) throw new Error("useConfiguracaoGraficos precisa estar dentro de ConfiguracaoGraficosProvider");
  return ctx;
}
