"use client";

import BotaoOcultarCartao from "@/components/BotaoOcultarCartao";
import CardColapsavel from "@/components/CardColapsavel";
import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";

type Props = {
  id: string;
  titulo: string;
  children: React.ReactNode;
};

export default function SecaoGrafico({ id, titulo, children }: Props) {
  const { ocultos, modoEdicao, ocultar } = useConfiguracaoGraficos();

  if (ocultos.has(id)) return null;

  return (
    <CardColapsavel
      titulo={titulo}
      acoesExtras={
        // Sempre montado (reserva o espaço) — só opacity/pointer-events mudam
        // com modoEdicao, pra não redimensionar o card ao entrar/sair do modo.
        <BotaoOcultarCartao
          titulo={titulo}
          onOcultar={() => ocultar(id)}
          className={modoEdicao ? "opacity-100" : "pointer-events-none opacity-0"}
        />
      }
    >
      {children}
    </CardColapsavel>
  );
}
