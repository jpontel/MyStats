"use client";

import { createContext, useContext, useState, type Dispatch, type SetStateAction } from "react";

/** Chave de cada coluna visual (grid do dashboard) e os ids que começam nela. */
export const COLUNAS_PADRAO: Record<string, string[]> = {
  esquerda: ["meta-calorias", "meta-proteina", "sugestao"],
  direita: ["refeicoes", "calorias", "proteina", "peso"],
};

const CHAVE_COLUNAS = "mystats:colunas";
const CHAVE_OCULTOS = "mystats:ocultos";

function lerColunasSalvas(): Record<string, string[]> {
  if (typeof window === "undefined") return COLUNAS_PADRAO;
  try {
    const salvo = window.localStorage.getItem(CHAVE_COLUNAS);
    return salvo ? JSON.parse(salvo) : COLUNAS_PADRAO;
  } catch {
    return COLUNAS_PADRAO;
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
  colunas: Record<string, string[]>;
  alternarModoEdicao: () => void;
  ocultar: (id: string) => void;
  exibir: (id: string) => void;
  setColunas: Dispatch<SetStateAction<Record<string, string[]>>>;
};

const ConfiguracaoGraficosContext = createContext<ConfiguracaoGraficos | null>(null);

/**
 * `colunas` é por coluna visual (não uma lista única) porque os cards podem
 * ser arrastados ENTRE colunas (ver PainelCartoesDuasColunas) — a lógica de
 * mover durante o arrasto mexe direto em `setColunas`.
 *
 * Persistido em localStorage (layout + cards ocultos), sobrevive a reload.
 * Carregado via inicializador PREGUIÇOSO do useState (roda na primeira
 * renderização do cliente, antes da 1ª pintura) — não num useEffect pós-
 * montagem, que causava o "pisca": layout padrão aparecia primeiro e só
 * depois saltava pro layout salvo. O servidor (sem `window`) sempre usa o
 * padrão; o cliente lê direto o valor salvo desde o começo.
 */
export function ConfiguracaoGraficosProvider({ children }: { children: React.ReactNode }) {
  const [ocultos, setOcultos] = useState<Set<string>>(lerOcultosSalvos);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [colunas, setColunasBase] = useState<Record<string, string[]>>(lerColunasSalvas);

  function persistirOcultos(novo: Set<string>) {
    setOcultos(novo);
    try {
      window.localStorage.setItem(CHAVE_OCULTOS, JSON.stringify([...novo]));
    } catch {
      // Sem localStorage (modo privado, etc.) — segue só em memória.
    }
  }

  const setColunas: Dispatch<SetStateAction<Record<string, string[]>>> = (valor) => {
    setColunasBase((atual) => {
      const resultado =
        typeof valor === "function"
          ? (valor as (a: Record<string, string[]>) => Record<string, string[]>)(atual)
          : valor;
      try {
        window.localStorage.setItem(CHAVE_COLUNAS, JSON.stringify(resultado));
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
        colunas,
        alternarModoEdicao: () => setModoEdicao((v) => !v),
        ocultar: (id) => persistirOcultos(new Set(ocultos).add(id)),
        exibir: (id) => {
          const novo = new Set(ocultos);
          novo.delete(id);
          persistirOcultos(novo);
        },
        setColunas,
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
