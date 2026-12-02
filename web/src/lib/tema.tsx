"use client";

import { createContext, useContext, useEffect, useState } from "react";

const CHAVE_TEMA = "mystats:tema";

export type Tema = "light" | "dark" | "system";

function lerTemaSalvo(): Tema {
  if (typeof window === "undefined") return "system";
  try {
    const salvo = window.localStorage.getItem(CHAVE_TEMA);
    return salvo === "light" || salvo === "dark" || salvo === "system" ? salvo : "system";
  } catch {
    return "system";
  }
}

function aplicarClasse(tema: Tema) {
  const sistemaEscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const escuro = tema === "dark" || (tema === "system" && sistemaEscuro);
  document.documentElement.classList.toggle("dark", escuro);
}

type ConfiguracaoTema = { tema: Tema; setTema: (tema: Tema) => void };

const TemaContext = createContext<ConfiguracaoTema | null>(null);

/**
 * Estado inicial sempre "system" (servidor e 1ª pintura do cliente) — ler o
 * localStorage direto num inicializador de useState causaria hydration
 * mismatch no botão de tema (mesmo motivo documentado em
 * configuracao-graficos.tsx); o valor real salvo chega num useEffect
 * pós-montagem. A classe `.dark` em si não depende desse estado — um script
 * inline em layout.tsx já aplica antes da hidratação, evitando flash.
 */
export function TemaProvider({ children }: { children: React.ReactNode }) {
  const [tema, setTemaState] = useState<Tema>("system");

  useEffect(() => {
    // Leitura única pós-montagem, de propósito (ver comentário da função
    // acima) — não dá pra mover pra fora do efeito sem reintroduzir o
    // hydration mismatch que essa estrutura inteira existe pra evitar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTemaState(lerTemaSalvo());
  }, []);

  useEffect(() => {
    aplicarClasse(tema);
    if (tema !== "system") return;
    const consulta = window.matchMedia("(prefers-color-scheme: dark)");
    const aoMudarSistema = () => aplicarClasse("system");
    consulta.addEventListener("change", aoMudarSistema);
    return () => consulta.removeEventListener("change", aoMudarSistema);
  }, [tema]);

  function setTema(novo: Tema) {
    setTemaState(novo);
    try {
      window.localStorage.setItem(CHAVE_TEMA, novo);
    } catch {
      // Sem localStorage (modo privado, etc.) — segue só em memória.
    }
  }

  return <TemaContext.Provider value={{ tema, setTema }}>{children}</TemaContext.Provider>;
}

export function useTema(): ConfiguracaoTema {
  const ctx = useContext(TemaContext);
  if (!ctx) throw new Error("useTema precisa estar dentro de TemaProvider");
  return ctx;
}
