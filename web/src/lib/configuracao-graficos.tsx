"use client";

import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** Chave de cada coluna visual (grid do dashboard) e os ids que começam nela. */
export const COLUNAS_PADRAO: Record<string, string[]> = {
  esquerda: ["meta-calorias", "meta-proteina", "sugestao"],
  direita: ["refeicoes", "calorias", "proteina", "peso"],
};

const CHAVE_COLUNAS = "mystats:colunas";
const CHAVE_OCULTOS = "mystats:ocultos";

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
 * O PRIMEIRO render do cliente sempre usa o padrão (igual ao SSR — evita
 * mismatch de hidratação); a preferência salva é carregada logo depois, num
 * efeito único de montagem. As ESCRITAS acontecem direto nos setters
 * (ocultar/exibir/setColunas), não num efeito observando o estado — um
 * efeito watch-and-write reescreveria o padrão por cima do valor recém-
 * carregado (mesma race: os dois efeitos rodam no mesmo commit inicial).
 */
export function ConfiguracaoGraficosProvider({ children }: { children: React.ReactNode }) {
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [modoEdicao, setModoEdicao] = useState(false);
  const [colunas, setColunasBase] = useState<Record<string, string[]>>(COLUNAS_PADRAO);

  useEffect(() => {
    try {
      const colunasSalvas = window.localStorage.getItem(CHAVE_COLUNAS);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega preferência persistida (só existe no cliente), uma única vez na montagem.
      if (colunasSalvas) setColunasBase(JSON.parse(colunasSalvas));
      const ocultosSalvos = window.localStorage.getItem(CHAVE_OCULTOS);
      if (ocultosSalvos) setOcultos(new Set(JSON.parse(ocultosSalvos)));
    } catch {
      // localStorage indisponível/corrompido — segue com o padrão.
    }
  }, []);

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
