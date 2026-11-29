"use client";

import { createContext, useContext, useState } from "react";

type ConfiguracaoGraficos = {
  ocultos: Set<string>;
  modoEdicao: boolean;
  alternarModoEdicao: () => void;
  ocultar: (id: string) => void;
  exibir: (id: string) => void;
};

const ConfiguracaoGraficosContext = createContext<ConfiguracaoGraficos | null>(null);

/**
 * Estado só da sessão (sem localStorage, YAGNI) — recarregar a página volta
 * todos os gráficos a aparecer.
 */
export function ConfiguracaoGraficosProvider({ children }: { children: React.ReactNode }) {
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [modoEdicao, setModoEdicao] = useState(false);

  return (
    <ConfiguracaoGraficosContext.Provider
      value={{
        ocultos,
        modoEdicao,
        alternarModoEdicao: () => setModoEdicao((v) => !v),
        ocultar: (id) => setOcultos((atual) => new Set(atual).add(id)),
        exibir: (id) =>
          setOcultos((atual) => {
            const novo = new Set(atual);
            novo.delete(id);
            return novo;
          }),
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
