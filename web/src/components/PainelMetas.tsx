import BarraProgresso from "./BarraProgresso";

export const AZUL = "#1E8FD5";
export const AZUL_TRILHA = "rgba(30,143,213,0.18)";
export const VERDE = "#2FAE66";
export const VERDE_TRILHA = "rgba(47,174,102,0.18)";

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
      style={{ background: "var(--glass-surface)", borderColor: "var(--glass-border)" }}
    >
      <div
        className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full opacity-40 blur-2xl"
        style={{ background: "radial-gradient(circle, white 0%, transparent 70%)" }}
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
