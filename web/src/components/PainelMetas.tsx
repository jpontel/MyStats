import BarraProgresso from "./BarraProgresso";

export const AZUL = "var(--calorias)";
export const AZUL_TRILHA = "var(--calorias-trilha)";
export const VERDE = "var(--proteina)";
export const VERDE_TRILHA = "var(--proteina-trilha)";

/**
 * Painel de vidro do resumo do dia — o ÚNICO momento "bold" da página
 * (ver web/DESIGN.md). Brilho diagonal sutil no canto superior esquerdo.
 */
export function PainelMetaUnica({
  rotulo,
  atual,
  meta,
  unidade,
  corCheia,
  corTrilha,
}: {
  rotulo: string;
  atual: number;
  meta: number;
  unidade: string;
  corCheia: string;
  corTrilha: string;
}) {
  return (
    <div
      className="relative flex h-full flex-col justify-center overflow-hidden rounded-2xl border px-4 py-3 shadow-[0_8px_30px_rgba(30,143,213,0.12)] backdrop-blur-xl"
      style={{ background: "var(--glass-surface)"}}
    >
      <div
        className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full opacity-40 blur-2xl"
        style={{ background: "radial-gradient(circle, var(--liquido-brilho-interno) 0%, transparent 70%)" }}
      />
      <div className="relative">
        <BarraProgresso
          rotulo={rotulo}
          atual={atual}
          meta={meta}
          unidade={unidade}
          corCheia={corCheia}
          corTrilha={corTrilha}
        />
      </div>
    </div>
  );
}
