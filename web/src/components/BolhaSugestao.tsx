import type { Sugestao } from "@/lib/dados";

function formatarHora(horaDecimal: number): string {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}h${m > 0 ? String(m).padStart(2, "0") : ""}`;
}

/**
 * Sugestão de próxima refeição — forma de gota (não é vidro, é um conteúdo
 * diferente: dica, não fato registrado). Ver web/DESIGN.md.
 */
export default function BolhaSugestao({ sugestao }: { sugestao: Sugestao }) {
  const { comidasTypicas, faltamCalorias, faltamProteina, horaAtual, pertoDeDormir } = sugestao;
  const metaBatida = faltamCalorias <= 0 && faltamProteina <= 0;

  return (
    <div
      className="relative p-6 text-white shadow-[0_12px_28px_rgba(255,138,76,0.25)]"
      style={{
        background: "linear-gradient(135deg, var(--sugestao), #ff6a3d)",
        borderRadius: "60% 40% 55% 45% / 55% 45% 60% 40%",
      }}
    >
      <p className="text-xs font-semibold text-white/80">Por volta de {formatarHora(horaAtual)}</p>

      {metaBatida ? (
        <p className="mt-1 text-sm font-medium">
          Meta de hoje batida — se ainda quiser comer algo agora, vai de leve. 🎉
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm font-medium">
            Faltam {faltamCalorias.toLocaleString("pt-BR")} kcal e {faltamProteina.toLocaleString("pt-BR")} g de
            proteína pra bater a meta de hoje.
          </p>
          {comidasTypicas.length > 0 ? (
            <p className="mt-2 text-sm text-white/90">
              Nesse horário, você costuma comer: {comidasTypicas.join(" ou ")}.
            </p>
          ) : (
            <p className="mt-2 text-sm text-white/90">
              Ainda não tenho histórico suficiente nesse horário pra sugerir algo específico.
            </p>
          )}
          {pertoDeDormir && (
            <p className="mt-2 text-xs text-white/80">
              Já é tarde pra sua rotina — talvez valha ir de algo mais leve antes de dormir.
            </p>
          )}
        </>
      )}
    </div>
  );
}
