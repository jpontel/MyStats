"use client";

import { createContext, useContext, useState, type Dispatch, type SetStateAction } from "react";

import { WIDGETS_PADRAO, resolverOrdem } from "@/lib/widgets";

const CHAVE_ORDEM = "mystats:widgets:ordem";
const CHAVE_OCULTOS = "mystats:ocultos";

function lerOrdemSalva(): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const salvo = window.localStorage.getItem(CHAVE_ORDEM);
    return salvo ? JSON.parse(salvo) : null;
  } catch {
    return null;
  }
}

function lerOcultosSalvos(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const salvo = window.localStorage.getItem(CHAVE_OCULTOS);
    return salvo ? new Set(JSON.parse(salvo)) : new Set();
  } catch {
    return new Set();
  }
}

type ConfiguracaoGraficos = {
  ocultos: Set<string>;
  modoEdicao: boolean;
  ordem: string[];
  alternarModoEdicao: () => void;
  ocultar: (id: string) => void;
  exibir: (id: string) => void;
  setOrdem: Dispatch<SetStateAction<string[]>>;
};

const ConfiguracaoGraficosContext = createContext<ConfiguracaoGraficos | null>(null);

/**
 * `ordem` é uma lista plana (não mais um mapa de colunas) — ver GradeWidgets,
 * que é quem decide visualmente quantas colunas cabem.
 *
 * Persistido em localStorage (ordem + cards ocultos), sobrevive a reload.
 * Carregado via inicializador PREGUIÇOSO do useState (roda na primeira
 * renderização do cliente, antes da 1ª pintura) — não num useEffect pós-
 * montagem, que causava o "pisca": layout padrão aparecia primeiro e só
 * depois saltava pro layout salvo. O servidor (sem `window`) sempre usa o
 * padrão; o cliente lê direto o valor salvo desde o começo.
 */
export function ConfiguracaoGraficosProvider({ children }: { children: React.ReactNode }) {
  const [ocultos, setOcultos] = useState<Set<string>>(lerOcultosSalvos);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [ordem, setOrdemBase] = useState<string[]>(() => resolverOrdem(lerOrdemSalva(), WIDGETS_PADRAO));

  function persistirOcultos(novo: Set<string>) {
    setOcultos(novo);
    try {
      window.localStorage.setItem(CHAVE_OCULTOS, JSON.stringify([...novo]));
    } catch {
      // Sem localStorage (modo privado, etc.) — segue só em memória.
    }
  }

  const setOrdem: Dispatch<SetStateAction<string[]>> = (valor) => {
    setOrdemBase((atual) => {
      const resultado = typeof valor === "function" ? (valor as (a: string[]) => string[])(atual) : valor;
      try {
        window.localStorage.setItem(CHAVE_ORDEM, JSON.stringify(resultado));
      } catch {
        // Sem localStorage — segue só em memória.
      }
      return resultado;
    });
  };

  return (
    <ConfiguracaoGraficosContext.Provider
      value={{
        ocultos,
        modoEdicao,
        ordem,
        alternarModoEdicao: () => setModoEdicao((v) => !v),
        ocultar: (id) => persistirOcultos(new Set(ocultos).add(id)),
        exibir: (id) => {
          const novo = new Set(ocultos);
          novo.delete(id);
          persistirOcultos(novo);
        },
        setOrdem,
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
