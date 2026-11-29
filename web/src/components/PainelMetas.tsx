import BarraProgresso from "./BarraProgresso";

type Props = {
  totalCalorias: number;
  metaCalorias: number;
  totalProteina: number;
  metaProteina: number;
};

const AZUL = "#1E8FD5";
const AZUL_TRILHA = "rgba(30,143,213,0.18)";
const VERDE = "#2FAE66";
const VERDE_TRILHA = "rgba(47,174,102,0.18)";

function PainelVidro({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative overflow-hidden rounded-[32px] border p-6 shadow-[0_8px_30px_rgba(30,143,213,0.12)] backdrop-blur-xl sm:p-8"
      style={{ background: "var(--glass-surface)", borderColor: "var(--glass-border)" }}
    >
      <div
        className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full opacity-40 blur-2xl"
        style={{ background: "radial-gradient(circle, white 0%, transparent 70%)" }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

/**
 * Dois painéis de vidro separados (calorias/proteína) — o ÚNICO momento
 * "bold" da página (ver web/DESIGN.md). Brilho diagonal sutil em cada um.
 */
export default function PainelMetas({ totalCalorias, metaCalorias, totalProteina, metaProteina }: Props) {
  return (
    <div className="space-y-4">
      <PainelVidro>
        <BarraProgresso
          rotulo="Calorias"
          atual={totalCalorias}
          meta={metaCalorias}
          unidade="kcal"
          corCheia={AZUL}
          corTrilha={AZUL_TRILHA}
        />
      </PainelVidro>
      <PainelVidro>
        <BarraProgresso
          rotulo="Proteína"
          atual={totalProteina}
          meta={metaProteina}
          unidade="g"
          corCheia={VERDE}
          corTrilha={VERDE_TRILHA}
        />
      </PainelVidro>
    </div>
  );
}
